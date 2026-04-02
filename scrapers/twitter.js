// PersonaLens — Twitter/X DOM Scraper

function scrapeTwitter() {
  return {
    platform: 'Twitter/X',
    name: q('[data-testid="UserName"]') || q('div[data-testid="UserName"] span'),
    bio: q('[data-testid="UserDescription"]'),
    location: q('[data-testid="UserLocation"]'),
    website: q('[data-testid="UserUrl"]'),
    followers: q('a[href$="/followers"] span') || q('[href$="/verified_followers"] span'),
    joinDate: q('[data-testid="UserJoinDate"]'),
    posts: qAll('[data-testid="tweetText"]', 30)
  };
}
