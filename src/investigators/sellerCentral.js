'use strict';
const cfg = require('../../config/selectors');
const { humanPause, needsLogin, textOf } = require('../browser');

/**
 * Explains CONVERSION / listing flags. Pulls three cheap, high-signal things:
 *   1) Public PDP: current price, star rating, review count (no login needed).
 *   2) Inventory status: in-stock / suppressed (login).
 * The full Business Report table parse is left as a tuneable hook (sel in config),
 * because that report's DOM is account-specific.
 */
async function investigate(context, flag, asin, sku, realm) {
  const out = { ok: false, source: 'Seller Central + PDP', evidence: [], note: '' };

  // 1) Public product detail page - works without login, very reliable signal.
  const pdpPage = await context.newPage();
  try {
    const dpHost = realm.sc.replace('sellercentral-europe', 'www')
      .replace('sellercentral', 'www');
    await pdpPage.goto(`${dpHost}/dp/${asin}`, { waitUntil: 'domcontentloaded' });
    await humanPause();
    const price = await textOf(pdpPage, '.a-price .a-offscreen, #corePrice_feature_div .a-offscreen, span.a-price > span.a-offscreen');
    const rating = await textOf(pdpPage, '#acrPopover, [data-hook="rating-out-of-text"], i.a-icon-star span');
    const reviews = await textOf(pdpPage, '#acrCustomerReviewText, [data-hook="total-review-count"]');
    const title = await textOf(pdpPage, '#productTitle');
    if (price || rating || reviews) {
      out.evidence.push({ kind: 'PDP snapshot', title, price, rating, reviews });
      out.ok = true;
    } else {
      out.note = 'PDP loaded but price/rating not parsed (page variant or captcha). ';
    }
  } catch (e) {
    out.note += 'PDP error: ' + e.message + ' ';
  } finally { await pdpPage.close().catch(() => {}); }

  // 2) Inventory status (requires login).
  const invPage = await context.newPage();
  try {
    await invPage.goto(realm.sc + cfg.sellerCentral.inventoryPath, { waitUntil: 'domcontentloaded' });
    await humanPause();
    if (await needsLogin(invPage)) {
      out.note += 'Not logged in to Seller Central (inventory skipped). Run `npm run login`.';
    } else {
      const s = cfg.sellerCentral.invSel;
      const box = await invPage.$(s.searchBox);
      if (box) { await box.fill(sku || asin); await invPage.keyboard.press('Enter'); await humanPause(); }
      const status = await textOf(invPage, s.statusBadge);
      const available = await textOf(invPage, s.availableCell);
      if (status || available) {
        out.evidence.push({ kind: 'Inventory', status, available });
        out.ok = true;
      }
    }
  } catch (e) {
    out.note += 'Inventory error: ' + e.message + ' ';
  } finally { await invPage.close().catch(() => {}); }

  return out;
}

module.exports = { investigate, handles: ['Conversion', 'Organic / listing', 'Price / ASP', 'Zero / shutoff', 'Mixed', 'Traffic mix'] };
