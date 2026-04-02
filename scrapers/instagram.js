// PersonaLens — Instagram DOM Scraper

function scrapeInstagram() {
  return {
    platform: 'Instagram',
    name: q('header h2') || q('header h1') || q('h2'),
    bio: q('header section > div:last-child > span') ||
         q('._aa_c') ||
         q('[class*="biography"]') ||
         q('header span:not([class*="count"])'),
    posts: qAll('._a9zs, [class*="caption"], article span', 20),
    followers: q('header ul li:nth-child(2) span') ||
               q('a[href$="/followers/"] span')
  };
}
