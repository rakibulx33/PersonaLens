// PersonaLens — LinkedIn DOM Scraper
// Separates comments from posts for weighted analysis

function scrapeLinkedIn(maxPosts = 60) {
  return {
    platform: 'LinkedIn',
    name: qFirst(
      'h1.text-heading-xlarge',
      'h1',
      '.pv-top-card--list li',
      '.top-card-layout__title'
    ),
    bio: qFirst(
      '.text-body-medium.break-words',
      '.top-card__subline__info',
      '.pv-top-card--list:nth-child(2)'
    ),
    headline: qFirst(
      '.text-body-medium.break-words',
      '.top-card-layout__headline'
    ),
    about: qFirst(
      '#about ~ .display-flex p',
      '#about ~ div span[aria-hidden="true"]',
      'section.pv-about-section p',
      '[class*="about"] span[aria-hidden="true"]',
      '.pv-shared-text-with-see-more span'
    ),
    experience: qAllMulti(10,
      '.experience-item__title',
      '[class*="experience"] span[aria-hidden="true"]',
      '#experience ~ div span[aria-hidden="true"]'
    ),
    posts: qAllMulti(maxPosts,
      '.feed-shared-text',
      '.feed-shared-update-v2__description',
      '.feed-shared-inline-show-more-text span',
      'span.break-words span[dir="ltr"]',
      '.update-components-text span[dir="ltr"]'
    ),
    comments: qAllMulti(Math.max(10, Math.floor(maxPosts * 0.8)),
      // LinkedIn comment selectors
      '.comments-comment-item__main-content',
      '.comments-comment-texteditor span',
      '[class*="comment"] span[dir="ltr"]',
      '.feed-shared-main-content--comment span',
      '.comments-comment-item span[dir="ltr"]',
      'article[class*="comment"] span'
    )
  };
}
