'use strict';
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = path.resolve(__dirname, '..', 'data', 'history.db');
// better-sqlite3 won't create the parent dir; on a fresh clone data/ may not
// exist yet (login hasn't run), so ensure it before opening the database.
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  week TEXT, data_from TEXT,
  rev_flags INTEGER, cvr_flags INTEGER,
  options TEXT
);
CREATE TABLE IF NOT EXISTS findings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER NOT NULL,
  metric TEXT, region TEXT, sku_group TEXT,
  pct REAL, value_now REAL, driver TEXT,
  diagnosis TEXT, evidence TEXT,
  FOREIGN KEY(run_id) REFERENCES runs(id)
);
`);

function saveRun(result) {
  const stmt = db.prepare(`INSERT INTO runs (created_at, week, data_from, rev_flags, cvr_flags, options)
    VALUES (?,?,?,?,?,?)`);
  const info = stmt.run(new Date().toISOString(), result.meta.w1 || '', result.meta.dataFrom || '',
    result.counts.rev, result.counts.cvr, JSON.stringify(result.options));
  const runId = info.lastInsertRowid;
  const fstmt = db.prepare(`INSERT INTO findings
    (run_id, metric, region, sku_group, pct, value_now, driver, diagnosis, evidence)
    VALUES (?,?,?,?,?,?,?,?,?)`);
  const all = [...result.rev, ...result.cvr];
  const tx = db.transaction((items) => {
    for (const x of items) fstmt.run(runId, x.metric, x.region, x.group, x.pct,
      x.valueNow ?? null, x.diagnosis.driver, x.diagnosis.text, JSON.stringify(x.investigation || null));
  });
  tx(all);
  return runId;
}

function recentRuns(n = 10) {
  return db.prepare('SELECT * FROM runs ORDER BY id DESC LIMIT ?').all(n);
}

module.exports = { db, saveRun, recentRuns, DB_PATH };
