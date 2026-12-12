// OPTIONAL Etherlink Shadownet run (off by default; the local chain stays the default everywhere else).
//   npm run shadownet -- key   create a NEW wallet for the Shadownet Registry in .env (prints only the address)
//   npm run shadownet          start OriginPass on port 3001 against the Shadownet Registry (port 8081)
const fs = require('fs');
const path = require('path');
const ENV = path.join(__dirname, '..', '.env');
require('dotenv').config({ path: ENV, quiet: true });

const SHADOWNET = {
  rpc: 'https://node.shadownet.etherlink.com',
  chainId: 127823,
  explorer: 'https://shadownet.explorer.etherlink.com',
  faucet: 'https://shadownet.faucet.etherlink.com',
};

if (process.argv[2] === 'key') {
  const { Wallet } = require('ethers');
  let env = fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8') : '';
  const cur = /^SHADOWNET_PRIVATE_KEY=(0x[0-9a-fA-F]{64})\s*$/m.exec(env);
  if (cur) {
    console.log(`.env already has SHADOWNET_PRIVATE_KEY. Its address: ${new Wallet(cur[1]).address}`);
  } else {
    const w = Wallet.createRandom();
    env = /^SHADOWNET_PRIVATE_KEY=.*$/m.test(env)
      ? env.replace(/^SHADOWNET_PRIVATE_KEY=.*$/m, `SHADOWNET_PRIVATE_KEY=${w.privateKey}`)
      : env.replace(/\n*$/, '\n') + `\n# Etherlink Shadownet testnet wallet (test funds only, never commit)\nSHADOWNET_PRIVATE_KEY=${w.privateKey}\n`;
    fs.writeFileSync(ENV, env);
    console.log(`New Shadownet wallet saved in .env (SHADOWNET_PRIVATE_KEY). Its address: ${w.address}`);
  }
  console.log(`Fund it with test XTZ at ${SHADOWNET.faucet}, then:\n  docker compose -f docker-compose.yml -f docker-compose.shadownet.yml up -d registry-api\n  npm run shadownet`);
  process.exit(0);
}

Object.assign(process.env, {
  PORT: process.env.SHADOWNET_PORT || '3001',
  REGISTRY_URL: 'http://localhost:8081/api/v1/TAR',
  CHAIN_RPC_URL: SHADOWNET.rpc,
  EXPLORER_URL: SHADOWNET.explorer,
  PUBLIC_BASE_URL: process.env.SHADOWNET_PUBLIC_BASE_URL || `http://localhost:${process.env.SHADOWNET_PORT || 3001}`,
  OP_DATA_DIR: path.join(__dirname, '..', 'data', 'shadownet'), // separate passport list for this chain
});
console.log(`Etherlink Shadownet mode (chain ${SHADOWNET.chainId}): Registry ${process.env.REGISTRY_URL}, RPC ${SHADOWNET.rpc}`);
require('../server/index.js');
