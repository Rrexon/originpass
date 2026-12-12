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
  const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 }, deviceScaleFactor: width < 600 ? 2 : 1 });
  const shot = async (n, full = true) => { await page.screenshot({ path: name(n), fullPage: full }); console.log('  ' + name(n)); };
  const settle = async (sel) => { if (sel) await page.waitForSelector(sel, { timeout: 20000 }); await page.waitForTimeout(400); };

  // Manufacturer dashboard + passport detail
  await page.goto(`${BASE}/?id=${encodeURIComponent(walnut)}`);
  await settle('#d-versions tr td a');
  await shot('01-manufacturer-dashboard', false);
  await shot('02-manufacturer-passport-full');
  // Create form
  await page.click('#btn-new');
  await page.click('#btn-fill');
  await settle();
  await shot('03-create-form');
  // Verify: buyer (top), regulator (chair), recycler
  await page.goto(vurl(walnut));
  await settle('.trust.ok, .trust.bad');
  await shot('04-verify-buyer', false);
  await shot('05-verify-full');
  await page.goto(vurl(chair));
  await settle('.trust.ok, .trust.bad');
  await page.click('[data-tab=regulator]');
  await settle();
  await shot('06-verify-regulator');
  await page.click('[data-tab=recycler]');
  await settle();
  await shot('07-verify-recycler');
  // Tamper: red state
  await page.goto(vurl(walnut));
  await settle('.trust.ok, .trust.bad');
  await page.waitForSelector('#t-result .trust.ok', { timeout: 20000 });
  await page.$eval('#t-json', (ta) => { ta.value = ta.value.replace('"kgCO2e": 38.5', '"kgCO2e": 28.5'); ta.dispatchEvent(new Event('input')); });
  await page.waitForSelector('#t-result .trust.bad', { timeout: 5000 });
  await page.$eval('#tamper', (el) => el.scrollIntoView());
  await shot('08-tamper-red', false);
  // Lookup + error states
  await page.goto(`${BASE}/verify`);
  await settle('#lookup:not(.hidden)');
  await shot('09-verify-lookup');
  await page.goto(vurl('urn:tar:eip155.31337:0x1111111111111111111111111111111111111111'));
  await settle('#load-error:not(.hidden)');
  await shot('10-verify-not-found');
  if (fs.existsSync(path.join(__dirname, '..', 'public', 'print.html'))) {
    await page.goto(`${BASE}/print?id=${encodeURIComponent(walnut)}`);
    await settle('.trust.ok, .trust.bad');
    await shot('11-printable-passport');
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
