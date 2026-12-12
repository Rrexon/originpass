// End-to-end sanity check against the REAL running Registry + chain (no mocks):
// POST -> GET -> PUT -> GET version history -> recompute SHA-256(JCS) -> compare with on-chain getChecksum.
// Run: npm run check
require('dotenv').config();
const { Registry } = require('../lib/registry');
const chain = require('../lib/chain');
const { jcsHash } = require('../lib/jcs');

const REGISTRY_URL = process.env.REGISTRY_URL || 'http://localhost:8080/api/v1/TAR';
const RPC = process.env.CHAIN_RPC_URL || 'http://localhost:8545';

(async () => {
  const reg = new Registry(REGISTRY_URL);
  console.log('chainId (RPC):', await chain.chainId(RPC));

  const v1 = { name: 'check-record', n: 1, nested: { b: 2, a: 'é' }, at: new Date().toISOString() };
  const created = await reg.create(v1);
  console.log('POST response keys:', Object.keys(created));
  console.log('id:', created.id, 'version:', created.version, 'checksum:', created.checksum);

  const v2 = { ...v1, n: 2 };
  const updated = await reg.update(created.id, v2);
  console.log('PUT response:', { id: updated.id, version: updated.version, checksum: updated.checksum });

  const versions = await reg.getAllVersions(created.id);
  const { address } = chain.parseTarId(created.id);
  const total = await chain.totalVersions(RPC, address);
  console.log('Registry versions:', versions.length, ' on-chain totalVersions():', total);

  let ok = true;
  for (const v of versions) {
    const local = jcsHash(v.data);
    const reported = String(v.checksum).toLowerCase();
    const onchain = (await chain.getChecksumForRegistryVersion(RPC, address, v.version)).checksum;
    const match = local === reported && local === onchain;
    ok = ok && match;
    console.log(`v${v.version}: local=${local}\n     registry=${reported}\n     chain(getChecksum(${v.version - 1}))=${onchain}  ${match ? 'MATCH' : 'MISMATCH'}`);
  }
  console.log(ok ? '\nALL CHECKS PASSED' : '\nCHECK FAILED');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
