// PersonaLens — Background Service Worker
// Receives ANALYZE messages from content.js, calls AI, returns MBTI result.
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
    handleAnalyze(msg, sendResponse);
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

// ─── Analyze ──────────────────────────────────────────
async function handleAnalyze(msg, sendResponse) {
  try {
    const prompt = buildPrompt(msg.payload);
    const result = await callAI(prompt);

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
  } catch (err) {
    console.error('[PersonaLens] Analysis error:', err);
    sendResponse({ ok: false, error: err.message });
  }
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
