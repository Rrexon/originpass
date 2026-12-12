// Console login (lib/auth.js): sessions, Basic auth for scripts, rate limiting, guards.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createAuth } = require('../lib/auth');

const PASSWORD = 'test-pass-1234';
const mkRes = () => {
  const res = { statusCode: 200, headers: {}, body: null, redirectedTo: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.redirect = (u) => { res.redirectedTo = u; };
  return res;
};
const mkReq = ({ body, cookie, authorization, ip = '10.0.0.1', url = '/' } = {}) =>
  ({ body, ip, originalUrl: url, socket: {}, headers: { ...(cookie ? { cookie } : {}), ...(authorization ? { authorization } : {}) } });
const basic = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');

test('login sets an HttpOnly session cookie that identifies the user', () => {
  const auth = createAuth({ user: 'manufacturer', password: PASSWORD });
  const res = mkRes();
  auth.login(mkReq({ body: { user: 'manufacturer', password: PASSWORD } }), res);
  assert.equal(res.statusCode, 200);
  const setCookie = res.headers['set-cookie'];
  assert.match(setCookie, /^op_session=[\w-]{40,}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=28800$/);
  const cookie = setCookie.split(';')[0];
  assert.deepEqual(auth.identity(mkReq({ cookie })), { user: 'manufacturer', role: 'manufacturer', via: 'session' });
  // logout removes it
  auth.logout(mkReq({ cookie }), mkRes());
  assert.equal(auth.identity(mkReq({ cookie })), null);
});

test('wrong user or password is refused; unknown cookies are ignored', () => {
  const auth = createAuth({ user: 'manufacturer', password: PASSWORD });
  for (const body of [{ user: 'manufacturer', password: 'nope' }, { user: 'admin', password: PASSWORD }, {}]) {
    const res = mkRes();
    auth.login(mkReq({ body, ip: '10.0.0.' + Math.random() }), res);
    assert.equal(res.statusCode, 401, JSON.stringify(body));
    assert.equal(res.headers['set-cookie'], undefined);
  }
  assert.equal(auth.identity(mkReq({ cookie: 'op_session=forged' })), null);
});

test('HTTP Basic auth (for scripts) uses the same credentials', () => {
  const auth = createAuth({ user: 'manufacturer', password: PASSWORD });
  assert.equal(auth.identity(mkReq({ authorization: basic('manufacturer', PASSWORD) })).via, 'basic');
  assert.equal(auth.identity(mkReq({ authorization: basic('manufacturer', 'x') })), null);
  assert.equal(auth.check('manufacturer', PASSWORD + ':extra'), false);
});

test('ten failed attempts from one address block further logins for that address', () => {
  const auth = createAuth({ user: 'manufacturer', password: PASSWORD });
  for (let i = 0; i < 10; i++) auth.login(mkReq({ body: { user: 'manufacturer', password: 'bad' }, ip: '::ffff:10.9.9.9' }), mkRes());
  const blocked = mkRes();
  auth.login(mkReq({ body: { user: 'manufacturer', password: PASSWORD }, ip: '10.9.9.9' }), blocked);
  assert.equal(blocked.statusCode, 429, 'IPv4-mapped and plain IPv4 count as the same address');
  const other = mkRes();
  auth.login(mkReq({ body: { user: 'manufacturer', password: PASSWORD }, ip: '10.1.1.1' }), other);
  assert.equal(other.statusCode, 200, 'other addresses are not affected');
});

test('guards: API answers 401, pages redirect to the login page', () => {
  const auth = createAuth({ user: 'manufacturer', password: PASSWORD });
  const api = mkRes();
  let nextCalled = false;
  auth.requireApi(mkReq(), api, () => { nextCalled = true; });
  assert.equal(api.statusCode, 401);
  assert.equal(nextCalled, false);
  const page = mkRes();
  auth.requirePage(mkReq({ url: '/?id=urn:x' }), page, () => {});
  assert.equal(page.redirectedTo, '/login?next=%2F%3Fid%3Durn%3Ax');
  auth.requireApi(mkReq({ authorization: basic('manufacturer', PASSWORD) }), mkRes(), () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});

test('without a configured password (shorter than 8) login is disabled', () => {
  const auth = createAuth({ user: 'manufacturer', password: '' });
  assert.equal(auth.enabled, false);
  const res = mkRes();
  auth.login(mkReq({ body: { user: 'manufacturer', password: '' } }), res);
  assert.equal(res.statusCode, 503);
  assert.match(res.body.error, /npm run setup/);
  assert.equal(auth.check('manufacturer', ''), false);
});
