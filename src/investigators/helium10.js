'use strict';
const cfg = require('../../config/selectors');
const { humanPause, needsLogin, textOf } = require('../browser');

/**
 * Pull keyword ranks for an ASIN from Helium10 Keyword Tracker.
 * Used to explain ORGANIC TRAFFIC flags (a rank slip on a head term => fewer organic sessions).
 * Returns { ok, source, evidence[], note }.
 */
async function investigate(context, flag, asin) {
  const page = await context.newPage();
  const out = { ok: false, source: 'Helium10 Keyword Tracker', evidence: [], note: '' };
  try {
    await page.goto(cfg.helium10.keywordTracker, { waitUntil: 'domcontentloaded' });
    await humanPause();
    if (await needsLogin(page)) {
      out.note = 'Not logged in to Helium10. Run `npm run login` and sign in once.';
      return out;
    }
    const s = cfg.helium10.sel;
    const input = await page.$(s.searchAsinInput);
    if (input) { await input.fill(asin); await page.keyboard.press('Enter'); await humanPause(); }

    await page.waitForSelector(s.rankRow, { timeout: 15000 }).catch(() => {});
    const rows = await page.$$(s.rankRow);
    for (const row of rows.slice(0, 12)) {
      const kw = await textOf(row, s.keywordCell);
      const rank = await textOf(row, s.rankCell);
      const change = await textOf(row, s.changeCell);
      if (kw) out.evidence.push({ keyword: kw, rank, change });
    }
    out.ok = out.evidence.length > 0;
    if (!out.ok) out.note = 'Reached Keyword Tracker but no rank rows parsed \u2014 tune helium10.sel selectors (see README).';
  } catch (e) {
    out.note = 'Helium10 error: ' + e.message;
  } finally {
    await page.close().catch(() => {});
  }
  return out;
}

module.exports = { investigate, handles: ['Organic traffic', 'Organic / listing'] };
