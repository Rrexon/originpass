// npm run seed: registers 3 realistic (fictional) demo passports on the running Registry,
// one of them with several lifecycle versions. Registrations run strictly one at a time.
//
// If the OriginPass server is already running, the seed goes through its HTTP API (so it shares the
// server's registration queue); otherwise it talks to the Registry directly through the same service code.
// Flags: --fresh  forget previously listed passports before seeding (records stay in the Registry).
require('dotenv').config();
const { OriginPassService } = require('../lib/service');
const store = require('../lib/store');
const { demoPassports } = require('../lib/demo-data');

const PORT = Number(process.env.PORT || 3000);
const REGISTRY_URL = process.env.REGISTRY_URL || 'http://localhost:8080/api/v1/TAR';
const SERVER = `http://localhost:${PORT}`;

async function serverBackend() {
  try {
    const r = await fetch(`${SERVER}/api/health`, { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return null;
  } catch {
    return null;
  }
  const call = async (path, body) => {
    // The server's write endpoints need the console login; scripts send it as HTTP Basic auth.
    const basic = Buffer.from(`${process.env.CONSOLE_USER || 'manufacturer'}:${process.env.CONSOLE_PASSWORD || ''}`).toString('base64');
    const r = await fetch(SERVER + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basic}` }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
    return j.tar;
  };
  return {
    name: `OriginPass server at ${SERVER}`,
    create: (input) => call('/api/passports', input),
    event: (id, ev) => call(`/api/passports/${encodeURIComponent(id)}/events`, ev),
  };
}

function directBackend() {
  const svc = new OriginPassService({ registryUrl: REGISTRY_URL });
  return { name: `Registry API at ${REGISTRY_URL}`, svc, create: (i) => svc.createPassport(i), event: (id, e) => svc.addEvent(id, e) };
}

async function pruneStale(svc) {
  // Drop list entries whose TAR no longer exists (e.g. after "docker compose down -v").
  const items = store.listPassports();
  const keep = [];
  for (const p of items) {
    try { await svc.registry.getLatest(p.id); keep.push(p); } catch (e) { if (e.status !== 404) keep.push(p); }
  }
  if (keep.length !== items.length) {
    store.savePassports(keep);
    console.log(`Removed ${items.length - keep.length} stale passport(s) from data/passports.json`);
  }
}

(async () => {
  const direct = directBackend();
  if (process.argv.includes('--fresh')) store.savePassports([]);
  // Fail early with a clear message if the Registry is not reachable.
  try {
    await fetch(REGISTRY_URL.replace(/\/api\/v1\/TAR$/, '') + '/swagger/v1/swagger.json');
  } catch {
    console.error(`Registry API not reachable at ${REGISTRY_URL}. Start it with: docker compose up -d`);
    process.exit(1);
  }
  await pruneStale(direct.svc);
  const backend = (await serverBackend()) || direct;
  console.log(`Seeding through ${backend.name}\n`);

  for (const { input, events } of demoPassports()) {
    process.stdout.write(`• ${input.product.name}: registering v1… `);
    const tar = await backend.create(input);
    console.log(`ok\n    ${tar.id}`);
    for (const ev of events) {
      process.stdout.write(`    + ${ev.type}${ev.status ? ' (' + ev.status + ')' : ''}… `);
      const t = await backend.event(tar.id, ev);
      console.log(`v${t.version}`);
    }
    console.log(`    verify: ${(process.env.PUBLIC_BASE_URL || SERVER).replace(/\/+$/, '')}/verify?id=${encodeURIComponent(tar.id)}\n`);
  }
  console.log(process.env.OP_FROM_DEMO ? 'Done.' : 'Done. Start the app with: npm start  (or refresh it if it is already running)');
})().catch((e) => {
  console.error('\nSeed failed:', e.message);
  if (/Contract deployment failed/i.test(e.message)) console.error('The Registry cannot reach the chain or its wallet has no funds. Check: docker compose ps / docker compose logs registry-api');
  process.exit(1);
});
