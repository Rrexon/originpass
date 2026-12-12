// OriginPass server: serves the static front end and proxies to the Compellio Registry API and the chain RPC
// (same origin for the browser, so no CORS problems; also lets a phone on the LAN reach everything through one port).
require('dotenv').config();
const path = require('path');
const express = require('express');
const QRCode = require('qrcode');
const { OriginPassService } = require('../lib/service');
const store = require('../lib/store');
const chain = require('../lib/chain');
const { STATUSES, EVENT_TYPES } = require('../lib/passport');

const PORT = Number(process.env.PORT || 3000);
const REGISTRY_URL = process.env.REGISTRY_URL || 'http://localhost:8080/api/v1/TAR';
const CHAIN_RPC_URL = process.env.CHAIN_RPC_URL || 'http://localhost:8545';
const EXPLORER_URL = (process.env.EXPLORER_URL || 'http://localhost:5100').replace(/\/+$/, '');
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');

const svc = new OriginPassService({ registryUrl: REGISTRY_URL });
const app = express();
app.use(express.json({ limit: '1mb' }));

const PUB = path.join(__dirname, '..', 'public');
app.get('/', (req, res) => res.sendFile(path.join(PUB, 'manufacturer.html')));
app.get('/verify', (req, res) => res.sendFile(path.join(PUB, 'verify.html')));
// Same JCS implementation the server uses (npm "canonicalize", ESM build) is served to the browser.
app.get('/vendor/canonicalize.js', (req, res) =>
  res.type('application/javascript').sendFile(path.join(__dirname, '..', 'node_modules', 'canonicalize', 'lib', 'canonicalize.js'))
);
app.use(express.static(PUB, { extensions: ['html'] }));

const wrap = (fn) => (req, res) =>
  Promise.resolve(fn(req, res)).catch((e) => {
    const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 500;
    console.error(`[${req.method} ${req.path}]`, e.message);
    res.status(status).json({ error: e.message });
  });

const verifyUrl = (id) => `${PUBLIC_BASE_URL}/verify?id=${encodeURIComponent(id)}`;

app.get('/api/config', (req, res) =>
  res.json({ publicBaseUrl: PUBLIC_BASE_URL, explorerUrl: EXPLORER_URL, registryUrl: REGISTRY_URL, chainRpcUrl: CHAIN_RPC_URL, statuses: STATUSES, eventTypes: EVENT_TYPES, profile: store.getProfile() })
);

app.get('/api/health', wrap(async (req, res) => {
  const out = { registry: false, chain: false, chainId: null, queue: svc.registry.pending };
  try { out.chainId = await chain.chainId(CHAIN_RPC_URL); out.chain = true; } catch (e) { out.chainError = e.message; }
  try {
    const r = await fetch(REGISTRY_URL.replace(/\/api\/v1\/TAR$/, '') + '/swagger/v1/swagger.json');
    out.registry = r.ok;
  } catch (e) { out.registryError = e.message; }
  res.json(out);
}));

// Example input for the "Fill example" button (fictional demo data, same source as the seed script).
app.get('/api/demo-input', (req, res) => res.json(require('../lib/demo-data').demoInput()));

// ---- Passports (manufacturer) ----
app.get('/api/passports', (req, res) => res.json(store.listPassports().map((p) => ({ ...p, verifyUrl: verifyUrl(p.id) }))));

app.post('/api/passports', wrap(async (req, res) => {
  const tar = await svc.createPassport(req.body || {});
  res.status(201).json({ tar, verifyUrl: verifyUrl(tar.id) });
}));

app.get('/api/passports/:id', wrap(async (req, res) => res.json(await svc.registry.getLatest(req.params.id))));

app.get('/api/passports/:id/versions', wrap(async (req, res) => res.json(await svc.registry.getAllVersions(req.params.id))));

app.get('/api/passports/:id/versions/:n', wrap(async (req, res) => {
  const n = parseInt(req.params.n, 10);
  if (!(n >= 1)) return res.status(400).json({ error: 'version must be >= 1' });
  res.json(await svc.registry.getVersion(req.params.id, n));
}));

app.post('/api/passports/:id/events', wrap(async (req, res) => {
  const tar = await svc.addEvent(req.params.id, req.body || {});
  res.status(201).json({ tar, verifyUrl: verifyUrl(tar.id) });
}));

// ---- QR code (SVG) for the public verify URL of a passport ----
app.get('/api/qr/:id', wrap(async (req, res) => {
  const svg = await QRCode.toString(verifyUrl(req.params.id), { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0f2a3d', light: '#ffffff' } });
  res.type('image/svg+xml').send(svg);
}));

// ---- Read-only JSON-RPC proxy to the chain ----
// The browser builds the eth_call itself (getChecksum(uint256) on the TAR contract) and decodes the result itself;
// this only forwards it so phones on the LAN can reach the local chain. Only read methods are allowed.
const RPC_METHODS = new Set(['eth_call', 'eth_chainId', 'eth_blockNumber', 'eth_getCode', 'net_version']);
app.post('/api/chain', wrap(async (req, res) => {
  const body = req.body || {};
  if (Array.isArray(body) || !RPC_METHODS.has(body.method)) {
    return res.status(400).json({ jsonrpc: '2.0', id: body.id ?? null, error: { code: -32601, message: 'Only read-only methods are proxied' } });
  }
  const r = await fetch(CHAIN_RPC_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  res.status(r.status).type('application/json').send(await r.text());
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

app.listen(PORT, () => {
  console.log(`OriginPass running:   http://localhost:${PORT}`);
  console.log(`  Manufacturer view:  http://localhost:${PORT}/`);
  console.log(`  Public verify page: ${PUBLIC_BASE_URL}/verify?id=<TAR id>`);
  console.log(`  Registry API:       ${REGISTRY_URL}`);
  console.log(`  Chain RPC:          ${CHAIN_RPC_URL}`);
  svc.ensureProfile()
    .then((p) => console.log(`  Passport profile:   ${p.id}`))
    .catch((e) => console.warn(`  [warn] could not register ProductPassport profile yet: ${e.message}`));
});
