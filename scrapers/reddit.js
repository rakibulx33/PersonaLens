// PersonaLens — Reddit DOM Scraper
// Handles old reddit, new reddit, and sh.reddit redesign

function scrapeReddit(maxPosts = 60) {
  return {
    platform: 'Reddit',
    name: qFirst(
      'h1',
      '[data-testid="profile-header"] h1',
      'h4.displayName',
      '#profile--id-card--highlight-tooltip--karma',
      'a[data-click-id="user"]'
    ),
    bio: qFirst(
      '[id*="profile-description"]',
      '.profileHeader-description',
      '[data-testid="profile-description"]',
      'p.profileHeader-description',
      '#profile--id-card--hover-body p'
    ),
    karma: qFirst(
      '[id*="profile-karma"]',
      '#profile--id-card--highlight-tooltip--karma',
      'span[data-testid="karma"]'
    ),
    posts: qAllMulti(maxPosts,
      // New Reddit / sh.reddit
      'shreddit-post [slot="title"]',
      'shreddit-post [slot="text-body"]',
      'shreddit-post h3',
      '[data-testid="post-title"]',
      'a[data-click-id="body"] h3',
      // Old Reddit
      'a.title',
      '.thing .title a',
      // Post body text
      '.Post h3',
      'h3.Post__title',
      '[data-adclicklocation="title"] h3',
      // Self text
      '.RichTextJSON-root',
      '.usertext-body p',
      '.md p'
    ),
    comments: qAllMulti(Math.max(10, Math.floor(maxPosts * 0.8)),
      // New Reddit
      'shreddit-comment p',
      'shreddit-comment [slot="comment"]',
      '[data-testid="comment"] p',
      '.Comment__body p',
      // Old Reddit
      '.usertext-body p',
      '.md p',
      '.comment .md p'
    )
  };
}
