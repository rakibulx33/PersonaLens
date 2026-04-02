// PersonaLens — Facebook DOM Scraper

function scrapeFacebook(maxPosts = 60) {
  return {
    platform: 'Facebook',
    name: qFirst(
      'h1',
      '[data-testid="profile_name"]',
      'span.x193iq5w.xeuugli'
    ),
    bio: qFirst(
      '[data-overflowtooltip-content]',
      '[data-testid="profile_intro_card"] span',
      'div[data-pagelet="ProfileTilesFeed_0"] span'
    ),
    intro: qAllMulti(10,
      '[data-testid="profile_intro_card"] li',
      '[class*="profile_intro"] span',
      'div[data-pagelet*="ProfileTilesFeed"] span'
    ),
    posts: qAllMulti(maxPosts,
      '[data-ad-rendering-role="story_message"]',
      '[data-testid="post_message"]',
      '[data-ad-comet-preview="message"]',
      'div[data-ad-preview="message"]',
      '[dir="auto"][style*="text-align"]',
      'div[role="article"] div[dir="auto"]',
      'div[data-pagelet*="FeedUnit"] div[dir="auto"]'
    )
  };
}
