// npm run setup: creates .env from .env.example and fills REGISTRY_PRIVATE_KEY with test account #0 of the
// LOCAL Anvil chain, read from the Anvil container's own startup log. This keeps every private key out of the repo.
// The key only has funds on the local test chain started by docker compose. Never use it on a live network.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
const envPath = path.join(root, '.env');
const examplePath = path.join(root, '.env.example');

if (!fs.existsSync(envPath)) {
  fs.copyFileSync(examplePath, envPath);
  console.log('Created .env from .env.example');
}
let env = fs.readFileSync(envPath, 'utf8');

// Console login: a random password, generated once, kept only in the git-ignored .env.
const setVar = (name, value) => {
  env = new RegExp(`^${name}=.*$`, 'm').test(env) ? env.replace(new RegExp(`^${name}=.*$`, 'm'), `${name}=${value}`) : env.replace(/\n*$/, `\n${name}=${value}\n`);
  fs.writeFileSync(envPath, env);
};
const getVar = (name) => ((new RegExp(`^${name}=(.*)$`, 'm').exec(env) || [])[1] || '').trim();
if (!getVar('CONSOLE_USER')) setVar('CONSOLE_USER', 'manufacturer');
if (getVar('CONSOLE_PASSWORD').length < 8) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const pick = (n) => Array.from(require('crypto').randomBytes(n), (b) => alphabet[b % alphabet.length]).join('');
  setVar('CONSOLE_PASSWORD', `${pick(4)}-${pick(4)}-${pick(4)}`);
  console.log('Generated a console login password: see CONSOLE_USER / CONSOLE_PASSWORD in .env');
}

// Manufacturer signing key (issuer of the passports). Separate from the Registry's wallet; never committed.
if (!/^0x[0-9a-fA-F]{64}$/.test(getVar('ISSUER_PRIVATE_KEY'))) {
  const { Wallet } = require('ethers');
  const w = Wallet.createRandom();
  setVar('ISSUER_PRIVATE_KEY', w.privateKey);
  console.log(`Generated a manufacturer signing key in .env (ISSUER_PRIVATE_KEY). Its public address: ${w.address}`);
}

const current = /^REGISTRY_PRIVATE_KEY=(.*)$/m.exec(env);
if (current && /^0x[0-9a-fA-F]{64}$/.test(current[1].trim())) {
  console.log('.env already has REGISTRY_PRIVATE_KEY. Nothing to do. Next: docker compose up -d');
  process.exit(0);
}

const sh = (cmd, extraEnv = {}) => execSync(cmd, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...extraEnv } });

console.log('Starting the local Anvil chain (docker compose up -d ethereum)…');
// The placeholder only satisfies compose's variable check for the registry service, which is NOT started here.
sh('docker compose up -d ethereum', { REGISTRY_PRIVATE_KEY: 'placeholder-not-used' });

const deadline = Date.now() + 60000;
let key = null;
while (!key && Date.now() < deadline) {
  const logs = sh('docker compose logs --no-color ethereum', { REGISTRY_PRIVATE_KEY: 'placeholder-not-used' });
  const i = logs.indexOf('Private Keys');
  if (i >= 0) {
    const m = /\(0\)\s+(0x[0-9a-fA-F]{64})/.exec(logs.slice(i));
    if (m) key = m[1];
  }
  if (!key) execSync(process.platform === 'win32' ? 'ping -n 2 127.0.0.1 >NUL' : 'sleep 1');
}
if (!key) {
  console.error('Could not read the test key from the Anvil log. Check: docker compose logs ethereum');
  process.exit(1);
}

env = current ? env.replace(/^REGISTRY_PRIVATE_KEY=.*$/m, `REGISTRY_PRIVATE_KEY=${key}`) : `REGISTRY_PRIVATE_KEY=${key}\n` + env;
fs.writeFileSync(envPath, env);
console.log('Wrote Anvil test account #0 key to .env (git-ignored; local test chain only).');
console.log('Next: docker compose up -d');
