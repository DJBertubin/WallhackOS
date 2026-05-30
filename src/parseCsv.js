'use strict';
// Minimal, dependency-free CSV parser that handles quoted commas and newlines.
function parseCSV(text) {
  const rows = [];
  let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else {
      if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c === '\r') { /* skip */ }
      else cur += c;
    }
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

function num(x) {
  if (x == null) return null;
  let s = String(x).trim();
  if (!s) return null;
  const neg = s.startsWith('(') && s.endsWith(')');
  s = s.replace(/[$,%]/g, '').replace(/kr\.?/g, '').replace(/[()]/g, '').trim();
  if (s === '' || s === '-') return null;
  const v = parseFloat(s);
  return isNaN(v) ? null : (neg ? -v : v);
}

module.exports = { parseCSV, num };
