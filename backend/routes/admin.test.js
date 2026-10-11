const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

process.env.JWT_SECRET ??= 'test-secret-for-admin-route-tests';
process.env.ADMIN_USERNAME = 'test-admin';
process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync('correct-horse', 4);

const { COOKIE_NAME } = require('../middleware/adminAuth');
const adminRouter = require('./admin');

// The frontend's AdminGate decides "show the admin UI or redirect to sign-in"
// purely from GET /api/admin/me (services/adminAuth.js -> adminMe). A 401 there
// is the expected answer for a logged-out visitor, so the contract the
// frontend depends on is pinned down here: anything but a valid admin cookie
// must be 401/403, and only a valid one may produce `authenticated: true`.

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/admin', adminRouter);
  return app;
}

async function withServer(t, run) {
  const server = buildApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return run(base);
}

const cookieFor = (token) => `${COOKIE_NAME}=${token}`;
const signAdmin = (options) => jwt.sign({ role: 'admin', username: 'test-admin' }, process.env.JWT_SECRET, options);

// --- GET /api/admin/me -----------------------------------------------------

test('GET /me without a cookie -> 401 and never authenticated', async (t) => {
  await withServer(t, async (base) => {
    const response = await fetch(`${base}/api/admin/me`);
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const body = await response.json();
    assert.notEqual(body.authenticated, true);
  });
});

test('GET /me with an expired session cookie -> 401', async (t) => {
  await withServer(t, async (base) => {
    const response = await fetch(`${base}/api/admin/me`, {
      headers: { Cookie: cookieFor(signAdmin({ expiresIn: -60 })) },
    });
    assert.equal(response.status, 401);
    const body = await response.json();
    assert.notEqual(body.authenticated, true);
  });
});

test('GET /me with a cookie signed by a different secret -> 401', async (t) => {
  await withServer(t, async (base) => {
    const forged = jwt.sign({ role: 'admin', username: 'test-admin' }, 'not-the-real-secret');
    const response = await fetch(`${base}/api/admin/me`, { headers: { Cookie: cookieFor(forged) } });
    assert.equal(response.status, 401);
  });
});

test('GET /me with a validly signed non-admin token -> 403', async (t) => {
  await withServer(t, async (base) => {
    const notAdmin = jwt.sign({ role: 'user', username: 'someone' }, process.env.JWT_SECRET);
    const response = await fetch(`${base}/api/admin/me`, { headers: { Cookie: cookieFor(notAdmin) } });
    assert.equal(response.status, 403);
  });
});

test('GET /me with a valid admin cookie -> 200 { authenticated: true, username }', async (t) => {
  await withServer(t, async (base) => {
    const response = await fetch(`${base}/api/admin/me`, { headers: { Cookie: cookieFor(signAdmin()) } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), { authenticated: true, username: 'test-admin' });
  });
});

// --- login / logout round trip ----------------------------------------------

test('failed login -> 401 and no session cookie is set', async (t) => {
  await withServer(t, async (base) => {
    const response = await fetch(`${base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'test-admin', password: 'wrong' }),
    });
    assert.equal(response.status, 401);
    assert.equal(response.headers.getSetCookie().length, 0);
  });
});

test('login sets an httpOnly session cookie that /me accepts; logout clears it', async (t) => {
  await withServer(t, async (base) => {
    const login = await fetch(`${base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'test-admin', password: 'correct-horse' }),
    });
    assert.equal(login.status, 200);

    const setCookie = login.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE_NAME}=`));
    assert.ok(setCookie, 'login must set the session cookie');
    assert.match(setCookie, /HttpOnly/i);

    const session = setCookie.split(';')[0];
    const me = await fetch(`${base}/api/admin/me`, { headers: { Cookie: session } });
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), { authenticated: true, username: 'test-admin' });

    const logout = await fetch(`${base}/api/admin/logout`, { method: 'POST', headers: { Cookie: session } });
    assert.equal(logout.status, 200);
    const cleared = logout.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE_NAME}=`));
    assert.ok(cleared, 'logout must clear the session cookie');
    // A cleared cookie has an empty value and/or an expiry in the past.
    assert.match(cleared, new RegExp(`^${COOKIE_NAME}=;|Expires=Thu, 01 Jan 1970`));
  });
});
