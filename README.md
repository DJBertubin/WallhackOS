# Wallhack Investigator

Turns the weekly **Team View → Organic Dashboard** CSV into a triaged, *self-investigating*
Monday report. It:

1. **Reads the CSV** and flags every revenue (col Q) and CVR (col AA) move past your
   thresholds — but adds a **materiality floor** so $59 SKUs swinging ±60% on noise
   don't waste your morning.
2. **Diagnoses the driver** for each flag from the data already in the sheet
   (revenue = sessions × CVR × ASP; CVR = ad vs organic vs mix).
3. **Investigates automatically** by driving *your own logged-in browser session*
   (Playwright, no API) to pull the supporting evidence:
   - **Helium10 Keyword Tracker** → keyword ranks (for organic-traffic flags)
   - **Seller Central + public PDP** → price, rating, review count, inventory status (for conversion/listing flags)
   - **Amazon Ads console** → which campaign moved spend/ACOS (for paid-traffic flags)
4. **Writes an HTML report** and stores every run in a local SQLite history.

No data leaves your machine. No passwords are stored anywhere. You log in by hand, once.

---

## Quick start

```bash
git clone <your-repo-url> wallhack-investigator
cd wallhack-investigator
npm install            # also downloads the Chromium Playwright uses

cp config/skuMap.example.json config/skuMap.json   # then edit with your real ASINs

npm run login          # opens a browser — log in to Amazon + Helium10 by hand, then close it
npm start              # open http://localhost:5173, drop your CSV, hit "Investigate"
```

CLI alternative (no UI):

```bash
npm run report -- /path/to/dashboard.csv          # triage + investigate + HTML report
npm run report -- /path/to/dashboard.csv --headed # watch the browser work
npm run report -- /path/to/dashboard.csv --no-investigate   # triage only
```

---

## How login works (and why it's safe)

`npm run login` opens a **real, visible browser**. You sign in to Seller Central,
Helium10, and the Ads console yourself — including 2FA and any CAPTCHA. The session
(cookies) is saved to `data/session/` and reused on every later run. **The app never
types or stores your password.** If you sell in more than one region, open those
Seller Central / Ads domains in the same window and log in there too.

`data/session/` is git-ignored. Never commit it — it's the keys to your accounts.

---

## You must fill in `config/skuMap.json`

The dashboard labels rows by **SKU group** ("Skates", "5th Gen Glass", "SP-004").
To look anything up, the tool needs the **ASIN(s)** behind each group, per region.
Copy `skuMap.example.json` to `skuMap.json` and fill it from your catalog. Flags with
no mapping are still triaged and diagnosed — they just skip the browser lookup and say so.

---

## Tuning selectors (the one part you'll adjust)

The scrapers navigate to the right reports, but Amazon/Helium10 render account-specific
DOM that can't be known in advance, and they change it over time. **All selectors live in
one file: `config/selectors.js`.** When a lookup returns "no rows parsed", fix it there.

Fastest way to get a correct selector:

```bash
npm run codegen -- https://sellercentral.amazon.com
```

Playwright opens a browser + inspector. Click the element you care about (a rank cell,
a spend column) and it prints a robust selector. Paste it into the matching field in
`config/selectors.js`. This usually takes ~20 minutes total, once.

---

## What it does NOT do (on purpose)

- **No password automation, no CAPTCHA solving, no bot-detection bypass.** You log in
  yourself. This keeps your accounts safe and within the spirit of the platforms' rules.
- It can tell you a move *was* conversion-led or ad-led and pull the supporting numbers,
  but judgment calls ("is this new 1-star review the cause?") are still yours — the report
  puts the evidence in front of you so that call takes seconds.
- Scraping your own account data may bump against Seller Central / Helium10 Terms of
  Service. You're responsible for how you use it. Keep it human-paced (it already is) and
  for your own accounts only.

---

## Project layout

```
config/
  selectors.js        ← all URLs + DOM selectors (tune here)
  skuMap.example.json ← copy to skuMap.json, fill ASINs
src/
  parseCsv.js         ← CSV parser
  triage.js           ← flag + driver engine (unit-tested)
  browser.js          ← persistent-session launcher
  investigators/      ← one module per data source
  orchestrator.js     ← routes each flag's driver to the right investigator
  report.js           ← HTML report renderer
  server.js + web/    ← local web UI with live progress
  db.js               ← SQLite run history
bin/
  login.js            ← one-time manual login
  run.js              ← CLI runner
test/engine.test.js   ← npm test (no browser/network needed)
```

## Thresholds

Defaults: revenue ±15%, CVR ±15%, min $2,000 weekly revenue, min 300 sessions,
Global rollup + $0 SKUs hidden. All adjustable in the UI sliders or as `triage()` options.
The ±15% matches your client's rule; the floors are what cut a noisy ~37 flags down to
the ~12 that actually move money.
```
