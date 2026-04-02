// PersonaLens — Auto-Scroll Content Loader
// Scrolls the page to trigger lazy loading of more posts before scraping.

const _plSleep = ms => new Promise(r => setTimeout(r, ms));

let _plScrollCancelled = false;

function cancelScroll() {
  _plScrollCancelled = true;
}

async function loadMoreContent(options = {}) {
  const {
    maxScrolls = 5,
    scrollDelay = 1500,
    onProgress = null
  } = options;

  _plScrollCancelled = false;
  let lastHeight = 0;
  let sameHeightCount = 0;

  for (let i = 0; i < maxScrolls; i++) {
    if (_plScrollCancelled) break;

    if (onProgress) {
      onProgress({
        round: i + 1,
        total: maxScrolls,
        label: maxScrolls > 100 ? `Auto-scrolling... (${i + 1})` : `Loading posts... ${i + 1}/${maxScrolls}`
      });
    }

    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    await _plSleep(scrollDelay);

    const newHeight = document.body.scrollHeight;
    if (newHeight === lastHeight) {
      sameHeightCount++;
      if (sameHeightCount >= 2) break; // No new content
    } else {
      sameHeightCount = 0;
    }
    lastHeight = newHeight;
  }

  // Scroll back to top
  window.scrollTo({ top: 0, behavior: 'smooth' });
  await _plSleep(500);
}

// ─── Platform-specific loading ───────────────────────
async function loadPlatformContent(platform, onProgress) {
  const settings = await chrome.storage.sync.get(['scrollDepth']);
  const depthMap = { light: 3, normal: 5, deep: 10, infinite: 1000 };
  const maxScrolls = depthMap[settings.scrollDepth] || 5;

  switch (platform) {
    case 'twitter':
      await loadMoreContent({ maxScrolls, scrollDelay: 1500, onProgress });
      break;

    case 'reddit':
      await loadMoreContent({ maxScrolls, scrollDelay: 1500, onProgress });
      // Click "load more" buttons
      try {
        const loadMoreBtns = document.querySelectorAll(
          'button[id*="load-more"], .morecomments a, [data-testid="load-more"]'
        );
        for (const btn of loadMoreBtns) {
          if (_plScrollCancelled) break;
          btn.click();
          await _plSleep(800);
        }
      } catch {}
      break;

    case 'instagram':
      await loadMoreContent({ maxScrolls: settings.scrollDepth === 'infinite' ? maxScrolls : Math.min(maxScrolls, 6), scrollDelay: 2000, onProgress });
      break;

    case 'linkedin':
      await loadMoreContent({ maxScrolls, scrollDelay: 1500, onProgress });
      try {
        document.querySelectorAll(
          'button.inline-show-more-text__button, [aria-label="Show more"]'
        ).forEach(btn => btn.click());
        await _plSleep(800);
      } catch {}
      break;

    case 'facebook':
      await loadMoreContent({ maxScrolls, scrollDelay: 1500, onProgress });
      try {
        const seeMores = document.querySelectorAll(
          '[role="button"][tabindex="0"], [data-testid="post-expander"]'
        );
        for (const btn of seeMores) {
          if (_plScrollCancelled) break;
          const text = btn.innerText || '';
          if (text.includes('See more') || text.includes('See More')) {
            btn.click();
            await _plSleep(300);
          }
        }
      } catch {}
      break;

    default:
      await loadMoreContent({ maxScrolls: 3, scrollDelay: 1500, onProgress });
  }
}
