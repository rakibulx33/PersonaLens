// PersonaLens — Twitter/X DOM Scraper
// Uses multiple fallback selectors to handle Twitter's dynamic DOM
// Separates replies/comments from original posts for weighted analysis

function scrapeTwitter(maxPosts = 60) {
  // Grab all tweet text elements
  const allTweets = qAllMulti(maxPosts,
    '[data-testid="tweetText"]',
    'article div[lang]',
    'article [data-testid="tweetText"] span',
    '[data-testid="cellInnerDiv"] div[lang]'
  );

  // Separate replies from original posts
  // Replies on Twitter typically start with @mentions or are in reply threads
  const comments = [];
  const posts = [];

  for (const tweet of allTweets) {
    const trimmed = tweet.trim();
    // Detect replies: starts with @, or contains "Replying to"
    if (trimmed.startsWith('@') || trimmed.toLowerCase().includes('replying to')) {
      comments.push(trimmed);
    } else {
      posts.push(trimmed);
    }
  }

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
    posts,
    comments
  };
}
