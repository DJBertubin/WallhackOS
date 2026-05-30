'use strict';
const { parseCSV, num } = require('./parseCsv');

// ---- Column map (0-based). current value = idx, WoW % change = idx + 2 ----
// Derived from the Wallhack "Team View / Organic Dashboard" export layout.
const B = {
  rev: 14, units: 19, cvr: 24, sess: 29, asp: 34,
  adrev: 40, orgrev: 45, adunits: 50, adunitsAll: 55, orgunits: 60,
  adsess: 65, orgsess: 70, adcvr: 75, orgcvr: 80, spend: 86,
  tacos: 91, acos: 96, roas: 101, cpc: 106, imp: 111, ctr: 116,
  cpm: 121, adrevSku: 126, gp: 131, drr: 136, gm: 141, roi: 146,
};
const REGION_COL = 2, GROUP_COL = 3;

const cur = (r, k) => num(r[B[k]]);
const wow = (r, k) => num(r[B[k] + 2]);

function loadRows(text) {
  const rows = parseCSV(text);
  const meta = {};
  for (const r of rows) {
    if (r[1] && r[1].trim() === 'Data From:') meta.dataFrom = (r[2] || '').trim();
    if (r[B.rev] === 'W21') { meta.w1 = r[B.rev]; meta.w0 = r[B.rev + 1]; }
  }
  const data = [];
  for (const r of rows) {
    if (r.length < 40) continue;
    const region = (r[REGION_COL] || '').trim();
    const grp = (r[GROUP_COL] || '').trim();
    if (!region || !grp) continue;
    if (cur(r, 'rev') === null) continue;
    data.push(r);
  }
  return { data, meta, rows };
}

function pick(...pairs) {
  let best = null;
  for (const [label, val] of pairs) {
    if (val == null) continue;
    if (!best || Math.abs(val) > Math.abs(best.val)) best = { label, val };
  }
  return best;
}
const f = (v) => (v == null ? 'n/a' : (v >= 0 ? '+' : '') + v.toFixed(1) + '%');

function diagnoseCVR(r) {
  const aa = wow(r, 'cvr'), dir = aa >= 0 ? 'rose' : 'fell';
  const adc = wow(r, 'adcvr'), orgc = wow(r, 'orgcvr'), ad = wow(r, 'adsess'), org = wow(r, 'orgsess');
  if (Math.abs(aa) >= 99.5 && (cur(r, 'cvr') === 0 || cur(r, 'cvr') == null))
    return { driver: 'Zero / shutoff', short: 'CVR went to zero alongside the listing going dark.',
      text: 'Conversion collapsed to zero, which lines up with the SKU going dark (out of stock or suppressed) rather than a true conversion problem.' };
  const adSpike = ad != null && ad > 80;
  const dom = pick(['Ad CVR', adc], ['Organic CVR', orgc]);
  if (adSpike && adc != null && adc < 0)
    return { driver: 'Ad traffic quality',
      short: `Ad sessions jumped ${f(ad)} and ad CVR dropped ${f(adc)} \u2014 scaling into looser, lower-intent traffic.`,
      text: `Full CVR ${dir} ${f(aa)}. Ad sessions spiked ${f(ad)} while ad CVR fell ${f(adc)}; organic CVR ${f(orgc)}. Signature of pushing budget into broader/auto traffic that converts worse. The fix lives in the campaigns, not the listing.` };
  if (dom && dom.label === 'Organic CVR')
    return { driver: 'Organic / listing',
      short: `Organic CVR moved ${f(orgc)} (ad CVR ${f(adc)}), so the listing/offer is the lever.`,
      text: `Full CVR ${dir} ${f(aa)}, led by organic conversion ${f(orgc)} (ad CVR ${f(adc)}). Points at the listing/offer: price, buy-box, reviews/rating, image or A+ changes, or a competitor move.` };
  if (dom && dom.label === 'Ad CVR')
    return { driver: 'Ad targeting',
      short: `Ad CVR moved ${f(adc)} (organic ${f(orgc)}), so check targeting/placement.`,
      text: `Full CVR ${dir} ${f(aa)}, led by ad conversion ${f(adc)} (organic ${f(orgc)}). Look at which campaigns, match types or placements shifted, and any search-term/negative change.` };
  return { driver: 'Traffic mix',
    short: `Sub-CVRs stable; full-CVR move is a mix shift (ad ${f(ad)} vs organic ${f(org)}).`,
    text: `Full CVR ${dir} ${f(aa)} even though ad CVR ${f(adc)} and organic CVR ${f(orgc)} were relatively stable. This is a mix shift: ad sessions ${f(ad)}, organic ${f(org)}.` };
}

