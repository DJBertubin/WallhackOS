'use strict';
const cfg = require('../../config/selectors');
const { humanPause, needsLogin, textOf } = require('../browser');

/**
 * Explains PAID TRAFFIC / ad-quality / ad-targeting flags.
 * Opens the campaign manager and reads the campaign table (name, spend, sales, ACOS).
 * The orchestrator already knows spend moved (from the dashboard); this finds WHICH
 * campaign so you go straight to it instead of hunting.
 */
async function investigate(context, flag, asin, sku, realm) {
  const page = await context.newPage();
  const out = { ok: false, source: 'Amazon Ads console', evidence: [], note: '' };
  try {
    await page.goto(realm.ads + cfg.ads.campaignsPath, { waitUntil: 'domcontentloaded' });
    await humanPause();
    if (await needsLogin(page)) {
      out.note = 'Not logged in to Amazon Ads. Run `npm run login` and sign in once.';
      return out;
    }
    const s = cfg.ads.sel;
    await page.waitForSelector(s.row, { timeout: 15000 }).catch(() => {});
    const rows = await page.$$(s.row);
    const parsed = [];
    for (const row of rows.slice(0, 40)) {
      const name = await textOf(row, s.nameCell);
      const spend = await textOf(row, s.spendCell);
      const sales = await textOf(row, s.salesCell);
      const acos = await textOf(row, s.acosCell);
      if (name) parsed.push({ name, spend, sales, acos });
    }
    // Heuristic: surface campaigns whose name references this SKU/ASIN, else top spenders.
    const key = (sku || '').toLowerCase();
    const matched = parsed.filter((c) => key && c.name.toLowerCase().includes(key));
    out.evidence = (matched.length ? matched : parsed).slice(0, 8);
    out.ok = out.evidence.length > 0;
    if (!out.ok) out.note = 'Reached campaign manager but no rows parsed \u2014 tune ads.sel selectors (see README).';
    else if (!matched.length) out.note = 'No campaign name matched the SKU; showing top campaigns. Set the date range to your two weeks in the UI for an exact spend delta.';
  } catch (e) {
    out.note = 'Ads error: ' + e.message;
  } finally {
    await page.close().catch(() => {});
  }
  return out;
}

module.exports = { investigate, handles: ['Paid traffic', 'Ad traffic quality', 'Ad targeting', 'Low-base surge'] };
