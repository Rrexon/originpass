// Takes screenshots of every OriginPass page with Playwright (dev tool, needs the app running + seeded data).
// Usage: node scripts/screenshots.js <outDir> [--width=1440] [--prefix=desktop]
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE = `http://localhost:${process.env.PORT || 3000}`;
const args = process.argv.slice(2);
const outDir = path.resolve(args.find((a) => !a.startsWith('--')) || 'docs/screenshots');
const width = Number((args.find((a) => a.startsWith('--width=')) || '--width=1440').split('=')[1]);
const prefix = (args.find((a) => a.startsWith('--prefix=')) || '--prefix=').split('=')[1];
const name = (n) => path.join(outDir, `${prefix ? prefix + '-' : ''}${n}.png`);

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const list = await (await fetch(`${BASE}/api/passports`)).json();
  const byName = (s) => (list.find((p) => p.name.includes(s)) || {}).id;
  const walnut = byName('Walnut');
  const chair = byName('Chair');
  if (!walnut || !chair) throw new Error('Seeded demo passports not found: run npm run seed first');
  const vurl = (id) => `${BASE}/verify?id=${encodeURIComponent(id)}`;

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, deviceScaleFactor: width < 600 ? 2 : 1 });
  // Console pages need the manufacturer login (credentials from .env)
  const login = await context.request.post(`${BASE}/api/login`, { data: { user: process.env.CONSOLE_USER || 'manufacturer', password: process.env.CONSOLE_PASSWORD || '' } });
  if (!login.ok()) throw new Error('Console login failed: check CONSOLE_USER / CONSOLE_PASSWORD in .env');
  const page = await context.newPage();
  const shot = async (n, full = true) => { await page.screenshot({ path: name(n), fullPage: full }); console.log('  ' + name(n)); };
  const settle = async (sel) => { if (sel) await page.waitForSelector(sel, { timeout: 20000 }); await page.waitForTimeout(400); };

  const VERDICT = '.verdict.ok, .verdict.bad, .verdict.warn';
  // Manufacturer dashboard + passport detail (KPIs need the server-side on-chain check to finish)
  await page.goto(`${BASE}/?id=${encodeURIComponent(walnut)}`);
  await settle('#d-timeline li .node');
  await page.waitForFunction(() => /\d/.test(document.querySelector('#k-verified').textContent), null, { timeout: 30000 });
  await settle();
  await shot('01-manufacturer-dashboard', false);
  await shot('02-manufacturer-passport-full');
  // Version history card
  await page.$eval('#d-timeline', (el) => el.closest('.card').scrollIntoView());
  await settle();
  await shot('02b-version-history', false);
  // Create form
  await page.click('#btn-new');
  await page.click('#btn-fill');
  await settle('#materials .material');
  await page.addStyleTag({ content: '.sticky-actions { position: static !important; }' }); // full-page capture only
  await shot('03-create-form');
  // Verify: buyer (top), regulator (chair), recycler
  await page.goto(vurl(walnut));
  await settle(VERDICT);
  await shot('04-verify-buyer', false);
  await shot('05-verify-full');
  await page.goto(vurl(chair));
  await settle(VERDICT);
  await page.click('[data-tab=regulator]');
  await settle();
  await page.$eval('#roles', (el) => el.scrollIntoView());
  await shot('06-verify-regulator', false);
  await page.click('[data-tab=recycler]');
  await settle();
  await shot('07-verify-recycler', false);
  // Tamper: green, then red
  await page.goto(vurl(walnut));
  await settle(VERDICT);
  await page.waitForSelector('#t-result .result-box.ok', { timeout: 20000 });
  await page.$eval('#tamper', (el) => el.scrollIntoView());
  await settle();
  await shot('08a-tamper-green', false);
  await page.$eval('#t-json', (ta) => { ta.value = ta.value.replace('"kgCO2e": 38.5', '"kgCO2e": 28.5'); ta.dispatchEvent(new Event('input')); });
  await page.waitForSelector('#t-result .result-box.bad', { timeout: 5000 });
  await page.$eval('#tamper', (el) => el.scrollIntoView());
  await settle();
  await shot('08-tamper-red', false);
  // Lookup + error states
  await page.goto(`${BASE}/verify`);
  await settle('#lookup:not(.hidden)');
  await shot('09-verify-lookup');
  await page.goto(vurl('urn:tar:eip155.31337:0x1111111111111111111111111111111111111111'));
  await settle('#load-error .notice');
  await shot('10-verify-not-found');
  if (fs.existsSync(path.join(__dirname, '..', 'public', 'print.html'))) {
    await page.goto(`${BASE}/print?id=${encodeURIComponent(walnut)}`);
    await settle('.status-strip.ok, .status-strip.bad');
    await shot('11-printable-passport');
  }
  // Registry search on the public lookup page
  await page.goto(`${BASE}/verify`);
  await settle('#lookup:not(.hidden)');
  await page.fill('#search-q', 'FL-2023-0901');
  await page.click('#search-btn');
  await settle('#search-results .plist a');
  await shot('12-registry-search', false);
  // Albanian interface (public page of the chair, regulator tab)
  await page.goto(vurl(chair) + '&lang=sq');
  await settle(VERDICT);
  await page.click('[data-tab=regulator]');
  await settle();
  await shot('13-verify-albanian', false);
  await page.evaluate(() => localStorage.setItem('op-lang', 'en'));
  // Console sign-in page (fresh context, not signed in)
  const anon = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 } });
  await anon.goto(`${BASE}/login`);
  await anon.waitForSelector('#login-form');
  await anon.waitForTimeout(400);
  await anon.screenshot({ path: name('14-console-login') });
  console.log('  ' + name('14-console-login'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
