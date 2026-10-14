const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET ??= 'test-secret-for-feedback-publish-tests';

const Feedback = require('../models/Feedback');
const { COOKIE_NAME } = require('../middleware/adminAuth');
const adminFeedbackRouter = require('./adminFeedback');

// Replying to a message and publishing it on the website: the rules that
// protect visitors (consent, explicit approval, whitelisted fields).

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/admin/feedback', adminFeedbackRouter);
  return app;
}

async function withServer(t, run) {
  const server = buildApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return run(`http://127.0.0.1:${server.address().port}`);
}

const adminHeaders = () => ({
  Cookie: `${COOKIE_NAME}=${jwt.sign({ role: 'admin', username: 'tester' }, process.env.JWT_SECRET)}`,
  'Content-Type': 'application/json',
});

const patch = (base, body, id = 'abc') =>
  fetch(`${base}/api/admin/feedback/${id}`, { method: 'PATCH', headers: adminHeaders(), body: JSON.stringify(body) });

/** Mocks the stored message and records what would be written. */
function mockStored(t, doc) {
  const calls = { updates: [], reads: 0 };
  t.mock.method(Feedback, 'findById', () => {
    calls.reads += 1;
    return { select: () => ({ lean: async () => doc }) };
  });
  t.mock.method(Feedback, 'findByIdAndUpdate', (id, change) => {
    calls.updates.push(change);
    return { lean: async () => ({ _id: id, ...doc, ...change }) };
  });
  return calls;
}

test('replying stores the cleaned text, who/when, and marks a waiting message as replied', async (t) => {
  const calls = mockStored(t, { status: 'new', consentPublic: false, publishedAt: null });
  await withServer(t, async (base) => {
    const response = await patch(base, { reply: '  Thanks for this!\u0000\n\n\n\nWe are on it.  ' });
    assert.equal(response.status, 200);
  });
  const [change] = calls.updates;
  assert.equal(change.reply, 'Thanks for this!\n\nWe are on it.');
  assert.equal(change.repliedBy, 'tester', 'the admin is taken from the session, not from the request');
  assert.ok(change.repliedAt instanceof Date);
  assert.equal(change.status, 'replied');
  assert.equal('published' in change, false, 'replying alone never publishes');
});

test('an explicit status wins, and an archived message stays archived when replied to', async (t) => {
  let calls = mockStored(t, { status: 'new', consentPublic: false });
  await withServer(t, async (base) => {
    await patch(base, { reply: 'Hello there', status: 'read' });
  });
  assert.equal(calls.updates[0].status, 'read');

  t.mock.restoreAll();
  calls = mockStored(t, { status: 'archived', consentPublic: false });
  await withServer(t, async (base) => {
    await patch(base, { reply: 'Hello there' });
  });
  assert.equal('status' in calls.updates[0], false);
});

test('an empty reply clears the reply and who/when without touching the status', async (t) => {
  const calls = mockStored(t, { status: 'replied', consentPublic: true });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { reply: '   ' })).status, 200);
  });
  assert.deepEqual(calls.updates[0], { reply: '', repliedAt: null, repliedBy: '' });
});

test('publishing needs the visitor’s consent: refused with 409 and nothing is written', async (t) => {
  const calls = mockStored(t, { status: 'new', consentPublic: false });
  await withServer(t, async (base) => {
    const response = await patch(base, { published: true });
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /did not agree/i);
  });
  assert.equal(calls.updates.length, 0);
});

test('publishing with consent sets published and a publish date; an existing date is kept', async (t) => {
  let calls = mockStored(t, { status: 'read', consentPublic: true, publishedAt: null });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { published: true })).status, 200);
  });
  assert.equal(calls.updates[0].published, true);
  assert.ok(calls.updates[0].publishedAt instanceof Date);

  t.mock.restoreAll();
  const earlier = new Date('2026-01-01T00:00:00Z');
  calls = mockStored(t, { status: 'read', consentPublic: true, publishedAt: earlier });
  await withServer(t, async (base) => {
    await patch(base, { published: true });
  });
  assert.equal(calls.updates[0].publishedAt, earlier);
});

test('unpublishing always works (even without consent) and clears the publish date', async (t) => {
  const calls = mockStored(t, { status: 'read', consentPublic: false, publishedAt: new Date() });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { published: false })).status, 200);
  });
  assert.deepEqual(calls.updates[0], { published: false, publishedAt: null });
});

test('a reply and a publish in one request are applied together', async (t) => {
  const calls = mockStored(t, { status: 'new', consentPublic: true, publishedAt: null });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { reply: 'Thank you!', published: true })).status, 200);
  });
  const [change] = calls.updates;
  assert.equal(change.reply, 'Thank you!');
  assert.equal(change.published, true);
  assert.equal(change.status, 'replied');
});

test('only whitelisted fields are ever written, and consent cannot be set from here', async (t) => {
  const calls = mockStored(t, { status: 'new', consentPublic: false });
  await withServer(t, async (base) => {
    const refused = await patch(base, { published: true, consentPublic: true, message: 'tampered', email: 'evil@x.com', repliedBy: 'someone-else' });
    assert.equal(refused.status, 409, 'sending consentPublic: true does not grant consent');
  });
  assert.equal(calls.updates.length, 0);

  t.mock.restoreAll();
  const allowed = mockStored(t, { status: 'new', consentPublic: true });
  await withServer(t, async (base) => {
    await patch(base, { reply: 'ok', published: true, message: 'tampered', email: 'evil@x.com', repliedBy: 'someone-else', consentPublic: false });
  });
  const written = Object.keys(allowed.updates[0]).sort();
  assert.deepEqual(written, ['publishedAt', 'published', 'repliedAt', 'repliedBy', 'reply', 'status'].sort());
  assert.equal(allowed.updates[0].repliedBy, 'tester');
});

test('bad input is refused with 400 before the database is read', async (t) => {
  const calls = mockStored(t, { status: 'new', consentPublic: true });
  await withServer(t, async (base) => {
    for (const body of [{ reply: 42 }, { reply: { text: 'x' } }, { reply: 'x'.repeat(1001) }, { published: 'yes' }, { published: 1 }, {}, { unknown: true }]) {
      const response = await patch(base, body);
      assert.equal(response.status, 400, JSON.stringify(body).slice(0, 60));
    }
  });
  assert.equal(calls.reads, 0);
  assert.equal(calls.updates.length, 0);
});

test('an unknown id is a 404 and a malformed id a 400', async (t) => {
  t.mock.method(Feedback, 'findById', (id) => ({
    select: () => ({
      lean: async () => {
        if (id === 'malformed') throw Object.assign(new Error('bad id'), { name: 'CastError' });
        return null;
      },
    }),
  }));
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { reply: 'hello' }, 'missing')).status, 404);
    assert.equal((await patch(base, { reply: 'hello' }, 'malformed')).status, 400);
  });
});

test('replying and publishing need an admin session', async (t) => {
  const calls = mockStored(t, { status: 'new', consentPublic: true });
  await withServer(t, async (base) => {
    const response = await fetch(`${base}/api/admin/feedback/abc`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reply: 'sneaky', published: true }),
    });
    assert.equal(response.status, 401);
  });
  assert.equal(calls.reads, 0);
  assert.equal(calls.updates.length, 0);
});
