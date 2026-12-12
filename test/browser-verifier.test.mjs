// The browser-side verifier (public/js/verifier.js) must give exactly the same results as the Node side.
// It imports canonicalize from the URL path the server serves (/vendor/canonicalize.js); here that one
// import is pointed at the same npm file, and the rest of the module is tested unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const require = createRequire(import.meta.url);
const { jcs: nodeJcs, sha256Hex: nodeSha, jcsHash: nodeJcsHash } = require('../lib/jcs.js');
const record = require('./fixtures/registry-record.json');

const root = new URL('..', import.meta.url);
const canonicalizeUrl = pathToFileURL(fileURLToPath(new URL('node_modules/canonicalize/lib/canonicalize.js', root))).href;
const src = readFileSync(new URL('public/js/verifier.js', root), 'utf8').replace("'/vendor/canonicalize.js'", `'${canonicalizeUrl}'`);
assert.ok(src.includes(canonicalizeUrl), 'import rewritten');
const v = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

const hex = (bytes) => '0x' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

test('pure-JS SHA-256 fallback equals node:crypto (vectors + 200 random inputs)', () => {
  const enc = new TextEncoder();
  for (const s of ['', 'abc', 'ä€😀 Kosovë', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'x'.repeat(1000)]) {
    assert.equal(hex(v.sha256Fallback(enc.encode(s))), nodeSha(s), JSON.stringify(s.slice(0, 20)));
  }
  for (let i = 0; i < 200; i++) {
    const s = randomBytes(i * 7).toString('base64');
    assert.equal(hex(v.sha256Fallback(enc.encode(s))), nodeSha(s));
  }
});

test('browser JCS + hash equal the Node result and the real Registry checksum', async () => {
  assert.equal(v.jcs(record.data), nodeJcs(record.data));
  assert.equal(await v.jcsHash(record.data), nodeJcsHash(record.data));
  assert.equal(await v.jcsHash(record.data), record.checksum.toLowerCase());
});

test('parseTarId accepts Registry ids and rejects others', () => {
  assert.deepEqual(v.parseTarId(record.id), { chainId: 31337, address: record.id.split(':').pop().toLowerCase() });
  for (const bad of ['', 'urn:tar:eip155:0x1234', 'urn:tar:eip155.31337:0xZZ', 'http://example.com']) {
    assert.throws(() => v.parseTarId(bad), undefined, bad);
  }
});

test('onchainChecksum calls getChecksum(version - 1) with correct calldata', async () => {
  const calls = [];
  const checksum = '0x' + 'ab'.repeat(32);
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body });
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: checksum }));
  };
  const addr = '0x' + '12'.repeat(20);
  const r = await v.onchainChecksum('http://rpc.test', addr, 3);
  assert.equal(r.checksum, checksum);
  assert.equal(r.index, 2, 'contract versions are 0-based');
  const call = calls[0].body;
  assert.equal(call.method, 'eth_call');
  assert.equal(call.params[0].to.toLowerCase(), addr);
  assert.equal(call.params[0].data, v.SELECTORS.getChecksum + '2'.padStart(64, '0'));
  assert.equal(v.SELECTORS.getChecksum, '0x4c9c2757');
});
