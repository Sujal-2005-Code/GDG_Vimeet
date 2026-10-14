const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET ??= 'test-secret-for-adminQueriesPublic-tests';

const { COOKIE_NAME } = require('../middleware/adminAuth');
const Query = require('../models/Query');
const adminQueriesRouter = require('./adminQueries');

// The public Q&A side of the questions inbox: the admin writes the anonymous
// wording and the answer, then publishes. (Status-only changes are covered by
// adminQueries.test.js and must keep working exactly as before.)

async function withServer(t, run) {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/admin/queries', adminQueriesRouter);
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return run(`http://127.0.0.1:${server.address().port}`);
}

const headers = () => ({
  Cookie: `${COOKIE_NAME}=${jwt.sign({ role: 'admin', username: 'tester' }, process.env.JWT_SECRET)}`,
  'Content-Type': 'application/json',
});
const patch = (base, body, id = 'abc') => fetch(`${base}/api/admin/queries/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(body) });

function mockStored(t, doc) {
  const calls = { updates: [], reads: 0 };
  t.mock.method(Query, 'findById', () => {
    calls.reads += 1;
    return { select: () => ({ lean: async () => doc }) };
  });
  t.mock.method(Query, 'findByIdAndUpdate', (id, change) => {
    calls.updates.push(change);
    return { lean: async () => ({ _id: id, ...doc, ...change }) };
  });
  return calls;
}

test('saving the public wording and an answer records who/when and resolves an open question', async (t) => {
  const calls = mockStored(t, { status: 'new', publicQuestion: '', published: false });
  await withServer(t, async (base) => {
    const response = await patch(base, { publicQuestion: '  Can first-year students join?\u0000 ', answer: 'Yes, every year can apply.' });
    assert.equal(response.status, 200);
  });
  const [change] = calls.updates;
  assert.equal(change.publicQuestion, 'Can first-year students join?');
  assert.equal(change.answer, 'Yes, every year can apply.');
  assert.equal(change.answeredBy, 'tester');
  assert.ok(change.answeredAt instanceof Date);
  assert.equal(change.status, 'resolved');
  assert.equal('published' in change, false, 'saving text alone never publishes');
});

test('publishing needs admin-written wording: from this request or already stored', async (t) => {
  let calls = mockStored(t, { status: 'new', publicQuestion: '', published: false });
  await withServer(t, async (base) => {
    const refused = await patch(base, { published: true });
    assert.equal(refused.status, 400);
    assert.match((await refused.json()).error, /before publishing/i);
  });
  assert.equal(calls.updates.length, 0);

  t.mock.restoreAll();
  calls = mockStored(t, { status: 'new', publicQuestion: '', published: false });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { publicQuestion: 'How do I join a team?', published: true })).status, 200);
  });
  assert.equal(calls.updates[0].published, true);
  assert.ok(calls.updates[0].publishedAt instanceof Date);

  t.mock.restoreAll();
  calls = mockStored(t, { status: 'resolved', publicQuestion: 'Already written', published: false });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { published: true })).status, 200);
  });
  assert.equal(calls.updates[0].published, true);
});

test('the original question text is never the public one: publishing it requires writing it out', async (t) => {
  // The stored document has a private `question`, but only `publicQuestion` counts here.
  const calls = mockStored(t, { status: 'new', question: 'My roll no is 23CE045, can I join?', publicQuestion: '', published: false });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { published: true })).status, 400);
  });
  assert.equal(calls.updates.length, 0);
});

test('unpublishing clears the publish date; emptying the wording of a published item takes it down', async (t) => {
  let calls = mockStored(t, { status: 'resolved', publicQuestion: 'Shown', published: true, publishedAt: new Date() });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { published: false })).status, 200);
  });
  assert.deepEqual(calls.updates[0], { published: false, publishedAt: null });

  t.mock.restoreAll();
  calls = mockStored(t, { status: 'resolved', publicQuestion: 'Shown', published: true, publishedAt: new Date() });
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { publicQuestion: '' })).status, 200);
  });
  assert.equal(calls.updates[0].publicQuestion, '');
  assert.equal(calls.updates[0].published, false, 'nothing left to show, so it is unpublished');
  assert.equal(calls.updates[0].publishedAt, null);
});

test('only whitelisted fields are written; the original question and source cannot be changed here', async (t) => {
  const calls = mockStored(t, { status: 'new', publicQuestion: 'x', published: false });
  await withServer(t, async (base) => {
    await patch(base, { answer: 'ok', question: 'tampered', source: 'manual', answeredBy: 'someone-else', createdAt: '2000-01-01' });
  });
  assert.deepEqual(Object.keys(calls.updates[0]).sort(), ['answer', 'answeredAt', 'answeredBy', 'status']);
  assert.equal(calls.updates[0].answeredBy, 'tester');
});

test('bad input is refused with 400 before the database is read', async (t) => {
  const calls = mockStored(t, { status: 'new', publicQuestion: 'x', published: false });
  await withServer(t, async (base) => {
    for (const body of [
      { publicQuestion: 42 },
      { publicQuestion: 'ab' },
      { publicQuestion: 'x'.repeat(1001) },
      { answer: ['no'] },
      { answer: 'x'.repeat(1501) },
      { published: 'true' },
      { status: 'approved', answer: 'x' },
    ]) {
      assert.equal((await patch(base, body)).status, 400, JSON.stringify(body).slice(0, 60));
    }
  });
  assert.equal(calls.reads, 0);
  assert.equal(calls.updates.length, 0);
});

test('unknown id is 404, malformed id is 400, and no admin session is 401', async (t) => {
  t.mock.method(Query, 'findById', (id) => ({
    select: () => ({
      lean: async () => {
        if (id === 'malformed') throw Object.assign(new Error('bad id'), { name: 'CastError' });
        return null;
      },
    }),
  }));
  await withServer(t, async (base) => {
    assert.equal((await patch(base, { answer: 'hello' }, 'missing')).status, 404);
    assert.equal((await patch(base, { answer: 'hello' }, 'malformed')).status, 400);
    const anonymous = await fetch(`${base}/api/admin/queries/abc`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ published: true }) });
    assert.equal(anonymous.status, 401);
  });
});
