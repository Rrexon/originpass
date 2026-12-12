// The two-minute demo as a timed browser test against the running app (npm run demo or npm start).
//   node scripts/demo-flow.js            (needs Playwright's Chromium: npx playwright install chromium)
// Signs in with CONSOLE_USER / CONSOLE_PASSWORD from .env. Creates one new passport (fictional example data).
// Prints PASS/FAIL and the time of every step; exits with code 1 if any step fails.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), quiet: true });
const { chromium } = require('playwright');

const BASE = (process.env.DEMO_BASE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, '');
const results = [];
let page;

async function step(name, fn) {
  const t0 = Date.now();
  try {
    const note = await fn();
    results.push({ name, ok: true, ms: Date.now() - t0, note });
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - t0, note: e.message.split('\n')[0] });
  }
  const r = results[results.length - 1];
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${(r.ms / 1000).toFixed(1).padStart(5)} s  ${name}${r.note ? `  (${r.note})` : ''}`);
  return r.ok;
}
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const T0 = Date.now();
  let verifyUrl;

  const ok = await step('Sign in to the console', async () => {
    await page.goto(BASE + '/');
    await page.waitForURL(/\/login/);
    await page.fill('input[name=user]', process.env.CONSOLE_USER || 'manufacturer');
    await page.fill('input[name=password]', process.env.CONSOLE_PASSWORD || '');
    await page.click('#login-btn');
    await page.waitForURL((u) => new URL(u).pathname === '/');
    await page.waitForSelector('#who .role');
    return (await page.textContent('#who .role')).trim();
  });
  if (!ok) return finish(browser, T0, errors);

  await step('Create a passport with "Fill example"', async () => {
    await page.click('#btn-new');
    await page.click('#btn-fill');
    await page.waitForSelector('#materials .material');
    await page.click('#btn-submit');
    await page.waitForSelector('#pg-view', { timeout: 60000 });
    await page.click('#pg-view');
    await page.waitForSelector('#d-timeline li .node');
    const id = await page.$eval('#d-open-verify', (a) => new URL(a.href).searchParams.get('id'));
    must(/^urn:tar:eip155\.\d+:0x[0-9a-f]{40}$/i.test(id), 'no TAR id');
    verifyUrl = `${BASE}/verify?id=${encodeURIComponent(id)}`;
    return id;
  });

  await step('Add a "shipped" event (new version)', async () => {
    await page.click('#ev-seg [data-type=shipped]');
    await page.fill('input[name=destination]', 'Demo buyer, Vienna, AT');
    await page.click('#btn-event');
    await page.waitForFunction(() => /\bv2\b/.test(document.querySelector('#d-timeline').textContent), null, { timeout: 30000 });
    return 'version 2 in the history';
  });

  await step('Public page: green banner and "signature valid"', async () => {
    must(verifyUrl, 'no passport from the create step');
    await page.goto(verifyUrl);
    await page.waitForSelector('.verdict.ok, .verdict.bad, .verdict.warn', { timeout: 30000 });
    must(await page.$('.verdict.ok'), 'banner is not green: ' + (await page.textContent('#verdict')).trim().slice(0, 80));
    await page.waitForSelector('.issuer-line', { timeout: 15000 });
    const issuer = (await page.textContent('.issuer-line b')).replace(/\s+/g, ' ').trim();
    must(/signature valid/.test(issuer), issuer);
    return `${(await page.textContent('.verdict .count')).trim()}; ${issuer}`;
  });

  await step('Regulator tab', async () => {
    await page.click('[data-tab=regulator]');
    await page.waitForFunction(() => document.querySelectorAll('#panel-regulator .check, [data-panel=regulator] .check').length >= 11 || /compliance checks/.test(document.body.innerText));
    const tab = (await page.textContent('[data-tab=regulator]')).replace(/\s+/g, ' ').trim();
    return tab;
  });

  await step('Recycler tab', async () => {
    await page.click('[data-tab=recycler]');
    await page.waitForFunction(() => /Material breakdown/.test(document.body.innerText));
    return 'material breakdown shown';
  });

  await step('Simulate tampering: red, changed field shown', async () => {
    await page.$eval('#tamper', (el) => el.scrollIntoView());
    await page.waitForSelector('#t-result .result-box.ok', { timeout: 15000 });
    await page.click('#t-simulate');
    await page.waitForSelector('#t-result .result-box.bad', { timeout: 10000 });
    const diff = (await page.textContent('#t-result .diff')).replace(/\s+/g, ' ').trim();
    must(/carbonFootprint\.kgCO2e/.test(diff), 'changed field not listed: ' + diff);
    return diff;
  });

  await step('Change formatting only: green', async () => {
    await page.click('#t-reset');
    await page.waitForSelector('#t-result .result-box.ok', { timeout: 10000 });
    await page.click('#t-format');
    await page.waitForTimeout(400);
    await page.waitForSelector('#t-result .result-box.ok', { timeout: 10000 });
    return (await page.textContent('#t-result .result-title')).trim();
  });

  await step('Reset', async () => {
    await page.click('#t-reset');
    await page.waitForSelector('#t-result .result-box.ok', { timeout: 10000 });
    return (await page.textContent('#t-result .result-title')).trim();
  });

  await finish(browser, T0, errors);
})().catch((e) => { console.error(e); process.exit(1); });

async function finish(browser, T0, errors) {
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} steps passed · total ${((Date.now() - T0) / 1000).toFixed(1)} s · page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  process.exitCode = failed || errors.length ? 1 : 0;
}
