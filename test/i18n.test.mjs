// EN/SQ interface translation (public/js/i18n.js): dictionary and patterns, and that unknown text (passport data) is left alone.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { search: '' };
globalThis.localStorage = { getItem: () => 'sq', setItem() {} };
const { translate, lang } = await import('../public/js/i18n.js');

test('Albanian is picked up from storage', () => {
  assert.equal(lang(), 'sq');
});

test('exact interface strings are translated, whitespace is normalised', () => {
  assert.equal(translate('Verified on-chain'), 'Verifikuar në blockchain');
  assert.equal(translate('  Simulate   tampering \n'), 'Simulo manipulimin');
  assert.equal(translate('in use'), 'në përdorim');
  assert.equal(translate('In use'), 'Në përdorim');
});

test('strings with values use patterns and keep the values', () => {
  assert.equal(translate('5 of 5 versions match the blockchain record'), '5 nga 5 versione përputhen me regjistrimin në blockchain');
  assert.equal(translate('1 of 1 version match the blockchain record'), '1 nga 1 version përputhen me regjistrimin në blockchain');
  assert.equal(translate('Altered: does NOT match version 2 on-chain'), 'E ndryshuar: NUK përputhet me versionin 2 në blockchain');
  assert.equal(translate('expired 2026-11-28'), 'skadoi më 2026-11-28');
  assert.equal(translate('Status: end of life ·'), 'Statusi: fund i jetës ·');
  assert.equal(translate('e.g. RUGOVA-180'), 'p.sh. RUGOVA-180');
});

test('passport data and technical values are not translated', () => {
  for (const s of ['Rugova Solid Walnut Dining Table', 'Juglans regia', 'FSC Chain of Custody', '0x0165878a594ca255338adfa4d48449f69242eb8f', 'JCS · RFC 8785', '']) {
    assert.equal(translate(s), null, s);
  }
});
