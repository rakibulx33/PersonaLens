// PersonaLens — Platform Auto-Detect & Scrape Router

function detectAndScrape() {
  const url = window.location.href;
  try {
    if (url.includes('twitter.com') || url.includes('x.com')) return scrapeTwitter();
    if (url.includes('instagram.com')) return scrapeInstagram();
    if (url.includes('reddit.com')) return scrapeReddit();
    if (url.includes('linkedin.com')) return scrapeLinkedIn();
    if (url.includes('facebook.com')) return scrapeFacebook();
  } catch (e) {
    console.error('[PersonaLens] Scraper error:', e);
  }
  return null;
}

function detectPlatform() {
  const url = window.location.href;
  if (url.includes('twitter.com') || url.includes('x.com')) return 'twitter';
  if (url.includes('instagram.com')) return 'instagram';
  if (url.includes('reddit.com')) return 'reddit';
  if (url.includes('linkedin.com')) return 'linkedin';
  if (url.includes('facebook.com')) return 'facebook';
  return null;
}

// ─── Shared helpers ──────────────────────────────────
function q(selector) {
  try {
    return document.querySelector(selector)?.innerText?.trim() || '';
  } catch { return ''; }
}

function qAll(selector, limit = 20) {
  try {
    return [...document.querySelectorAll(selector)]
      .slice(0, limit)
      .map(el => el.innerText?.trim())
      .filter(Boolean);
  } catch { return []; }
}
