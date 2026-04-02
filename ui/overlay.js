// PersonaLens — Overlay UI Controller
// Renders the floating MBTI result card, loading states, and error messages.

const MBTI_LABELS = {
  INTJ: 'The Architect', INTP: 'The Logician', ENTJ: 'The Commander', ENTP: 'The Debater',
  INFJ: 'The Advocate', INFP: 'The Mediator', ENFJ: 'The Protagonist', ENFP: 'The Campaigner',
  ISTJ: 'The Logistician', ISFJ: 'The Defender', ESTJ: 'The Executive', ESFJ: 'The Consul',
  ISTP: 'The Virtuoso', ISFP: 'The Adventurer', ESTP: 'The Entrepreneur', ESFP: 'The Entertainer'
};

function removeOverlay() {
  const existing = document.getElementById('personalens-overlay');
  if (existing) existing.remove();
}

function showFab() {
  const fab = document.getElementById('personalens-fab');
  if (fab) fab.classList.remove('pl-hidden');
}

function hideFab() {
  const fab = document.getElementById('personalens-fab');
  if (fab) fab.classList.add('pl-hidden');
}

// ─── Loading Overlay ─────────────────────────────────
function showLoadingOverlay(text) {
  removeOverlay();
  hideFab();

  const el = document.createElement('div');
  el.id = 'personalens-overlay';
  el.innerHTML = `
    <div class="pl-header">
      <div class="pl-header-title">
        <span class="pl-logo">🔭</span> PersonaLens
      </div>
      <button class="pl-close-btn" id="pl-loading-close">&times;</button>
    </div>
    <div class="pl-loading">
      <div class="pl-loading-title" id="pl-loading-text">${text || 'Analyzing...'}</div>
      <div class="pl-progress-wrap">
        <div class="pl-progress-bar">
          <div class="pl-progress-fill" id="pl-progress-fill" style="width: 0%"></div>
        </div>
        <div class="pl-progress-label" id="pl-progress-label"></div>
      </div>
      <div class="pl-posts-found" id="pl-posts-found"></div>
      <div class="pl-pulse">
        <div class="pl-pulse-dot"></div>
        <div class="pl-pulse-dot"></div>
        <div class="pl-pulse-dot"></div>
      </div>
      <div style="display:flex;gap:10px;margin-top:20px;">
        <button class="pl-cancel-btn" id="pl-stop-btn" style="flex:1;background:#3a3a42;color:#eee;">Stop Scroll</button>
        <button class="pl-cancel-btn" id="pl-cancel-btn" style="flex:1;">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(el);

  document.getElementById('pl-loading-close').onclick = () => {
    cancelScroll();
    window._plAnalysisCancelled = true;
    removeOverlay();
    showFab();
  };
  document.getElementById('pl-stop-btn').onclick = () => {
    cancelScroll();
    document.getElementById('pl-stop-btn').style.display = 'none';
  };
  document.getElementById('pl-cancel-btn').onclick = () => {
    cancelScroll();
    window._plAnalysisCancelled = true;
    removeOverlay();
    showFab();
  };
}

function updateLoadingText(text) {
  const el = document.getElementById('pl-loading-text');
  if (el) el.textContent = text;
  
  // Hide stop scroll button if we moved past the scrolling phase
  if (text !== 'Scrolling to load posts...' && !text.includes('Auto-scrolling') && !text.includes('Loading posts')) {
    const stopBtn = document.getElementById('pl-stop-btn');
    if (stopBtn) stopBtn.style.display = 'none';
  }
}

function updateProgress(pct, label) {
  const fill = document.getElementById('pl-progress-fill');
  const lbl = document.getElementById('pl-progress-label');
  if (fill) fill.style.width = pct + '%';
  if (lbl) lbl.textContent = label || '';
}

function updatePostsFound(count, words) {
  const el = document.getElementById('pl-posts-found');
  if (el) el.textContent = `${count} posts · ~${words} words collected`;
}

// ─── Error Overlay ───────────────────────────────────
function showError(message) {
  removeOverlay();

  const isNoProvider = message === 'NO_PROVIDER';
  const el = document.createElement('div');
  el.id = 'personalens-overlay';
  el.innerHTML = `
    <div class="pl-header">
      <div class="pl-header-title">
        <span class="pl-logo">🔭</span> PersonaLens
      </div>
      <button class="pl-close-btn" id="pl-err-close">&times;</button>
    </div>
    <div class="pl-error-wrap">
      <div class="pl-error-icon">${isNoProvider ? '⚙️' : '⚠️'}</div>
      <div class="pl-error-msg">${
        isNoProvider
          ? 'Please set up your AI provider in extension settings first.'
          : message
      }</div>
      <button class="pl-error-action" id="pl-err-action">
        ${isNoProvider ? 'Open Settings' : 'Try Again'}
      </button>
    </div>
  `;
  document.body.appendChild(el);

  document.getElementById('pl-err-close').onclick = () => { removeOverlay(); showFab(); };
  document.getElementById('pl-err-action').onclick = () => {
    if (isNoProvider) {
      chrome.runtime.sendMessage({ type: 'OPEN_POPUP' });
    }
    removeOverlay();
    showFab();
  };
}

// ─── Result Overlay ──────────────────────────────────
function showOverlay(result, providerInfo) {
  removeOverlay();

  const label = MBTI_LABELS[result.mbti] || 'Personality Type';
  const qualityClass = {
    rich: 'pl-quality-rich',
    moderate: 'pl-quality-moderate',
    limited: 'pl-quality-limited'
  }[result.data_quality] || 'pl-quality-moderate';

  const dims = result.scores || {};
  const dimHTML = ['EI', 'NS', 'TF', 'JP'].map(key => {
    const d = dims[key] || { value: 50, label: '—' };
    return `
      <div class="pl-dim-row">
        <span class="pl-dim-letter">${key[0]}</span>
        <div class="pl-dim-bar-bg">
          <div class="pl-dim-bar-fill" style="width: 0%" data-target="${d.value}"></div>
        </div>
        <span class="pl-dim-pct">${d.value}%</span>
        <span class="pl-dim-label">${d.label}</span>
      </div>`;
  }).join('');

  const strengthsHTML = (result.strengths || []).map(s =>
    `<span class="pl-tag pl-tag-strength">${s}</span>`
  ).join('');

  const blindHTML = (result.blind_spots || []).map(s =>
    `<span class="pl-tag pl-tag-blind">${s}</span>`
  ).join('');

  const evidenceHTML = (result.evidence || []).map(e =>
    `<li class="pl-evidence-item">${e}</li>`
  ).join('');

  const providerLabel = providerInfo
    ? `⚡ ${providerInfo.provider || ''} · ${providerInfo.model || ''}`
    : '';

  const el = document.createElement('div');
  el.id = 'personalens-overlay';
  el.innerHTML = `
    <div class="pl-header">
      <div class="pl-header-title">
        <span class="pl-logo">🔭</span> PersonaLens
      </div>
      <button class="pl-close-btn" id="pl-result-close">&times;</button>
    </div>

    <div class="pl-mbti-section">
      <div class="pl-mbti-type">${result.mbti || '????'}</div>
      <div class="pl-mbti-label">${label}</div>
      <div class="pl-confidence">
        🎯 ${result.confidence || '?'}% confidence
        <span class="pl-quality-badge ${qualityClass}">${result.data_quality || 'unknown'}</span>
      </div>
    </div>

    <div class="pl-dimensions">${dimHTML}</div>

    <div class="pl-section">
      <div class="pl-section-title">Summary</div>
      <div class="pl-summary">${result.summary || ''}</div>
    </div>

    ${result.famous_match ? `
    <div class="pl-section">
      <div class="pl-section-title">Famous Match</div>
      <div class="pl-famous-match">
        <span class="pl-match-icon">🎯</span>
        <span>${result.famous_match}</span>
      </div>
    </div>` : ''}

    ${result.communication_style ? `
    <div class="pl-section">
      <div class="pl-section-title">Communication Style</div>
      <div class="pl-comm-style">"${result.communication_style}"</div>
    </div>` : ''}

    ${strengthsHTML ? `
    <div class="pl-section">
      <div class="pl-section-title">Strengths</div>
      <div class="pl-tags">${strengthsHTML}</div>
    </div>` : ''}

    ${blindHTML ? `
    <div class="pl-section">
      <div class="pl-section-title">Blind Spots</div>
      <div class="pl-tags">${blindHTML}</div>
    </div>` : ''}

    ${evidenceHTML ? `
    <div class="pl-section">
      <div class="pl-section-title">Evidence</div>
      <ul class="pl-evidence-list">${evidenceHTML}</ul>
    </div>` : ''}

    <div class="pl-footer">
      <div class="pl-footer-provider">
        <span class="pl-bolt">⚡</span> ${providerLabel}
      </div>
      <div class="pl-disclaimer">For fun only</div>
    </div>
  `;
  document.body.appendChild(el);

  document.getElementById('pl-result-close').onclick = () => { removeOverlay(); showFab(); };

  // Animate dimension bars
  requestAnimationFrame(() => {
    setTimeout(() => {
      el.querySelectorAll('.pl-dim-bar-fill').forEach(bar => {
        bar.style.width = bar.dataset.target + '%';
      });
    }, 100);
  });
}
