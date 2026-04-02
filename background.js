// PersonaLens — Background Service Worker (Accuracy-Enhanced)
// Receives ANALYZE messages from content.js, runs dual AI analysis,
// calibrates confidence, merges with cache, returns MBTI result.
// Also handles SAVE_HISTORY and TEST_CONNECTION.

// Import all AI modules into the service worker scope
importScripts(
  'ai/providers.js',
  'ai/prompt.js',
  'ai/ollama.js',
  'ai/anthropic.js',
  'ai/openai.js',
  'ai/gemini.js',
  'ai/index.js'
);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'ANALYZE') {
    const tabId = sender.tab?.id;
    runAccurateAnalysis(msg.payload, tabId)
      .then(async (result) => {
        // Auto-save to history
        const s = await chrome.storage.sync.get(['provider', 'model']);
        handleSaveHistory({
          name: msg.payload.name || 'Unknown',
          mbti: result.mbti,
          confidence: result.confidence,
          platform: msg.payload.platform,
          provider: s.provider,
          model: s.model,
          timestamp: Date.now()
        });
        sendResponse({ ok: true, result, provider: s.provider, model: s.model });
      })
      .catch(err => {
        console.error('[PersonaLens] Analysis error:', err);
        sendResponse({ ok: false, error: err.message });
      });
    return true; // keep channel open for async
  }

  if (msg.type === 'TEST_CONNECTION') {
    handleTestConnection(msg, sendResponse);
    return true;
  }

  if (msg.type === 'SAVE_HISTORY') {
    handleSaveHistory(msg.entry);
    return false;
  }
});

// ═══════════════════════════════════════════════════════
// ACCURATE ANALYSIS PIPELINE
// ═══════════════════════════════════════════════════════

// Send real-time progress to the content script tab
function sendProgress(tabId, text, pct) {
  if (!tabId) return;
  try {
    chrome.tabs.sendMessage(tabId, {
      type: 'ANALYSIS_PROGRESS',
      text,
      pct
    });
  } catch (e) { /* tab may have closed */ }
}

async function runAccurateAnalysis(data, tabId) {
  // Step 1: Validate data quality
  sendProgress(tabId, 'Validating data quality...', 70);
  const validation = validateData(data);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  // Step 2: Double-check AI analysis (run twice, compare)
  sendProgress(tabId, 'Running dual AI analysis (1 of 2)...', 75);
  let result = await doubleCheckAnalysis(data, tabId);

  // Step 3: Calibrate confidence based on real data quality
  sendProgress(tabId, 'Calibrating confidence...', 92);
  result = calibrateConfidence(result, data);

  // Step 4: Merge with cache for repeat accuracy
  sendProgress(tabId, 'Checking analysis cache...', 95);
  result = await mergeAndCache(
    data.platform,
    data.name,
    result
  );

  sendProgress(tabId, 'Done!', 100);
  return result;
}

// ─── Double-Check Analysis ───────────────────────────
// Run AI analysis twice with slightly different prompts.
// If both agree → boost confidence. If they disagree → lower it.
async function doubleCheckAnalysis(data, tabId) {
  const prompt1 = buildPrompt(data);
  const prompt2 = buildPrompt(data) +
    '\n\nBe especially critical and skeptical. ' +
    'Challenge your first instinct on each dimension.';

  // Run both in parallel with progress tracking
  let done1 = false, done2 = false;
  const [r1, r2] = await Promise.all([
    callAI(prompt1).then(r => { done1 = true; if (!done2) sendProgress(tabId, 'First analysis done, waiting for verification...', 85); return r; }),
    callAI(prompt2).then(r => { done2 = true; if (!done1) sendProgress(tabId, 'Verification done, waiting for primary...', 85); return r; })
  ]);
  sendProgress(tabId, 'Comparing dual results...', 90);

  // Same type → verified, boost confidence
  if (r1.mbti === r2.mbti) {
    r1.confidence = Math.min(95, r1.confidence + 10);
    r1.verified = true;
    r1.verification_note = 'Confirmed by dual analysis';

    // Average the dimension scores
    Object.keys(r1.scores).forEach(dim => {
      r1.scores[dim].value = Math.round(
        (r1.scores[dim].value + r2.scores[dim].value) / 2
      );
    });
    return r1;
  }

  // Different types → show both, lower confidence
  r1.confidence = Math.max(30, r1.confidence - 15);
  r1.verified = false;
  r1.alternative_type = r2.mbti;
  r1.verification_note =
    `Analysis uncertain. Could be ${r2.mbti}`;
  return r1;
}

