// PersonaLens — LinkedIn DOM Scraper

function scrapeLinkedIn() {
  return {
    platform: 'LinkedIn',
    name: q('h1.text-heading-xlarge') || q('h1'),
    bio: q('.text-body-medium.break-words') || q('.top-card__subline__info'),
    headline: q('.text-body-medium.break-words'),
    about: q('#about ~ .display-flex p') ||
           q('section.pv-about-section p') ||
           q('[class*="about"] span[aria-hidden="true"]'),
    experience: qAll('.experience-item__title, [class*="experience"] span[aria-hidden="true"]', 10),
    posts: qAll('.feed-shared-text, .feed-shared-update-v2__description', 15)
  };
}
