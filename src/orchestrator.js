'use strict';
const fs = require('fs');
const path = require('path');
const cfg = require('../config/selectors');
const { launch } = require('./browser');
const helium10 = require('./investigators/helium10');
const sellerCentral = require('./investigators/sellerCentral');
const ads = require('./investigators/ads');

const INVESTIGATORS = [helium10, sellerCentral, ads];

function loadSkuMap() {
  const p = path.resolve(__dirname, '..', 'config', 'skuMap.json');
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

function resolveAsin(map, region, group) {
  if (!map) return null;
  const r = map[region];
  if (!r) return null;
  return r[group] || null;
}

/** Which investigators handle a given driver. */
function routeFor(driver) {
  return INVESTIGATORS.filter((inv) => inv.handles.includes(driver));
}

/**
 * Run investigations for a triage result.
 * @param result triage() output
 * @param opts { headless, onProgress(msg), limit }
 * Mutates each flag with flag.investigation = { mapped, results[] }.
 */
async function investigate(result, opts = {}) {
  const onProgress = opts.onProgress || (() => {});
  const limit = opts.limit ?? 999;
  const map = loadSkuMap();
  if (!map) {
    onProgress({ level: 'warn', msg: 'No config/skuMap.json found. Copy skuMap.example.json -> skuMap.json and fill ASINs. Investigation skipped; triage still shown.' });
    return result;
  }

  const flags = [...result.rev, ...result.cvr].slice(0, limit);
  onProgress({ level: 'info', msg: `Launching browser for ${flags.length} flags...` });
  const context = await launch({ headless: opts.headless ?? true });

  try {
    let i = 0;
    for (const flag of flags) {
      i++;
      const realm = cfg.realms[flag.region];
      const mapping = resolveAsin(map, flag.region, flag.group);
      flag.investigation = { mapped: !!mapping, results: [] };

      if (!realm) {
        onProgress({ level: 'warn', msg: `[${i}/${flags.length}] ${flag.group}/${flag.region}: no realm configured, skipping.` });
        continue;
      }
      if (!mapping) {
        onProgress({ level: 'warn', msg: `[${i}/${flags.length}] ${flag.group}/${flag.region}: no ASIN in skuMap, skipping lookup.` });
        continue;
      }

      const investigators = routeFor(flag.diagnosis.driver);
      onProgress({ level: 'info', msg: `[${i}/${flags.length}] ${flag.group}/${flag.region} (${flag.diagnosis.driver}) \u2192 ${investigators.length} source(s)` });

      for (const inv of investigators) {
        try {
          const res = await inv.investigate(context, flag, mapping.asin, mapping.sku, realm);
          flag.investigation.results.push(res);
          onProgress({ level: res.ok ? 'ok' : 'warn',
            msg: `    ${res.source}: ${res.ok ? res.evidence.length + ' item(s)' : (res.note || 'no data')}` });
        } catch (e) {
          flag.investigation.results.push({ ok: false, source: inv.handles.join('/'), evidence: [], note: e.message });
          onProgress({ level: 'error', msg: `    error: ${e.message}` });
        }
      }
    }
  } finally {
    await context.close().catch(() => {});
  }
  onProgress({ level: 'ok', msg: 'Investigation complete.' });
  return result;
}

module.exports = { investigate, loadSkuMap, routeFor };
