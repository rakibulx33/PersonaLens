// PersonaLens — Popup Settings Controller
// Manages provider selection, model dropdown, API key, test connection, and history.
// Also handles "Analyze This Page" via chrome.scripting.executeScript.

const PROVIDERS = {
  ollama: {
    label: 'Ollama (Local)',
    requiresKey: false,
    urlEditable: true,
    defaultUrl: 'http://localhost:11434',
    models: ['llama3.1:8b','mistral:7b','gemma2:9b','deepseek-r1:8b','phi3:mini']
  },
  anthropic: {
    label: 'Anthropic',
    requiresKey: true,
    keyPlaceholder: 'sk-ant-...',
    models: ['claude-haiku-4-5-20251001','claude-sonnet-4-20250514']
  },
  openai: {
    label: 'OpenAI',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
    models: ['gpt-4o-mini','gpt-4o']
  },
  gemini: {
    label: 'Gemini',
    requiresKey: true,
    keyPlaceholder: 'AIza...',
    models: ['gemini-2.0-flash','gemini-1.5-flash','gemini-1.5-pro']
  },
  openrouter: {
    label: 'OpenRouter',
    requiresKey: true,
    keyPlaceholder: 'sk-or-...',
    models: [
      'meta-llama/llama-3.1-8b-instruct:free',
      'google/gemma-2-9b-it:free',
      'mistralai/mistral-7b-instruct:free',
      'openai/gpt-4o-mini',
      'anthropic/claude-haiku'
    ]
  },
  groq: {
    label: 'Groq (Fast)',
    requiresKey: true,
    keyPlaceholder: 'gsk_...',
    models: ['llama-3.1-8b-instant','llama-3.3-70b-versatile','gemma2-9b-it','mixtral-8x7b-32768']
  }
};

let currentProvider = null;

document.addEventListener('DOMContentLoaded', init);

async function init() {
  renderProviderGrid();
  attachListeners();
  await loadSettings();
  await loadHistory();
}

// ─── Render Provider Grid ────────────────────────────
function renderProviderGrid() {
  const grid = document.getElementById('provider-grid');
  grid.innerHTML = Object.entries(PROVIDERS).map(([key, p]) => `
    <div class="provider-card" data-provider="${key}">
      <div class="provider-radio"></div>
      <div class="provider-name">${p.label}</div>
    </div>
  `).join('');

  grid.querySelectorAll('.provider-card').forEach(card => {
    card.addEventListener('click', () => selectProvider(card.dataset.provider));
  });
}

// ─── Select Provider ─────────────────────────────────
function selectProvider(providerKey) {
  currentProvider = providerKey;
  const config = PROVIDERS[providerKey];

  // Update active state
  document.querySelectorAll('.provider-card').forEach(c => c.classList.remove('active'));
  document.querySelector(`[data-provider="${providerKey}"]`).classList.add('active');

  // Update model dropdown
  const select = document.getElementById('model-select');
  select.innerHTML = config.models.map(m =>
    `<option value="${m}">${m}</option>`
  ).join('');

  // Show/hide API key field
  const keySection = document.getElementById('apikey-section');
  if (config.requiresKey) {
    keySection.style.display = '';
    document.getElementById('apikey-input').placeholder = config.keyPlaceholder || 'Enter API key...';
  } else {
    keySection.style.display = 'none';
  }

  // Show/hide Ollama URL
  document.getElementById('ollama-section').style.display =
    config.urlEditable ? '' : 'none';

  // Hide onboarding
  document.getElementById('onboarding-banner').style.display = 'none';

  // Clear connection status
  document.getElementById('connection-status').style.display = 'none';
}

// ─── Attach Listeners ────────────────────────────────
function attachListeners() {
  // Toggle key visibility
  document.getElementById('toggle-key').addEventListener('click', () => {
    const input = document.getElementById('apikey-input');
    input.type = input.type === 'password' ? 'text' : 'password';
  });

  // Save
  document.getElementById('save-btn').addEventListener('click', saveSettings);

  // Test connection
  document.getElementById('test-btn').addEventListener('click', testConnection);

  // Analyze This Page — the main CTA
  document.getElementById('analyze-btn').addEventListener('click', analyzeCurrentPage);
}