function diagnoseRevenue(r) {
  const q = wow(r, 'rev'), dir = q >= 0 ? 'rose' : 'fell';
  const ds = wow(r, 'sess'), dc = wow(r, 'cvr'), da = wow(r, 'asp');
  const revNow = cur(r, 'rev');
  if (Math.abs(q) >= 99.5 && revNow === 0)
    return { driver: 'Zero / shutoff',
      text: 'Revenue went to zero this week. Almost never a marketing problem \u2014 it is a listing or inventory event: out of stock, suppressed/closed listing, or intentionally retired.' };
  if (q >= 150)
    return { driver: 'Low-base surge',
      text: `Revenue more than doubled off a small base; sessions ${f(ds)} (ad ${f(wow(r, 'adsess'))}, organic ${f(wow(r, 'orgsess'))}). Confirm relaunch / deal / ad switch-on and whether it is repeatable.` };
  const dom = pick(['Sessions', ds], ['Conversion rate', dc], ['Price (ASP)', da]);
  if (!dom) return { driver: 'Mixed', text: 'Drivers flat or missing; likely a units/mix artifact. Check unit counts directly.' };
  if (dom.label === 'Sessions') {
    const ad = wow(r, 'adsess'), org = wow(r, 'orgsess'), sp = wow(r, 'spend'), imp = wow(r, 'imp');
    const adLed = ad != null && org != null && Math.abs(ad) > Math.abs(org);
    return { driver: adLed ? 'Paid traffic' : 'Organic traffic',
      text: `Revenue ${dir} ${f(q)}; dominant lever is traffic ${f(ds)}. ` + (adLed
        ? `Led by paid: ad sessions ${f(ad)}, spend ${f(sp)}, impressions ${f(imp)}. Tracks an ad change.`
        : `Led by organic: organic sessions ${f(org)} vs ad sessions ${f(ad)}. Points to ranking, deal/badge, or seasonality.`) };
  }
  if (dom.label === 'Conversion rate') {
    const c = diagnoseCVR(r);
    return { driver: 'Conversion', text: `Revenue ${dir} ${f(q)}; traffic held but conversion did the work. ${c.short}` };
  }
  return { driver: 'Price / ASP',
    text: `Revenue ${dir} ${f(q)}; traffic and conversion steady, the mover was price/ASP ${f(da)}. Check price change, coupon/deal start-end, or child-ASIN mix.` };
}

// ---- main triage ----
function triage(text, opts = {}) {
  const o = Object.assign({
    revThreshold: 15, cvrThreshold: 15, revFloor: 2000, sessFloor: 300,
    excludeRegions: ['Global'], hideRollup: true, hideZero: true,
  }, opts);
  const { data, meta } = loadRows(text);

  const eligible = data.filter((r) => {
    const reg = r[REGION_COL].trim();
    if (o.excludeRegions.includes(reg)) return false;
    if (o.hideRollup && r[GROUP_COL].trim().toLowerCase().startsWith('total')) return false;
    return true;
  });

  const rev = [];
  for (const r of eligible) {
    const q = wow(r, 'rev'); if (q == null) continue;
    const revNow = cur(r, 'rev') || 0;
    if (o.hideZero && revNow === 0) continue;
    if (Math.abs(q) < o.revThreshold) continue;
    if (revNow < o.revFloor) continue;
    const revPrev = num(r[B.rev + 1]) || 0;
    rev.push({ region: r[REGION_COL].trim(), group: r[GROUP_COL].trim(), metric: 'revenue',
      pct: q, valueNow: revNow, valuePrev: revPrev, swing: Math.abs(revNow - revPrev),
      diagnosis: diagnoseRevenue(r), drivers: driverSnapshot(r, 'rev'), row: r });
  }
  rev.sort((a, b) => b.swing - a.swing);

  const cvr = [];
  for (const r of eligible) {
    const aa = wow(r, 'cvr'); if (aa == null) continue;
    const revNow = cur(r, 'rev') || 0, sess = cur(r, 'sess') || 0;
    if (o.hideZero && revNow === 0) continue;
    if (Math.abs(aa) < o.cvrThreshold) continue;
    if (sess < o.sessFloor) continue;
    cvr.push({ region: r[REGION_COL].trim(), group: r[GROUP_COL].trim(), metric: 'cvr',
      pct: aa, valueNow: cur(r, 'cvr'), sessions: sess,
      diagnosis: diagnoseCVR(r), drivers: driverSnapshot(r, 'cvr'), row: r });
  }
  cvr.sort((a, b) => (b.valueNow || 0) - (a.valueNow || 0));

  return { meta, options: o, counts: { rev: rev.length, cvr: cvr.length, data: data.length, eligible: eligible.length }, rev, cvr };
}

function driverSnapshot(r, kind) {
  if (kind === 'rev') return {
    sessions: wow(r, 'sess'), cvr: wow(r, 'cvr'), asp: wow(r, 'asp'),
    adSess: wow(r, 'adsess'), orgSess: wow(r, 'orgsess'), spend: wow(r, 'spend'),
    impressions: wow(r, 'imp'), ctr: wow(r, 'ctr'), cpc: wow(r, 'cpc'),
    orgRev: wow(r, 'orgrev'), adRev: wow(r, 'adrev'), acos: wow(r, 'acos'),
  };
  return {
    adCvr: wow(r, 'adcvr'), orgCvr: wow(r, 'orgcvr'),
    adSess: wow(r, 'adsess'), orgSess: wow(r, 'orgsess'), totSess: wow(r, 'sess'),
  };
}

module.exports = { triage, loadRows, diagnoseRevenue, diagnoseCVR, B, cur, wow, f };
