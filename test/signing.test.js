// Manufacturer signatures (lib/signing.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { Wallet } = require('ethers');
const { signDocument, verifyDocument, withoutProof } = require('../lib/signing');
const { buildPassport, applyEvent } = require('../lib/passport');
const { demoInput } = require('../lib/demo-data');
const { jcsHash } = require('../lib/jcs');

// Throwaway keys generated for the test run (never stored)
const issuer = Wallet.createRandom();
const other = Wallet.createRandom();
const v1 = () => buildPassport(demoInput(), { profileId: 'urn:test:profile' });

test('a signed passport verifies and names the issuer address', () => {
  const doc = signDocument(v1(), issuer.privateKey);
  assert.equal(doc.proof.issuer, issuer.address);
  assert.equal(doc.proof.signedHash, jcsHash(withoutProof(doc)));
  assert.deepEqual(verifyDocument(doc), { signed: true, valid: true, issuer: issuer.address });
});

test('any change to the content invalidates the signature', () => {
  const doc = signDocument(v1(), issuer.privateKey);
  const edited = JSON.parse(JSON.stringify(doc));
  edited.carbonFootprint.kgCO2e = 28.5;
  const r = verifyDocument(edited);
  assert.equal(r.valid, false);
  assert.match(r.reason, /content changed/);
});

test('claiming someone else as issuer, or a forged signature, is detected', () => {
  const doc = signDocument(v1(), other.privateKey);
  const claimed = { ...doc, proof: { ...doc.proof, issuer: issuer.address } };
  assert.match(verifyDocument(claimed).reason, /not by/);
  const forged = { ...doc, proof: { ...doc.proof, signature: '0x' + '11'.repeat(65) } };
  assert.equal(verifyDocument(forged).valid, false);
  // re-computing signedHash after editing does not help without the key
  const edited = JSON.parse(JSON.stringify(doc));
  edited.status = 'recycled';
  edited.proof.signedHash = jcsHash(withoutProof(edited));
  assert.equal(verifyDocument(edited).valid, false);
});

test('unsigned passports are reported as unsigned, not as invalid content', () => {
  assert.deepEqual(verifyDocument(v1()), { signed: false, valid: false, reason: 'no signature' });
});

test('the proof is part of the anchored data; each new version gets a fresh signature', () => {
  const a = signDocument(v1(), issuer.privateKey);
  assert.notEqual(jcsHash(a), jcsHash(withoutProof(a)), 'on-chain checksum covers the proof too');
  const b = signDocument(applyEvent(withoutProof(a), { type: 'shipped', destination: 'Munich' }), issuer.privateKey);
  assert.equal(verifyDocument(b).valid, true);
  assert.notEqual(b.proof.signature, a.proof.signature);
  assert.equal(b.lifecycle.length, 2);
  assert.equal(JSON.stringify(b).split('"proof"').length - 1, 1, 'old proof is not carried into the new version');
});
