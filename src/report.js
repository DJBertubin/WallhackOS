'use strict';
const { f } = require('./triage');

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const money = (v) => (v == null ? '\u2014' : '$' + Math.round(v).toLocaleString());

function evidenceHTML(inv) {
  if (!inv) return '<div class="ev none">Investigation not run.</div>';
  if (!inv.mapped) return '<div class="ev none">No ASIN mapping in skuMap.json \u2014 add it to enable lookups.</div>';
  if (!inv.results || !inv.results.length) return '<div class="ev none">No investigators matched this driver.</div>';
  return inv.results.map((r) => {
    let body;
    if (!r.ok) body = `<div class="note">${esc(r.note || 'no data')}</div>`;
    else body = '<table class="evt"><tbody>' + r.evidence.map((e) =>
      '<tr>' + Object.entries(e).map(([k, v]) => `<td><b>${esc(k)}</b> ${esc(v)}</td>`).join('') + '</tr>'
    ).join('') + '</tbody></table>';
    return `<div class="ev"><div class="evh">${esc(r.source)} ${r.ok ? '<span class="ok">\u2713</span>' : '<span class="warn">!</span>'}</div>${body}</div>`;
  }).join('');
}

function flagHTML(x) {
  const dir = x.pct >= 0 ? 'up' : 'down';
  const d = x.drivers;
  const pills = Object.entries(d).map(([k, v]) =>
    `<span class="pill">${esc(k)} ${f(v)}</span>`).join('');
  return `<div class="flag ${dir}">
    <div class="fh">
      <span class="tag ${dir}">${x.metric === 'revenue' ? 'REV' : 'CVR'} ${dir.toUpperCase()}</span>
      <span class="nm">${esc(x.group)} <small>${esc(x.region)}</small></span>
      <span class="pct ${dir}">${f(x.pct)}</span>
      <span class="dollar">${x.metric === 'revenue' ? money(x.valueNow) : (x.valueNow + '%')}</span>
      <span class="drv">${esc(x.diagnosis.driver)}</span>
    </div>
    <div class="diag">${esc(x.diagnosis.text)}</div>
    <div class="pills">${pills}</div>
    <div class="evidence"><div class="evt-head">Evidence pulled</div>${evidenceHTML(x.investigation)}</div>
  </div>`;
}

function render(result) {
  const css = `
  :root{--bg:#0e1116;--panel:#161b22;--panel2:#1c232d;--line:#2a323d;--ink:#e6edf3;--dim:#8b97a6;--faint:#5b6675;--up:#3fb950;--down:#f0556d;--amber:#e3a008;--accent:#58a6ff;--mono:'DM Mono',ui-monospace,monospace}
  *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:'Archivo',-apple-system,Segoe UI,sans-serif;font-size:14px}
  .wrap{max-width:1100px;margin:0 auto;padding:26px 20px 80px}
  h1{font-size:22px;margin:0 0 2px}h1 b{color:var(--amber)}
  .sub{color:var(--dim);font-family:var(--mono);font-size:12px;margin-bottom:20px}
  .sec h3{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--dim);border-bottom:1px solid var(--line);padding-bottom:7px;margin:26px 0 12px}
  .flag{background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--line);border-radius:9px;padding:12px 15px;margin-bottom:11px}
  .flag.up{border-left-color:var(--up)}.flag.down{border-left-color:var(--down)}
  .fh{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .tag{font-family:var(--mono);font-size:10px;padding:2px 7px;border-radius:5px}
  .tag.up{background:rgba(63,185,80,.1);color:var(--up)}.tag.down{background:rgba(240,85,109,.1);color:var(--down)}
  .nm{font-weight:700;font-size:14px}.nm small{color:var(--faint);font-weight:500;font-family:var(--mono);font-size:11px}
  .pct{font-family:var(--mono);font-size:16px}.pct.up{color:var(--up)}.pct.down{color:var(--down)}
  .dollar{font-family:var(--mono);font-size:12px;color:var(--dim)}
  .drv{margin-left:auto;font-size:11px;color:var(--amber);font-family:var(--mono)}
  .diag{margin:10px 0;color:var(--ink);font-size:13px;line-height:1.5}
  .pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
  .pill{font-family:var(--mono);font-size:10.5px;color:var(--dim);border:1px solid var(--line);border-radius:6px;padding:3px 8px}
  .evidence{background:var(--panel2);border-radius:8px;padding:11px 13px}
  .evt-head{font-size:10.5px;text-transform:uppercase;letter-spacing:.07em;color:var(--faint);margin-bottom:8px;font-weight:600}
  .ev{margin-bottom:9px}.ev.none{color:var(--faint);font-size:12px}
  .evh{font-size:12px;color:var(--accent);font-family:var(--mono);margin-bottom:4px}
  .ok{color:var(--up)}.warn{color:var(--amber)}.note{color:var(--dim);font-size:12px}
  table.evt{width:100%;border-collapse:collapse}table.evt td{font-family:var(--mono);font-size:11.5px;padding:3px 8px 3px 0;color:var(--ink)}
  table.evt td b{color:var(--faint);font-weight:500}`;
  const head = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Wallhack Investigation \u2014 ${esc(result.meta.w1 || '')}</title>
    <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
    <style>${css}</style></head><body><div class="wrap">`;
  const header = `<h1>Wallhack <b>Investigation</b></h1>
    <div class="sub">Week ${esc(result.meta.w1 || '')} vs ${esc(result.meta.w0 || '')} \u00b7 data from ${esc(result.meta.dataFrom || '')} \u00b7 ${result.counts.rev} revenue + ${result.counts.cvr} CVR flags</div>`;
  const rev = `<div class="sec"><h3>Revenue movers (${result.rev.length})</h3>${result.rev.map(flagHTML).join('')}</div>`;
  const cvr = `<div class="sec"><h3>Conversion movers (${result.cvr.length})</h3>${result.cvr.map(flagHTML).join('')}</div>`;
  return head + header + rev + cvr + '</div></body></html>';
}

module.exports = { render };
