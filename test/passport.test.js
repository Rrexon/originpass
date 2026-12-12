// Passport document model and lifecycle events (lib/passport.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPassport, applyEvent, STATUSES } = require('../lib/passport');
const { demoInput } = require('../lib/demo-data');

const base = () => buildPassport(demoInput(), { profileId: 'urn:tar:eip155.31337:0x' + '5f'.repeat(20) });

test('buildPassport produces a typed document pointing to the profile', () => {
  const d = base();
  assert.equal(d['@type'], 'ProductPassport');
  assert.equal(d['@context'], 'urn:tar:eip155.31337:0x' + '5f'.repeat(20));
  assert.equal(d.status, 'manufactured');
  assert.equal(d.lifecycle.length, 1);
  assert.equal(d.lifecycle[0].type, 'created');
  assert.equal(d.countryOfOrigin, 'XK');
  assert.equal(typeof d.materials[0].sharePercent, 'number', 'numbers are parsed from form strings');
});

test('form strings are cleaned: numbers parsed, lines split, empty rows dropped', () => {
  const d = buildPassport({
    product: { name: '  Chair  ', weightKg: '7.5' },
    manufacturer: { name: 'Workshop' },
    materials: [{ name: 'Oak', sharePercent: '100' }, { name: '' }],
    certificates: [{}],
    endOfLife: { disassemblySteps: 'one\n\n two \n' },
    compliance: { substancesOfConcern: '' },
  });
  assert.equal(d.product.name, 'Chair');
  assert.equal(d.product.weightKg, 7.5);
  assert.equal(d.materials.length, 1);
  assert.equal(d.certificates.length, 0);
  assert.deepEqual(d.endOfLife.disassemblySteps, ['one', 'two']);
  assert.deepEqual(d.compliance.substancesOfConcern, []);
});

test('events append to the lifecycle, set the status and never mutate the previous version', () => {
  const v1 = base();
  const frozen = JSON.stringify(v1);
  const v2 = applyEvent(v1, { type: 'shipped', destination: 'Munich, DE' });
  const v3 = applyEvent(v2, { type: 'certificate_added', certificate: { type: 'EN 12521', number: 'TR-1', validUntil: '2030-01-01' } });
  const v4 = applyEvent(v3, { type: 'status_change', status: 'in_use' });
  const v5 = applyEvent(v4, { type: 'recycled', facility: 'Prishtina' });
  assert.equal(JSON.stringify(v1), frozen, 'v1 unchanged');
  assert.deepEqual([v2, v3, v4, v5].map((d) => d.status), ['shipped', 'shipped', 'in_use', 'recycled']);
  assert.equal(v5.lifecycle.length, 5);
  assert.equal(v3.certificates.length, v1.certificates.length + 1);
  assert.equal(v2.lifecycle[1].destination, 'Munich, DE');
  assert.equal(v5.lifecycle[4].facility, 'Prishtina');
});

test('invalid events are rejected with status 400', () => {
  const d = base();
  for (const e of [{ type: 'teleported' }, { type: 'note' }, { type: 'status_change', status: 'lost' }, { type: 'certificate_added', certificate: {} }]) {
    assert.throws(() => applyEvent(d, e), (err) => err.status === 400, JSON.stringify(e));
  }
  assert.ok(STATUSES.includes('recycled'));
});