// ═════════════════════════════════════════════════════
// ─── ANALYZE THIS PAGE (programmatic injection) ─────
// ═════════════════════════════════════════════════════
async function analyzeCurrentPage() {
  const btn = document.getElementById('analyze-btn');
  const hint = document.getElementById('analyze-hint');

  // Check if provider is configured
  const settings = await chrome.storage.sync.get(['provider']);
  if (!settings.provider) {
    hint.textContent = '⚠️ Set up an AI provider first, then save settings';
    hint.className = 'analyze-hint error';
    return;
  }

  btn.classList.add('analyzing');
  btn.querySelector('.analyze-text').textContent = 'Injecting...';
  hint.textContent = '';
  hint.className = 'analyze-hint';

  try {
    // Get the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      hint.textContent = '⚠️ No active tab found';
      hint.className = 'analyze-hint error';
      btn.classList.remove('analyzing');
      btn.querySelector('.analyze-text').textContent = 'Analyze This Page';
      return;
    }

    // Check if URL is a supported social media site
    const supported = [
      'twitter.com', 'x.com', 'instagram.com',
      'facebook.com', 'reddit.com', 'linkedin.com'
    ];
    const url = tab.url || '';
    const isSupported = supported.some(s => url.includes(s));

    if (!isSupported) {
      hint.textContent = '⚠️ Navigate to Twitter, Reddit, Instagram, LinkedIn, or Facebook first';
      hint.className = 'analyze-hint error';
      btn.classList.remove('analyzing');
      btn.querySelector('.analyze-text').textContent = 'Analyze This Page';
      return;
    }

    // Step 1: Inject CSS
    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ['ui/overlay.css']
    });

    // Step 2: Inject all content scripts in order
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [
        'scrapers/index.js',
        'scrapers/twitter.js',
        'scrapers/reddit.js',
        'scrapers/instagram.js',
        'scrapers/linkedin.js',
        'scrapers/facebook.js',
        'ui/scrollLoader.js',
        'ui/overlay.js',
        'content.js'
      ]
    });

    hint.textContent = '✅ Scripts injected! Check the page for the 🔭 button.';
    hint.className = 'analyze-hint success';

    // Close popup after a brief delay so user sees the page
    setTimeout(() => window.close(), 800);

  } catch (err) {
    console.error('[PersonaLens] Injection error:', err);
    hint.textContent = '⚠️ ' + (err.message || 'Failed to inject. Refresh the page and try again.');
    hint.className = 'analyze-hint error';
  }

  btn.classList.remove('analyzing');
  btn.querySelector('.analyze-text').textContent = 'Analyze This Page';
}

// ─── Save Settings ───────────────────────────────────
async function saveSettings() {
  if (!currentProvider) return;

  const data = {
    provider: currentProvider,
    model: document.getElementById('model-select').value,
    apiKey: document.getElementById('apikey-input').value.trim(),
    ollamaUrl: document.getElementById('ollama-url').value.trim() || 'http://localhost:11434',
    scrollDepth: document.querySelector('input[name="scrollDepth"]:checked')?.value || 'normal'
  };

  await chrome.storage.sync.set(data);

  // Show toast
  const toast = document.getElementById('save-toast');
  toast.style.display = '';
  setTimeout(() => { toast.style.display = 'none'; }, 2500);
}

// ─── Load Settings ───────────────────────────────────
async function loadSettings() {
  const s = await chrome.storage.sync.get([
    'provider', 'model', 'apiKey', 'ollamaUrl', 'scrollDepth'
  ]);

  if (s.provider && PROVIDERS[s.provider]) {
    selectProvider(s.provider);

    if (s.model) {
      document.getElementById('model-select').value = s.model;
    }
    if (s.apiKey) {
      document.getElementById('apikey-input').value = s.apiKey;
    }
    if (s.ollamaUrl) {
      document.getElementById('ollama-url').value = s.ollamaUrl;
    }
    if (s.scrollDepth) {
      const radio = document.querySelector(`input[name="scrollDepth"][value="${s.scrollDepth}"]`);
      if (radio) radio.checked = true;
    }
  } else {
    // First launch
    document.getElementById('onboarding-banner').style.display = '';
  }
}

// ─── Test Connection ─────────────────────────────────
async function testConnection() {
  if (!currentProvider) return;

  const statusEl = document.getElementById('connection-status');
  statusEl.style.display = '';
  statusEl.className = 'connection-status testing';
  statusEl.innerHTML = '⏳ Testing connection...';

  const apiKey = document.getElementById('apikey-input').value.trim();
  const ollamaUrl = document.getElementById('ollama-url').value.trim();

  chrome.runtime.sendMessage(
    {
      type: 'TEST_CONNECTION',
      provider: currentProvider,
      apiKey,
      ollamaUrl
    },
    (response) => {
      if (chrome.runtime.lastError || !response) {
        statusEl.className = 'connection-status error';
        statusEl.innerHTML = '🔴 Extension error. Try reloading.';
        return;
      }

      if (response.ok) {
        const model = document.getElementById('model-select').value;
        statusEl.className = 'connection-status success';
        statusEl.innerHTML = `🟢 Connected · ${model} ready`;
      } else {
        statusEl.className = 'connection-status error';
        statusEl.innerHTML = `🔴 Failed · ${response.error || 'Check key or URL'}`;
      }
    }
  );
}

// ─── History ─────────────────────────────────────────
async function loadHistory() {
  const { history = [] } = await chrome.storage.local.get('history');
  const list = document.getElementById('history-list');

  if (history.length === 0) {
    list.innerHTML = '<div class="history-empty">No analyses yet</div>';
    return;
  }

  list.innerHTML = history.slice(0, 10).map(h => {
    const time = timeAgo(h.timestamp);
    return `
      <div class="history-item">
        <span class="history-name">${escapeHtml(h.name || 'Unknown')}</span>
        <span class="history-mbti">${h.mbti || '?'}</span>
        <span class="history-meta">${h.confidence || '?'}% · ${h.platform || ''}<br>${time}</span>
      </div>
    `;
  }).join('');
}

// ─── Helpers ─────────────────────────────────────────
function timeAgo(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
