// Registration queue (lib/registry.js): the Registry does not support parallel registrations,
// so POST/PUT must run strictly one after another, survive failures, and send JCS bodies.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Registry } = require('../lib/registry');
const { jcs } = require('../lib/jcs');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fakeFetch({ delay = 20, failOn = -1 } = {}) {
  const log = { calls: [], active: 0, maxActive: 0 };
  const fn = async (url, init) => {
    const n = log.calls.length;
    log.calls.push({ url, method: init.method, body: init.body });
    log.active++;
    log.maxActive = Math.max(log.maxActive, log.active);
    await sleep(delay * (1 + (n % 3))); // uneven durations: later calls would overtake without the queue
    log.active--;
    if (n === failOn) return new Response('boom', { status: 500 });
    const body = init.body ? JSON.parse(init.body) : {};
    return new Response(JSON.stringify({ id: `urn:tar:eip155.31337:0x${String(n).padStart(40, '0')}`, version: 1, data: body }), { status: 201 });
  };
  return { fn, log };
}

test('registrations run one at a time, in submission order', async (t) => {
  const { fn, log } = fakeFetch();
  t.mock.method(globalThis, 'fetch', fn);
  const reg = new Registry('http://registry.test/api/v1/TAR');
  const results = await Promise.all([1, 2, 3, 4, 5].map((i) => (i % 2 ? reg.create({ n: i }) : reg.update('urn:x', { n: i }))));
  assert.equal(log.maxActive, 1, 'never two requests at once');
  assert.deepEqual(log.calls.map((c) => JSON.parse(c.body).n), [1, 2, 3, 4, 5]);
  assert.deepEqual(log.calls.map((c) => c.method), ['POST', 'PUT', 'POST', 'PUT', 'POST']);
  assert.deepEqual(results.map((r) => r.data.n), [1, 2, 3, 4, 5]);
  assert.equal(reg.pending, 0);
});

test('a failed registration does not block the ones queued after it', async (t) => {
  const { fn, log } = fakeFetch({ failOn: 1 });
  t.mock.method(globalThis, 'fetch', fn);
  const reg = new Registry('http://registry.test/api/v1/TAR');
  const out = await Promise.allSettled([reg.create({ n: 1 }), reg.create({ n: 2 }), reg.create({ n: 3 })]);
  assert.deepEqual(out.map((o) => o.status), ['fulfilled', 'rejected', 'fulfilled']);
  assert.match(out[1].reason.message, /500/);
  assert.equal(log.maxActive, 1);
  assert.equal(reg.pending, 0);
});

test('request bodies are the JCS canonical string, whatever the key order', async (t) => {
  const { fn, log } = fakeFetch({ delay: 1 });
  t.mock.method(globalThis, 'fetch', fn);
  const reg = new Registry('http://registry.test/api/v1/TAR/');
  const payload = { z: 1, a: { y: [2, 1], b: 'é' } };
  await reg.create(payload);
  assert.equal(log.calls[0].body, jcs(payload));
  assert.equal(log.calls[0].body, '{"a":{"b":"é","y":[2,1]},"z":1}');
  assert.equal(log.calls[0].url, 'http://registry.test/api/v1/TAR', 'trailing slash trimmed');
});

test('unreachable Registry gives a clear 502 error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed'); });
  const reg = new Registry('http://localhost:1/api/v1/TAR');
  await assert.rejects(reg.getLatest('urn:x'), (e) => e.status === 502 && /docker compose up -d/.test(e.message));
});
