// PersonaLens — Content Script
// Runs on every supported social media page.
// Injects the floating analyze button, orchestrates scraping + AI analysis.

(function() {
  'use strict';

  // Prevent double-injection
  if (window.__personalensLoaded) return;
  window.__personalensLoaded = true;

  // ─── Inject Floating Analyze Button ────────────────
  function injectFab() {
    if (document.getElementById('personalens-fab')) return;

    const fab = document.createElement('button');
    fab.id = 'personalens-fab';
    fab.innerHTML = '<span class="pl-fab-icon">🔭</span> Analyze';
    fab.addEventListener('click', runAnalysis);
    document.body.appendChild(fab);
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

  // ─── Main Analysis Flow ────────────────────────────
  async function runAnalysis() {
    const platform = detectPlatform();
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
        const pct = Math.round((progress.round / progress.total) * 60);
        updateProgress(pct, `Round ${progress.round}/${progress.total}`);
      });
    } catch (e) {
      console.warn('[PersonaLens] Scroll error (non-fatal):', e);
    }

    // Step 3: Scrape all loaded content
    updateLoadingText('Reading content...');
    updateProgress(65, 'Extracting data...');

    const data = detectAndScrape();
    if (!data) {
      showError('Could not detect profile data on this page. Try scrolling to a user profile.');
      return;
    }

    const wordCount = countWords(data);
    const postCount = countPosts(data);
    updatePostsFound(postCount, wordCount);

    // Step 4: Validate content
    if (wordCount < 50) {
      showError(
        `Not enough public content found (${wordCount} words). ` +
        'Try a profile with more visible posts or comments.'
      );
      return;
    }

    // Step 5: Send to background for AI analysis
    updateLoadingText('Analyzing personality with AI...');
    updateProgress(80, 'Waiting for AI response...');

    chrome.runtime.sendMessage(
      { type: 'ANALYZE', payload: data },
      (response) => {
        if (chrome.runtime.lastError) {
          showError('Extension error. Try reloading the page.');
          return;
        }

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
  // Wait a bit for page to finish rendering, then inject FAB
  setTimeout(injectFab, 1500);

  // Re-inject if SPA navigation happens (Twitter/X, Instagram)
  let lastUrl = window.location.href;
  const observer = new MutationObserver(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      setTimeout(injectFab, 1500);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();
