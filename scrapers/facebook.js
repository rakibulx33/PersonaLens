// PersonaLens — Facebook DOM Scraper

function scrapeFacebook() {
  return {
    platform: 'Facebook',
    name: q('h1') || q('[data-testid="profile_name"]'),
    bio: q('[data-overflowtooltip-content]') ||
         q('[data-testid="profile_intro_card"] span'),
    intro: qAll('[data-testid="profile_intro_card"] li, [class*="profile_intro"] span', 10),
    posts: qAll('[data-ad-rendering-role="story_message"], [data-testid="post_message"]', 20)
  };
}
