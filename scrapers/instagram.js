// PersonaLens — Instagram DOM Scraper
// Instagram changes classes constantly — use structural selectors
// Separates comments from posts/captions for weighted analysis

function scrapeInstagram(maxPosts = 60) {
  return {
    platform: 'Instagram',
    name: qFirst(
      'header h2',
      'header h1',
      'h2',
      'h1',
      'span[dir="auto"]'
    ),
    bio: qFirst(
      'header section > div:last-child > span',
      'header section span',
      '._aa_c',
      '[class*="biography"]',
      'header span[dir="auto"]',
      'section > div > span'
    ),
    followers: qFirst(
      'header ul li:nth-child(2) span',
      'a[href$="/followers/"] span',
      'ul li:nth-child(2) span span'
    ),
    posts: qAllMulti(maxPosts,
      '._a9zs',
      '[class*="caption"]',
      'article span[dir="auto"]',
      'ul[class] li h3 + div span',
      'div[role="dialog"] span',
      'article span',
      'span[dir="auto"]'
    ),
    comments: qAllMulti(Math.max(10, Math.floor(maxPosts * 0.8)),
      // Comment sections in post dialogs
      'ul ul li span[dir="auto"]',
      'ul[class] > li:not(:first-child) span',
      'div[role="dialog"] ul li span',
      // Comment text under posts
      '[class*="comment"] span',
      'article ul ul span[dir="auto"]',
      'ul > div > li span[dir="auto"]'
    )
  };
}
