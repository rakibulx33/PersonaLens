// PersonaLens — Reddit DOM Scraper

function scrapeReddit() {
  return {
    platform: 'Reddit',
    name: q('h1') || q('[data-testid="profile-header"] h1'),
    bio: q('[id*="profile-description"]') ||
         q('.profileHeader-description') ||
         q('[data-testid="profile-description"]'),
    karma: q('[id*="profile-karma"]') || q('#profile--id-card--highlight-tooltip--karma'),
    posts: qAll('h3, [data-testid="post-title"], shreddit-post [slot="title"]', 25),
    comments: qAll(
      '[data-testid="comment"] p, .usertext-body p, .RichTextJSON-root, shreddit-comment p',
      20
    )
  };
}
