// PersonaLens — Overlay UI Controller (Accuracy-Enhanced)
// Renders the floating MBTI result card with verification badges,
// alternative types, data quality indicators, and evidence.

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

// ─── Result Overlay (Accuracy-Enhanced) ──────────────
function showOverlay(result, providerInfo) {
  removeOverlay();

  const label = MBTI_LABELS[result.mbti] || 'Personality Type';

  // Data quality badge
  const wordCount = result.word_count || 0;
  let qualityIcon, qualityText, qualityClass;
  if (result.data_quality === 'rich' || wordCount > 500) {
    qualityIcon = '🟢';
    qualityText = 'Rich data';
    qualityClass = 'pl-quality-rich';
  } else if (result.data_quality === 'moderate' || wordCount > 150) {
    qualityIcon = '🟡';
    qualityText = 'Moderate data';
    qualityClass = 'pl-quality-moderate';
  } else {
    qualityIcon = '🔴';
    qualityText = 'Limited data';
    qualityClass = 'pl-quality-limited';
  }

  // Verification badge
  const verifiedBadge = result.verified
    ? '<span class="pl-verified-badge pl-verified-yes">✓ Dual verified</span>'
    : '<span class="pl-verified-badge pl-verified-no">⚠ Single pass</span>';

  // Confidence bar width
  const confPct = Math.min(100, Math.max(0, result.confidence || 0));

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

  // Alternative type section
  const altType = result.alternative_type;
  const altReason = result.alternative_reason || result.verification_note || '';
  const altHTML = altType ? `
    <div class="pl-section pl-alt-section">
      <div class="pl-alt-type">
        <span class="pl-alt-label">Could also be:</span>
        <span class="pl-alt-mbti">${altType}</span>
      </div>
      ${altReason ? `<div class="pl-alt-reason">${altReason}</div>` : ''}
    </div>` : '';

  // Scan count note
  const scanCount = result.analysisCount || 1;
  const scanNote = scanCount > 1 ? `· ${scanCount}${scanCount === 2 ? 'nd' : scanCount === 3 ? 'rd' : 'th'} scan` : '';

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
      <div class="pl-confidence-wrap">
        <div class="pl-confidence-bar-bg">
          <div class="pl-confidence-bar-fill" style="width: 0%" data-target="${confPct}"></div>
        </div>
        <div class="pl-confidence-text">
          🎯 ${result.confidence || '?'}% confidence
        </div>
      </div>
      ${verifiedBadge}
    </div>

    <div class="pl-dimensions">${dimHTML}</div>

    <div class="pl-section">
      <div class="pl-section-title">Summary</div>
      <div class="pl-summary">${result.summary || ''}</div>
    </div>

    ${evidenceHTML ? `
    <div class="pl-section">
      <div class="pl-section-title">Evidence</div>
      <ul class="pl-evidence-list">${evidenceHTML}</ul>
    </div>` : ''}

    ${altHTML}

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

    <div class="pl-footer">
      <div class="pl-footer-provider">
        <span class="pl-quality-badge ${qualityClass}">${qualityIcon} ${qualityText}</span>
        · ${wordCount} words ${scanNote}
      </div>
      <div class="pl-footer-provider">
        <span class="pl-bolt">⚡</span> ${providerLabel}
      </div>
    </div>
    <div class="pl-footer-disclaimer">For fun only · not clinical</div>
  `;
  document.body.appendChild(el);

  document.getElementById('pl-result-close').onclick = () => { removeOverlay(); showFab(); };

  // Animate dimension bars + confidence bar
  requestAnimationFrame(() => {
    setTimeout(() => {
      el.querySelectorAll('.pl-dim-bar-fill').forEach(bar => {
        bar.style.width = bar.dataset.target + '%';
      });
      const confBar = el.querySelector('.pl-confidence-bar-fill');
      if (confBar) confBar.style.width = confBar.dataset.target + '%';
    }, 100);
  });
}
