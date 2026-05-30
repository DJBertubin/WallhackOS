'use strict';
const path = require('path');
const { chromium } = require('playwright');
const cfg = require('../config/selectors');

const USER_DATA_DIR = path.resolve(__dirname, '..', 'data', 'session');

/**
 * Launch a PERSISTENT browser context. Your login session (cookies, etc.) is
 * stored on disk in data/session and reused on every run. You log in ONCE,
 * by hand, solving any 2FA / CAPTCHA yourself (run `npm run login`).
 * We never script your password. That is deliberate and correct.
 */
async function launch({ headless = true } = {}) {
  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    headless,
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    timeout: cfg.pacing.navTimeoutMs,
    args: ['--disable-blink-features=AutomationControlled'],
  });
  context.setDefaultTimeout(cfg.pacing.navTimeoutMs);
  return context;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function humanPause() {
  const { minDelayMs, maxDelayMs } = cfg.pacing;
  await sleep(minDelayMs + Math.random() * (maxDelayMs - minDelayMs));
}

/** True if we appear to be sitting on a login / sign-in wall. */
async function needsLogin(page) {
  const url = page.url();
  if (/\/(ap\/signin|signin|login)/i.test(url)) return true;
  const pwd = await page.$('input[type="password"]');
  return !!pwd;
}

/** Safe text extraction: returns trimmed text or null, never throws. */
async function textOf(scope, selector) {
  try {
    const el = await scope.$(selector);
    if (!el) return null;
    const t = (await el.innerText()).trim();
    return t || null;
  } catch { return null; }
}

module.exports = { launch, humanPause, needsLogin, textOf, sleep, USER_DATA_DIR };
