// PersonaLens — Twitter/X DOM Scraper
// Uses multiple fallback selectors to handle Twitter's dynamic DOM

function scrapeTwitter(maxPosts = 60) {
  return {
    platform: 'Twitter/X',
    name: qFirst(
      '[data-testid="UserName"]',
      'div[data-testid="UserName"] span',
      'h2[role="heading"] span',
      'h1 span',
      'h2 span'
    ),
    bio: qFirst(
      '[data-testid="UserDescription"]',
      'div[data-testid="UserDescription"]',
      '[data-testid="UserBio"]'
    ),
    location: qFirst(
      '[data-testid="UserLocation"]',
      '[data-testid="UserProfileHeader_Items"] span[data-testid="UserLocation"]'
    ),
    website: qFirst(
      '[data-testid="UserUrl"]',
      '[data-testid="UserProfileHeader_Items"] a[href*="t.co"]'
    ),
    followers: qFirst(
      'a[href$="/followers"] span',
      'a[href$="/verified_followers"] span',
      '[href*="followers"] span'
    ),
    joinDate: q('[data-testid="UserJoinDate"]'),
    posts: qAllMulti(maxPosts,
      '[data-testid="tweetText"]',
      'article div[lang]',
      'article [data-testid="tweetText"] span',
      '[data-testid="cellInnerDiv"] div[lang]'
    )
  };
}
