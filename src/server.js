'use strict';
const path = require('path');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const { triage } = require('./triage');
const { investigate } = require('./orchestrator');
const { render } = require('./report');
const { saveRun, recentRuns } = require('./db');

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
app.use(express.json());
app.use(express.static(path.join(__dirname, 'web')));
// Saved HTML reports live in the project-root output/ dir; serve them so the
// "Open saved report" link in the UI resolves.
app.use('/output', express.static(path.resolve(__dirname, '..', 'output')));

// In-memory job store for SSE progress.
const jobs = new Map();

app.post('/api/triage', upload.single('csv'), (req, res) => {
  try {
    const text = req.file.buffer.toString('utf8');
    const opts = {};
    for (const k of ['revThreshold', 'cvrThreshold', 'revFloor', 'sessFloor']) {
      if (req.body[k] != null && req.body[k] !== '') opts[k] = Number(req.body[k]);
    }
    const result = triage(text, opts);
    const jobId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    jobs.set(jobId, { result, text, events: [], done: false });
    res.json({ jobId, counts: result.counts, meta: result.meta,
      rev: result.rev.map(strip), cvr: result.cvr.map(strip) });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

function strip(x) {
  return { metric: x.metric, region: x.region, group: x.group, pct: x.pct,
    valueNow: x.valueNow, sessions: x.sessions, swing: x.swing,
    diagnosis: x.diagnosis, drivers: x.drivers };
}

// Kick off investigation; progress streamed via /api/progress/:jobId
app.post('/api/investigate/:jobId', async (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'job not found' });
  const headed = !!req.body.headed;
  const limit = req.body.limit ? Number(req.body.limit) : undefined;
  res.json({ started: true });
  investigate(job.result, {
    headless: !headed, limit,
    onProgress: (p) => { job.events.push(p); },
  }).then(() => {
    job.done = true;
    const runId = saveRun(job.result);
    const outDir = path.resolve(__dirname, '..', 'output');
    fs.mkdirSync(outDir, { recursive: true });
    const file = path.join(outDir, `wallhack_${job.result.meta.w1 || 'week'}_run${runId}.html`);
    fs.writeFileSync(file, render(job.result));
    job.reportFile = file; job.runId = runId;
    job.events.push({ level: 'ok', msg: 'Report saved: ' + file });
  }).catch((e) => { job.done = true; job.events.push({ level: 'error', msg: e.message }); });
});

app.get('/api/progress/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).end();
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  let sent = 0;
  const tick = setInterval(() => {
    while (sent < job.events.length) {
      res.write(`data: ${JSON.stringify(job.events[sent++])}\n\n`);
    }
    if (job.done) {
      res.write(`data: ${JSON.stringify({ level: 'done', result: serialize(job.result), reportFile: job.reportFile })}\n\n`);
      clearInterval(tick); res.end();
    }
  }, 400);
  req.on('close', () => clearInterval(tick));
});

function serialize(result) {
  return { meta: result.meta, counts: result.counts,
    rev: result.rev.map((x) => ({ ...strip(x), investigation: x.investigation })),
    cvr: result.cvr.map((x) => ({ ...strip(x), investigation: x.investigation })) };
}

app.get('/api/history', (req, res) => res.json(recentRuns(15)));

const PORT = process.env.PORT || 5173;
app.listen(PORT, () => {
  console.log(`\n  Wallhack Investigator running:  http://localhost:${PORT}\n`);
  console.log('  First time? Run `npm run login` once to sign in to Amazon/Helium10.\n');
});
