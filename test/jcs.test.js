// JCS (RFC 8785) + SHA-256: known vectors, key-order independence, tamper detection, real Registry record.
const test = require('node:test');
const assert = require('node:assert/strict');
const { jcs, sha256Hex, jcsHash } = require('../lib/jcs');
const record = require('./fixtures/registry-record.json');

test('SHA-256 known vectors (FIPS 180-2)', () => {
  assert.equal(sha256Hex(''), '0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex('abc'), '0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(
    sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
    '0x248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
  );
});

test('JCS: RFC 8785 section 3.2.2 example', () => {
  const input = JSON.parse(
    '{"numbers":[333333333.33333329,1E30,4.50,2e-3,0.000000000000000000000000001],' +
    '"string":"\\u20ac$\\u000F\\u000aA\'\\u0042\\u0022\\u005c\\\\\\"\\/","literals":[null,true,false]}'
  );
  assert.equal(
    jcs(input),
    '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}'
  );
});

test('JCS: keys sorted by UTF-16 code units, no whitespace', () => {
  assert.equal(jcs({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: 'x' } }), '{"a":{"c":"x","d":[3,{"y":2,"z":1}]},"b":1}');
  assert.equal(jcs({ '€': 1, '\r': 2, '1': 3, 'é': 4 }), '{"\\r":2,"1":3,"é":4,"€":1}');
});

test('hash is independent of key order and formatting', () => {
  const a = { product: { name: 'Table', weightKg: 54 }, materials: [{ name: 'Walnut', sharePercent: 78 }], status: 'shipped' };
  const b = JSON.parse(`{
      "status" : "shipped",
      "materials": [ { "sharePercent": 78, "name": "Walnut" } ],
      "product": { "weightKg": 54.0, "name": "Table" }
  }`);
  assert.equal(jcsHash(a), jcsHash(b));
});

test('array order and value changes are detected (tamper)', () => {
  const base = { carbonFootprint: { kgCO2e: 38.5 }, tags: ['a', 'b'], name: 'Rugova table' };
  const h = jcsHash(base);
  assert.notEqual(jcsHash({ ...base, carbonFootprint: { kgCO2e: 28.5 } }), h, 'number change');
  assert.notEqual(jcsHash({ ...base, tags: ['b', 'a'] }), h, 'array order matters');
  assert.notEqual(jcsHash({ ...base, name: 'Rugova tabIe' }), h, 'one character (l -> I)');
  assert.notEqual(jcsHash({ ...base, extra: null }), h, 'added field');
  assert.equal(jcsHash(JSON.parse(JSON.stringify(base))), h, 'deep copy keeps the hash');
});

test('matches the checksum the real Compellio Registry computed (fixture)', () => {
  assert.match(record.id, /^urn:tar:eip155\.31337:0x[0-9a-f]{40}$/);
  assert.equal(jcsHash(record.data), record.checksum.toLowerCase());
  // ...and a one-character edit of the same record no longer matches
  const edited = JSON.parse(JSON.stringify(record.data));
  edited.carbonFootprint.kgCO2e += 0.1;
  assert.notEqual(jcsHash(edited), record.checksum.toLowerCase());
});

test('values JSON cannot represent are rejected', () => {
  assert.throws(() => jcs(undefined));
  assert.throws(() => jcs({ n: NaN }));
  assert.throws(() => jcs({ n: Infinity }));
});
