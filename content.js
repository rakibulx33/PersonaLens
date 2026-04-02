// PersonaLens — Content Script
// Runs on every supported social media page.
// Injects the floating analyze button, orchestrates scraping + AI analysis.

(function () {
  'use strict';

  console.log('[PersonaLens] Content script loaded on:', window.location.href);

  // ─── Listen for progress updates from background ────
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'ANALYSIS_PROGRESS') {
      updateLoadingText(msg.text);
      if (msg.pct) updateProgress(msg.pct, msg.text);
    }
  });

  // Prevent double-injection
  if (window.__personalensLoaded) {
    console.log('[PersonaLens] Already loaded, skipping.');
    return;
  }
  window.__personalensLoaded = true;

  // ─── Verify Dependencies ────────────────────────────
  const deps = [
    'detectPlatform', 'detectAndScrape',
    'showLoadingOverlay', 'showOverlay', 'showError', 'showFab', 'hideFab',
    'updateLoadingText', 'updateProgress', 'updatePostsFound', 'removeOverlay',
    'loadPlatformContent', 'cancelScroll'
  ];
  const missing = deps.filter(d => typeof window[d] === 'undefined');
  if (missing.length > 0) {
    console.error('[PersonaLens] Missing dependencies:', missing.join(', '));
  } else {
    console.log('[PersonaLens] All dependencies loaded ✓');
  }

  // ─── Word Counter ──────────────────────────────────
  function countWords(data) {
    const text = [
      data.bio,
      data.about,
      ...(data.posts || []),
      ...(data.comments || [])
    ].filter(Boolean).join(' ');
    return text.split(/\s+/).filter(Boolean).length;
  }

  function countPosts(data) {
    return (data.posts || []).length + (data.comments || []).length;
  }

  // ─── Inject Floating Analyze Button ────────────────
  function injectFab() {
    try {
      // Remove existing if present
      const existing = document.getElementById('personalens-fab');
      if (existing) {
        console.log('[PersonaLens] FAB already exists');
        return;
      }

      if (!document.body) {
        console.warn('[PersonaLens] document.body not ready, retrying in 1s...');
        setTimeout(injectFab, 1000);
        return;
      }

      const fab = document.createElement('button');
      fab.id = 'personalens-fab';
      fab.setAttribute('style', [
        'position: fixed',
        'bottom: 24px',
        'right: 24px',
        'z-index: 999998',
        'display: flex',
        'align-items: center',
        'gap: 8px',
        'padding: 12px 20px',
        'background: linear-gradient(135deg, #1a1a20 0%, #16161a 100%)',
        'border: 1px solid #2a2a32',
        'border-radius: 50px',
        'color: #c9a84c',
        'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        'font-size: 14px',
        'font-weight: 600',
        'cursor: pointer',
        'box-shadow: 0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(201,168,76,0.1)',
        'transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        'user-select: none',
        '-webkit-user-select: none'
      ].join(' !important; ') + ' !important');

      fab.innerHTML = '<span style="font-size:18px;line-height:1">🔭</span> Analyze';

      fab.addEventListener('mouseenter', () => {
        fab.style.setProperty('transform', 'translateY(-2px) scale(1.02)', 'important');
        fab.style.setProperty('box-shadow', '0 12px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(201,168,76,0.25)', 'important');
        fab.style.setProperty('border-color', '#c9a84c', 'important');
      });
      fab.addEventListener('mouseleave', () => {
        fab.style.setProperty('transform', 'none', 'important');
        fab.style.setProperty('box-shadow', '0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(201,168,76,0.1)', 'important');
        fab.style.setProperty('border-color', '#2a2a32', 'important');
      });

      fab.addEventListener('click', runAnalysis);
      document.body.appendChild(fab);

      console.log('[PersonaLens] ✅ FAB button injected successfully');
    } catch (err) {
      console.error('[PersonaLens] Failed to inject FAB:', err);
    }
  }

  // ─── Main Analysis Flow ────────────────────────────
  async function runAnalysis() {
    window._plAnalysisCancelled = false;
    console.log('[PersonaLens] Analysis started');

    const platform = detectPlatform();
    console.log('[PersonaLens] Detected platform:', platform);

    if (!platform) {
      showError('This page is not a supported social media profile.');
      return;
    }

    // Step 1: Show loading overlay
    showLoadingOverlay('Scrolling to load posts...');

    // Step 2: Auto-scroll to load more content
    try {
      await loadPlatformContent(platform, (progress) => {
        updateLoadingText(progress.label);
        let pct;
        if (progress.total > 100) {
          pct = Math.min(60, progress.round * 2);
          updateProgress(pct, `Auto-scrolling...`);
        } else {
          pct = Math.round((progress.round / progress.total) * 60);
          updateProgress(pct, `Round ${progress.round}/${progress.total}`);
        }
      });
    } catch (e) {
      console.warn('[PersonaLens] Scroll error (non-fatal):', e);
    }

    if (window._plAnalysisCancelled) {
      console.log('[PersonaLens] Analysis cancelled by user.');
      return;
    }

    // Step 3: Scrape all loaded content
    updateLoadingText('Reading content...');
    updateProgress(65, 'Extracting data...');

    const settings = await chrome.storage.sync.get(['scrollDepth']);
    const depthMap = { light: 30, normal: 60, deep: 120, infinite: 9999 };
    const maxPosts = depthMap[settings.scrollDepth] || 60;

    const data = detectAndScrape(maxPosts);
    console.log('[PersonaLens] Scraped data:', data);

    if (!data) {
      showError('Could not detect profile data on this page. Try scrolling to a user profile.');
      return;
    }

    const wordCount = countWords(data);
    const postCount = countPosts(data);
    console.log('[PersonaLens] Posts:', postCount, 'Words:', wordCount);
    updatePostsFound(postCount, wordCount);

    // Step 4: Validate content
    if (wordCount === 0) {
      showError(
        'Could not read any text from this page. Try a different profile.'
      );
      return;
    }

    // Step 5: Send to background for AI analysis (dual analysis)
    updateLoadingText('Starting dual AI analysis...');
    updateProgress(68, 'Sending to AI...');

    chrome.runtime.sendMessage(
      { type: 'ANALYZE', payload: data },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('[PersonaLens] Runtime error:', chrome.runtime.lastError);
          showError('Extension error. Try reloading the page.');
          return;
        }

        console.log('[PersonaLens] AI response:', response);

        if (response && response.ok) {
          updateProgress(100, 'Done!');
          setTimeout(() => {
            showOverlay(response.result, {
              provider: response.provider,
              model: response.model
            });
          }, 300);
        } else {
          const errMsg = response?.error || 'Unknown error occurred.';
          showError(errMsg);
        }
      }
    );
  }

  // ─── Initialize ────────────────────────────────────
  // Inject immediately + retry to handle dynamic page loads
  function tryInject() {
    if (document.body) {
      injectFab();
    } else {
      console.log('[PersonaLens] Waiting for document.body...');
      setTimeout(tryInject, 500);
    }
  }

  // Try multiple times to handle SPAs that rebuild the DOM
  tryInject();
  setTimeout(tryInject, 1000);
  setTimeout(tryInject, 3000);
  setTimeout(tryInject, 5000);

  // Re-inject if SPA navigation happens (Twitter/X, Instagram)
  let lastUrl = window.location.href;
  const observerTarget = document.body || document.documentElement;
  if (observerTarget) {
    const observer = new MutationObserver(() => {
      const currentUrl = window.location.href;
      if (currentUrl !== lastUrl) {
        lastUrl = currentUrl;
        console.log('[PersonaLens] SPA navigation detected:', currentUrl);
        // Remove old fab and re-inject
        const oldFab = document.getElementById('personalens-fab');
        if (oldFab) oldFab.remove();
        window.__personalensLoaded = true; // keep flag
        setTimeout(injectFab, 500);
        setTimeout(injectFab, 2000);
      }
      // Also re-inject if FAB was removed by page scripts
      if (!document.getElementById('personalens-fab')) {
        injectFab();
      }
    });
    observer.observe(observerTarget, { childList: true, subtree: true });
  }

  console.log('[PersonaLens] Content script initialization complete');
})();
