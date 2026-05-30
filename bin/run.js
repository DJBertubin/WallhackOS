'use strict';
/**
 * Run: npm run report -- /path/to/dashboard.csv [--headed] [--no-investigate] [--limit N]
 * Produces an enriched HTML report in ./output and saves the run to data/history.db.
 */
const fs = require('fs');
const path = require('path');
const { triage } = require('../src/triage');
const { investigate } = require('../src/orchestrator');
const { render } = require('../src/report');
const { saveRun } = require('../src/db');

(async () => {
  const args = process.argv.slice(2);
  const csv = args.find((a) => !a.startsWith('--'));
  if (!csv) { console.error('Usage: npm run report -- <dashboard.csv> [--headed] [--no-investigate] [--limit N]'); process.exit(1); }
  if (!fs.existsSync(csv)) { console.error('File not found:', csv); process.exit(1); }

  const headed = args.includes('--headed');
  const doInvestigate = !args.includes('--no-investigate');
  const limIdx = args.indexOf('--limit');
  const limit = limIdx >= 0 ? parseInt(args[limIdx + 1], 10) : undefined;

  const text = fs.readFileSync(csv, 'utf8');
  const result = triage(text);
  console.log(`Triage: ${result.counts.rev} revenue flags, ${result.counts.cvr} CVR flags (of ${result.counts.data} rows).`);

  if (doInvestigate) {
    await investigate(result, { headless: !headed, limit,
      onProgress: (p) => console.log(`  [${p.level}] ${p.msg}`) });
  } else {
    console.log('Skipping investigation (--no-investigate).');
  }

  const runId = saveRun(result);
  const outDir = path.resolve(__dirname, '..', 'output');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `wallhack_${result.meta.w1 || 'week'}_run${runId}.html`);
  fs.writeFileSync(outFile, render(result));
  console.log('\nReport written:', outFile);
  console.log('Saved to history.db as run #' + runId);
  process.exit(0);
})();
