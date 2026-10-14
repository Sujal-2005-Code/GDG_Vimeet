const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET ??= 'test-secret-for-feedback-tests';

const Feedback = require('../models/Feedback');
const { COOKIE_NAME } = require('../middleware/adminAuth');
const feedbackRouter = require('./feedback');
const adminFeedbackRouter = require('./adminFeedback');

// A real Express app and HTTP server with the actual route, validation,
// auth and rate-limit code; only the Mongoose model calls are replaced, so no
// database is needed. feedbackRateLimit is a module-level singleton (5 per
// 10 minutes), so the public POSTs in this file are kept to 5 in total.
function buildApp() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  app.use('/api/feedback', feedbackRouter);
  app.use('/api/admin/feedback', adminFeedbackRouter);
  return app;
}

async function withServer(t, run) {
  const server = buildApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return run(`http://127.0.0.1:${server.address().port}`);
}

const post = (base, body) =>
  fetch(`${base}/api/feedback`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const adminCookie = () => `${COOKIE_NAME}=${jwt.sign({ role: 'admin', username: 'tester' }, process.env.JWT_SECRET)}`;
const adminHeaders = () => ({ Cookie: adminCookie(), 'Content-Type': 'application/json' });

// --- public POST /api/feedback (5 requests max, see above) ------------------

test('a valid submission is stored with only whitelisted fields (status is never client-set)', async (t) => {
  let created = null;
  t.mock.method(Feedback, 'create', async (doc) => {
    created = doc;
    return { _id: 'fake', ...doc };
  });

  await withServer(t, async (base) => {
    const response = await post(base, {
      category: 'idea',
      message: 'Please add a dark mode.',
      name: 'Asha',
      email: 'Asha@Example.com',
      about: 'Nirmaan Webathon',
      consentPublic: true,
      status: 'replied',
      published: true,
      reply: 'injected',
      _id: 'x',
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.success, true);
    // The visitor can say "you may show this" but can never publish, reply or set a status themselves.
    assert.deepEqual(created, {
      category: 'idea',
      message: 'Please add a dark mode.',
      name: 'Asha',
      email: 'asha@example.com',
      about: 'Nirmaan Webathon',
      consentPublic: true,
    });
  });
});

test('an invalid submission is refused with 400 and never reaches the database', async (t) => {
  let called = false;
  t.mock.method(Feedback, 'create', async () => {
    called = true;
  });

  await withServer(t, async (base) => {
    const response = await post(base, { message: 'short' });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /at least/i);
    assert.equal(called, false);
  });
});

test('a bot (honeypot filled) gets a normal-looking success but nothing is stored', async (t) => {
  let called = false;
  t.mock.method(Feedback, 'create', async () => {
    called = true;
  });

  await withServer(t, async (base) => {
    const response = await post(base, { message: 'Totally real feedback here', hp_check: 'Spam Inc' });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).success, true);
    assert.equal(called, false);
  });
});

test('a database failure gives a friendly 500 without leaking the error', async (t) => {
  t.mock.method(Feedback, 'create', async () => {
    throw new Error('connection string mongodb://user:secret@host failed');
  });
  t.mock.method(console, 'error', () => {});

  await withServer(t, async (base) => {
    const response = await post(base, { message: 'This should fail to save' });
    const text = await response.text();
    assert.equal(response.status, 500);
    assert.doesNotMatch(text, /mongodb|secret/i);
  });
});

// --- admin inbox -------------------------------------------------------------

test('every admin feedback route needs an admin session', async (t) => {
  t.mock.method(Feedback, 'find', () => {
    throw new Error('must not be reached');
  });
  await withServer(t, async (base) => {
    assert.equal((await fetch(`${base}/api/admin/feedback`)).status, 401);
    assert.equal((await fetch(`${base}/api/admin/feedback/abc`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"status":"read"}' })).status, 401);
    assert.equal((await fetch(`${base}/api/admin/feedback/abc`, { method: 'DELETE' })).status, 401);
    const wrongRole = jwt.sign({ role: 'user', username: 'x' }, process.env.JWT_SECRET);
    assert.equal((await fetch(`${base}/api/admin/feedback`, { headers: { Cookie: `${COOKIE_NAME}=${wrongRole}` } })).status, 403);
  });
});

test('admin can list (newest first), change status, and delete', async (t) => {
  const items = [{ _id: 'a', message: 'one', email: 'x@y.com', status: 'new' }];
  let sortArg;
  t.mock.method(Feedback, 'find', () => ({
    sort(arg) {
      sortArg = arg;
      return { limit: () => ({ lean: async () => items }) };
    },
  }));
  let update;
  t.mock.method(Feedback, 'findByIdAndUpdate', (id, change, options) => {
    update = { id, change, options };
    return { lean: async () => ({ _id: id, status: change.status }) };
  });
  t.mock.method(Feedback, 'findByIdAndDelete', (id) => ({ lean: async () => (id === 'gone' ? null : { _id: id }) }));

  await withServer(t, async (base) => {
    const list = await fetch(`${base}/api/admin/feedback`, { headers: adminHeaders() });
    assert.equal(list.status, 200);
    assert.deepEqual(await list.json(), items);
    assert.deepEqual(sortArg, { createdAt: -1 });

    const patch = await fetch(`${base}/api/admin/feedback/abc`, { method: 'PATCH', headers: adminHeaders(), body: JSON.stringify({ status: 'replied', message: 'tampered', email: 'evil@x.com' }) });
    assert.equal(patch.status, 200);
    assert.deepEqual(update.change, { status: 'replied' }, 'only status is ever written');

    const bad = await fetch(`${base}/api/admin/feedback/abc`, { method: 'PATCH', headers: adminHeaders(), body: JSON.stringify({ status: 'deleted' }) });
    assert.equal(bad.status, 400);

    assert.equal((await fetch(`${base}/api/admin/feedback/abc`, { method: 'DELETE', headers: adminHeaders() })).status, 200);
    assert.equal((await fetch(`${base}/api/admin/feedback/gone`, { method: 'DELETE', headers: adminHeaders() })).status, 404);
  });
});

test('the sidebar summary is admin-only and returns just the unread count', async (t) => {
  let filter;
  t.mock.method(Feedback, 'countDocuments', async (arg) => {
    filter = arg;
    return 3;
  });
  t.mock.method(Feedback, 'find', () => {
    throw new Error('the summary must not load any messages');
  });

  await withServer(t, async (base) => {
    assert.equal((await fetch(`${base}/api/admin/feedback/summary`)).status, 401);

    const response = await fetch(`${base}/api/admin/feedback/summary`, { headers: adminHeaders() });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { new: 3 });
    assert.deepEqual(filter, { status: 'new' });
  });
});
