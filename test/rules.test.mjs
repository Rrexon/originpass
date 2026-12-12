// Regulator checklist, certificate validity and the tamper diff (public/js/rules.js), run against the demo passports.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { certState, regulatorChecks, checklistScore, diffJson, shareSum, isWood } from '../public/js/rules.js';

const require = createRequire(import.meta.url);
const { buildPassport, applyEvent } = require('../lib/passport.js');
const { demoPassports } = require('../lib/demo-data.js');

const build = ({ input, events }) => (events || []).reduce((doc, e) => applyEvent(doc, e), buildPassport(input, { profileId: 'urn:test:profile' }));
const [shelf, chair, table] = demoPassports().map(build);
const CHAIN_OK = { done: true, total: 3, verified: 3 };
const byId = (checks) => Object.fromEntries(checks.map((c) => [c.id, c]));
const clone = (x) => JSON.parse(JSON.stringify(x));

test('certificate validity is judged per calendar day', () => {
  const today = new Date('2026-12-12T15:00:00Z');
  assert.equal(certState({ validUntil: '2026-12-11' }, today).cls, 'bad');
  assert.equal(certState({ validUntil: '2026-12-11' }, today).expired, true);
  assert.equal(certState({ validUntil: '2026-12-12' }, today).cls, 'warn', 'expires today: still valid, warning');
  assert.equal(certState({ validUntil: '2027-03-12' }, today).cls, 'warn', '90 days: warning');
  assert.equal(certState({ validUntil: '2027-03-13' }, today).cls, 'ok');
  assert.equal(certState({}, today).cls, 'warn');
  assert.equal(certState({ validUntil: 'not a date' }, today).cls, 'warn');
});

test('walnut table and bookshelf pass all 11 checks', () => {
  for (const d of [table, shelf]) {
    const checks = regulatorChecks(d, { chain: CHAIN_OK });
    assert.equal(checks.length, 11);
    assert.deepEqual(checklistScore(checks), { passed: 11, total: 11, level: 'ok' }, d.product.name + ': ' +
      JSON.stringify(checks.filter((c) => c.status !== 'ok')));
  }
});

test('oak chair fails only on its expired certificate', () => {
  const checks = regulatorChecks(chair, { chain: { done: true, total: 2, verified: 2 } });
  const failed = checks.filter((c) => c.status !== 'ok');
  assert.deepEqual(failed.map((c) => c.id), ['certsValid']);
  assert.equal(failed[0].status, 'bad');
  assert.match(failed[0].detail, /EN 1021-1/);
  assert.deepEqual(checklistScore(checks), { passed: 10, total: 11, level: 'bad' });
});

test('composition that does not add up to 100 % is a warning', () => {
  const d = clone(table);
  d.materials[0].sharePercent = 70;
  assert.equal(shareSum(d.materials), 92);
  const c = byId(regulatorChecks(d, { chain: CHAIN_OK }));
  assert.equal(c.composition.status, 'warn');
  assert.match(c.composition.detail, /92 %/);
  assert.equal(checklistScore(Object.values(c)).level, 'warn');
});

test('missing timber legality documents fail the timber check', () => {
  const d = clone(table);
  d.materials[1].legalityDocuments = [];
  const c = byId(regulatorChecks(d, { chain: CHAIN_OK }));
  assert.equal(c.timber.status, 'bad');
  assert.match(c.timber.detail, /Solid beech/);
  // non-wood materials never need legality documents
  assert.equal(isWood(d.materials[2]), false);
});

test('no certificates fails both certificate checks', () => {
  const d = clone(table);
  d.certificates = [];
  const c = byId(regulatorChecks(d, { chain: CHAIN_OK }));
  assert.equal(c.hasCerts.status, 'bad');
  assert.equal(c.certsValid.status, 'bad');
});

test('on-chain item reflects the verification result', () => {
  assert.equal(byId(regulatorChecks(table)).onchain.status, 'pending');
  assert.equal(byId(regulatorChecks(table, { chain: { done: true, total: 5, verified: 4 } })).onchain.status, 'bad');
  assert.equal(byId(regulatorChecks(table, { chain: { done: true, total: 5, verified: 5 } })).onchain.status, 'ok');
});

test('tamper diff names exactly the changed fields', () => {
  const edited = clone(table);
  edited.carbonFootprint.kgCO2e = 28.5;
  edited.materials[0].origin = 'Somewhere else';
  delete edited.compliance.hsCode;
  assert.deepEqual(diffJson(table, edited), [
    { path: 'carbonFootprint.kgCO2e', was: 38.5, now: 28.5 },
    { path: 'compliance.hsCode', was: table.compliance.hsCode, now: undefined },
    { path: 'materials[0].origin', was: table.materials[0].origin, now: 'Somewhere else' },
  ]);
  assert.deepEqual(diffJson(table, clone(table)), []);
});