// ─── Confidence Calibration ─────────────────────────
// Adjust confidence based on real data quality signals
function calibrateConfidence(result, data) {
  let score = result.confidence;
  const words = countWords(buildWeightedContent(data));
  const hasComments = (data.comments?.length || 0) > 5;
  const hasLongPosts = (data.posts || [])
    .filter(p => p.split(' ').length > 20).length > 3;

  // Word count adjustments
  if (words < 50)   score -= 30;
  if (words < 150)  score -= 15;
  if (words < 300)  score -= 5;
  if (words > 600)  score += 5;
  if (words > 1000) score += 8;

  // Content quality adjustments
  if (hasComments)   score += 8;  // replies are gold
  if (hasLongPosts)  score += 5;
  if (result.verified) score += 10;

  // Borderline dimension penalty
  // (score near 50 = unclear dimension)
  Object.values(result.scores).forEach(dim => {
    if (dim.value >= 40 && dim.value <= 60) {
      score -= 5; // uncertain dimension
    }
  });

  result.confidence = Math.min(95, Math.max(25, score));
  result.word_count = words;
  return result;
}

// ─── Smart Cache ─────────────────────────────────────
// Merge repeat analyses for higher accuracy over time
const CACHE_KEY = (platform, name) =>
  `cache:${platform}:${name}`;

async function getCachedResult(platform, name) {
  const key = CACHE_KEY(platform, name);
  const stored = await chrome.storage.local.get(key);
  return stored[key] || null;
}

async function mergeAndCache(platform, name, newResult) {
  const existing = await getCachedResult(platform, name);

  if (!existing) {
    // First time — just save
    await chrome.storage.local.set({
      [CACHE_KEY(platform, name)]: {
        ...newResult,
        analysisCount: 1,
        lastAnalyzed: Date.now()
      }
    });
    return { ...newResult, analysisCount: 1, lastAnalyzed: Date.now() };
  }

  // Merge dimension scores (weighted average)
  // New result weighs more than old
  const merged = { ...newResult };
  Object.keys(merged.scores).forEach(dim => {
    merged.scores[dim].value = Math.round(
      (existing.scores[dim].value * 0.4) +
      (newResult.scores[dim].value * 0.6)
    );
  });

  // Boost confidence for repeat analysis
  const count = (existing.analysisCount || 1) + 1;
  merged.confidence = Math.min(95,
    newResult.confidence + (count * 3)
  );
  merged.analysisCount = count;
  merged.lastAnalyzed = Date.now();
  merged.cache_note =
    `Based on ${count} analyses`;

  await chrome.storage.local.set({
    [CACHE_KEY(platform, name)]: merged
  });
  return merged;
}

// ─── Test Connection ──────────────────────────────────
async function handleTestConnection(msg, sendResponse) {
  const { provider, apiKey, ollamaUrl } = msg;
  const config = PROVIDERS[provider];
  if (!config) {
    sendResponse({ ok: false, error: 'Unknown provider' });
    return;
  }

  try {
    let url, headers = {};

    if (provider === 'ollama') {
      url = (ollamaUrl || 'http://localhost:11434') + '/api/tags';
    } else if (provider === 'anthropic') {
      // Anthropic doesn't have a list-models endpoint easily, send a minimal call
      url = 'https://api.anthropic.com/v1/messages';
      headers = {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
        'Content-Type': 'application/json'
      };
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 1,
          messages: [{ role: 'user', content: 'hi' }]
        })
      });
      // 200 = connected, 401 = bad key
      if (res.status === 401) throw new Error('API key rejected');
      sendResponse({ ok: true });
      return;
    } else if (provider === 'gemini') {
      url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    } else {
      // OpenAI, Groq, OpenRouter — all have /models
      const endpoints = {
        openai: 'https://api.openai.com/v1/models',
        groq: 'https://api.groq.com/openai/v1/models',
        openrouter: 'https://openrouter.ai/api/v1/models'
      };
      url = endpoints[provider];
      headers = { 'Authorization': `Bearer ${apiKey}` };
    }

    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    sendResponse({ ok: true });
  } catch (err) {
    sendResponse({ ok: false, error: err.message });
  }
}

// ─── History ──────────────────────────────────────────
async function handleSaveHistory(entry) {
  const { history = [] } = await chrome.storage.local.get('history');
  history.unshift(entry);
  // Keep only last 20 entries
  await chrome.storage.local.set({ history: history.slice(0, 20) });
}
