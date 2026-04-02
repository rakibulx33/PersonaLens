// PersonaLens — Platform Auto-Detect & Scrape Router

function detectAndScrape(maxPosts = 60) {
  const url = window.location.href;
  let data = null;

  try {
    if (url.includes('twitter.com') || url.includes('x.com')) data = scrapeTwitter(maxPosts);
    else if (url.includes('instagram.com')) data = scrapeInstagram(maxPosts);
    else if (url.includes('reddit.com')) data = scrapeReddit(maxPosts);
    else if (url.includes('linkedin.com')) data = scrapeLinkedIn(maxPosts);
    else if (url.includes('facebook.com')) data = scrapeFacebook(maxPosts);
  } catch (e) {
    console.error('[PersonaLens] Scraper error:', e);
  }

  // If platform scraper got very little, supplement with generic scrape
  if (data) {
    const wordCount = _plCountScrapedWords(data);
    console.log('[PersonaLens] Platform scrape got', wordCount, 'words');
    if (wordCount < 80) {
      console.log('[PersonaLens] Supplementing with generic text scrape...');
      const generic = scrapeGeneric();
      // Merge generic posts into platform data
      data.posts = [
        ...(data.posts || []),
        ...(generic.posts || [])
      ];
      // Fill in missing fields
      if (!data.name) data.name = generic.name;
      if (!data.bio) data.bio = generic.bio;
    }
  } else {
    // No platform detected or scraper failed — use generic
    console.log('[PersonaLens] Using generic scraper');
    data = scrapeGeneric();
  }

  return data;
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

function qAll(selector, limit = 30) {
  try {
    return [...document.querySelectorAll(selector)]
      .slice(0, limit)
      .map(el => el.innerText?.trim())
      .filter(t => t && t.length > 5) // skip tiny fragments
      .filter((v, i, a) => a.indexOf(v) === i); // dedupe
  } catch { return []; }
}

// Try multiple selectors, return first non-empty
function qFirst(...selectors) {
  for (const s of selectors) {
    const val = q(s);
    if (val && val.length > 1) return val;
  }
  return '';
}

// Try multiple selectors for arrays, merge results
function qAllMulti(limit, ...selectors) {
  const results = [];
  const seen = new Set();
  for (const s of selectors) {
    const items = qAll(s, limit);
    for (const item of items) {
      if (!seen.has(item) && results.length < limit) {
        seen.add(item);
        results.push(item);
      }
    }
  }
  return results;
}

function _plCountScrapedWords(data) {
  const text = [
    data.bio, data.about,
    ...(data.posts || []),
    ...(data.comments || [])
  ].filter(Boolean).join(' ');
  return text.split(/\s+/).filter(Boolean).length;
}

// ─── Generic Fallback Scraper ────────────────────────
// Grabs all meaningful text blocks from the page
function scrapeGeneric() {
  const platform = detectPlatform() || 'Unknown';

  // Try to find the main heading / name
  const name = qFirst(
    'h1', 'h2',
    '[role="heading"][aria-level="1"]',
    '[data-testid="UserName"]'
  );

  // Grab all meaningful text blocks
  const textSelectors = [
    'article p', 'article span', 'article div[lang]',
    '[data-testid="tweetText"]',
    'p', 'span[dir="auto"]',
    '[role="article"] span',
    'div[data-ad-rendering-role] span',
    '.usertext-body p',
    'h3', 'h2:not(:first-of-type)'
  ];

  const texts = [];
  const seen = new Set();

  for (const sel of textSelectors) {
    try {
      const elements = document.querySelectorAll(sel);
      for (const el of elements) {
        const text = el.innerText?.trim();
        if (text && text.length > 15 && text.length < 2000 && !seen.has(text)) {
          // Skip navigation, buttons, timestamps, and other UI chrome
          const lower = text.toLowerCase();
          if (lower.includes('cookie') || lower.includes('sign up') ||
              lower.includes('log in') || lower.includes('privacy policy') ||
              lower.includes('terms of service') || lower === 'follow' ||
              lower === 'following' || lower === 'share' || lower === 'reply' ||
              lower === 'repost' || lower === 'like') {
            continue;
          }
          seen.add(text);
          texts.push(text);
          if (texts.length >= 50) break;
        }
      }
    } catch {}
    if (texts.length >= 50) break;
  }

  // NUCLEAR FALLBACK: If we still don't have enough text, literally just grab the whole page body
  if (texts.length < 3) {
    console.log('[PersonaLens] Structured generic scraper failed. Using nuclear full-page text grab.');
    const rawText = document.body?.innerText || '';
    // Split by double newlines or long gaps to simulate posts
    const chunks = rawText.split(/\n\s*\n/).map(t => t.trim()).filter(t => t.length > 10);
    // Add up to 30 chunks, skipping tiny ones
    for (const chunk of chunks) {
      if (!seen.has(chunk)) {
        seen.add(chunk);
        texts.push(chunk.substring(0, 500)); // Cap each chunk to prevent massive tokens
      }
      if (texts.length >= 30) break;
    }
  }

  return {
    platform: platform.charAt(0).toUpperCase() + platform.slice(1),
    name: name || 'User',
    bio: '',
    posts: texts
  };
}
