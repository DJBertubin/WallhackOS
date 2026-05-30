'use strict';
// Pure-logic test. No browser, no network. Run: npm test
const assert = require('assert');
const { triage } = require('../src/triage');

// Tiny synthetic row builder matching the column layout (idx -> value).
function blankRow() { return new Array(151).fill(''); }
function setBlock(r, idx, w21, w20, pct) { r[idx] = w21; r[idx + 1] = w20; r[idx + 2] = pct; }

const r = blankRow();
r[2] = 'USA'; r[3] = 'Skates';
setBlock(r, 14, '$10,000', '$8,000', '25%');   // revenue +25%
setBlock(r, 24, '12%', '9%', '33%');           // full cvr +33%
setBlock(r, 29, '1000', '1020', '-2%');        // sessions flat
setBlock(r, 34, '$100', '$100', '0%');         // asp flat
setBlock(r, 75, '11%', '9%', '22%');           // ad cvr
setBlock(r, 80, '13%', '9%', '44%');           // org cvr (dominant)
setBlock(r, 65, '300', '310', '-3%');          // ad sess
setBlock(r, 70, '700', '710', '-1%');          // org sess

// header row so loader picks up week labels
const hdr = blankRow(); hdr[14] = 'W21'; hdr[15] = 'W20';
const dataFrom = blankRow(); dataFrom[1] = 'Data From:'; dataFrom[2] = '5/31/2026';

const csv = [hdr, dataFrom, r].map((row) => row.map((c) => `"${c}"`).join(',')).join('\n');
const t = triage(csv, { revFloor: 0, sessFloor: 0 });

assert.strictEqual(t.counts.rev, 1, 'expected 1 revenue flag');
assert.strictEqual(t.counts.cvr, 1, 'expected 1 cvr flag');
assert.strictEqual(t.rev[0].diagnosis.driver, 'Conversion', 'revenue driver should be Conversion');
assert.ok(t.cvr[0].diagnosis.driver.includes('Organic'), 'cvr driver should be organic-led');
assert.strictEqual(Math.round(t.rev[0].swing), 2000, 'swing should be $2000');

console.log('All engine tests passed.');
console.log('  rev driver:', t.rev[0].diagnosis.driver, '| cvr driver:', t.cvr[0].diagnosis.driver);
