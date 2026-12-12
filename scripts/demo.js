// npm run demo: one command from a fresh clone (after npm install) to a running demo.
//   1. npm run setup         (creates .env with the local test key, if needed)
//   2. docker compose up -d  (Registry API, local chain, explorer)
//   3. waits for the Registry and the chain
//   4. npm run seed          (only if no demo passport is readable in the Registry; --reseed forces it)
//   5. starts the OriginPass server (or reuses one that is already running)
// Flags: --reseed  register fresh demo passports even if valid ones exist.
const path = require('path');
const { execSync, spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const run = (cmd, args) => {
  const r = spawnSync(cmd === 'node' ? process.execPath : cmd, args, { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) { console.error(`\n✗ "${cmd} ${args.join(' ')}" failed.`); process.exit(r.status || 1); }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const step = (n, t) => console.log(`\n[${n}/5] ${t}`);

async function waitFor(name, fn, seconds = 120) {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    try { if (await fn()) { console.log(`      ${name}: ready`); return; } } catch { /* not yet */ }
    await sleep(1500);
  }
  console.error(`✗ ${name} did not become ready in ${seconds}s. Check: docker compose ps  /  docker compose logs registry-api`);
  process.exit(1);
}

(async () => {
  try { execSync('docker info', { stdio: 'ignore' }); } catch {
    console.error('✗ Docker is not running. Start Docker Desktop, wait until it says "Engine running", then run npm run demo again.');
    process.exit(1);
  }

  step(1, 'Configuration (.env)');
  run('node', ['scripts/setup.js']);
  require('dotenv').config({ path: path.join(root, '.env') });
  const PORT = Number(process.env.PORT || 3000);
  const REGISTRY_URL = process.env.REGISTRY_URL || 'http://localhost:8080/api/v1/TAR';
  const CHAIN_RPC_URL = process.env.CHAIN_RPC_URL || 'http://localhost:8545';

  step(2, 'Starting the Registry stack (docker compose up -d)');
  run('docker', ['compose', 'up', '-d']);

  step(3, 'Waiting for the Registry API and the chain');
  await waitFor('Chain', async () => (await fetch(CHAIN_RPC_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' })).ok);
  await waitFor('Registry API', async () => (await fetch(REGISTRY_URL.replace(/\/api\/v1\/TAR$/, '') + '/swagger/v1/swagger.json')).ok);

  step(4, 'Demo passports');
  process.env.OP_FROM_DEMO = '1';
  const store = require('../lib/store');
  let readable = 0;
  for (const p of store.listPassports()) {
    try { if ((await fetch(`${REGISTRY_URL}/${encodeURIComponent(p.id)}`)).ok) readable++; } catch { /* skip */ }
  }
  if (readable === 0 || process.argv.includes('--reseed')) {
    console.log(readable ? '      --reseed given: registering fresh demo passports' : '      No demo passports in the Registry yet: seeding (about 30 s)');
    run('node', ['scripts/seed.js', '--fresh']);
  } else {
    console.log(`      ${readable} passport(s) already registered and readable: skipping the seed (use --reseed to redo it)`);
  }

  step(5, 'OriginPass server');
  let running = false;
  try { running = (await fetch(`http://localhost:${PORT}/api/health`)).ok; } catch { /* not running */ }
  const banner = () => {
    console.log('\n──────────────────────────────────────────────');
    console.log(` Manufacturer console   http://localhost:${PORT}/`);
    console.log(` Demo passport (public) http://localhost:${PORT}/demo`);
    console.log(` Registry Swagger       ${REGISTRY_URL.replace(/\/api\/v1\/TAR$/, '')}/swagger`);
    console.log(` Block explorer         ${process.env.EXPLORER_URL || 'http://localhost:5100'}`);
    console.log('──────────────────────────────────────────────');
  };
  if (running) {
    console.log(`      Already running on port ${PORT}.`);
    banner();
    return;
  }
  banner();
  console.log(' Press Ctrl+C to stop the server (Docker keeps running; stop it with: docker compose down)\n');
  require('../server/index.js');
})();
