// PersonaLens — Instagram DOM Scraper
// Instagram changes classes constantly — use structural selectors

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
    )
  };
}
