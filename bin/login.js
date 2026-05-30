'use strict';
/**
 * Run: npm run login
 * Opens a real browser window. Log in to Seller Central, Helium10, and the Ads
 * console in the tabs that open (solve any 2FA / CAPTCHA yourself). Your session
 * is saved to data/session and reused by every later run. Close the window when done.
 *
 * We never type or store your passwords. You sign in by hand, once.
 */
const cfg = require('../config/selectors');
const { launch } = require('../src/browser');

(async () => {
  const context = await launch({ headless: false });
  const targets = [
    cfg.realms.USA.sc,
    cfg.helium10.base,
    cfg.realms.USA.ads,
  ];
  for (const url of targets) {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => {});
  }
  console.log('\n========================================================');
  console.log(' Log in to each tab by hand (2FA / CAPTCHA included).');
  console.log(' Also open any OTHER regions you sell in and log in there');
  console.log(' (sellercentral.amazon.co.uk, .co.jp, .ca, etc.).');
  console.log(' Your session persists in data/session.');
  console.log(' CLOSE the browser window when finished.');
  console.log('========================================================\n');
  // Keep process alive until the user closes the browser.
  await new Promise((resolve) => context.on('close', resolve));
  console.log('Session saved. You can now run: npm start  (or)  npm run report -- <csv>');
  process.exit(0);
})();
