const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

const Feedback = require('../models/Feedback');
const Query = require('../models/Query');
const feedbackPublicRouter = require('./feedbackPublic');

// The public board is the one place visitor text leaves the admin area, so
// these tests pin down exactly what it asks the database for and what it
// sends back. Only the Mongoose calls are replaced.

async function withServer(t, run, { extendedQueryParser = false } = {}) {
  const app = express();
  if (extendedQueryParser) app.set('query parser', 'extended');
  app.use('/api/feedback/public', feedbackPublicRouter);
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return run(`http://127.0.0.1:${server.address().port}/api/feedback/public`);
}

/** Replaces Model.find with a chain that records the filter, sort, limit and projection. */
function mockFind(t, Model, rows) {
  const seen = { calls: 0 };
  t.mock.method(Model, 'find', (filter) => {
    seen.calls += 1;
    seen.filter = filter;
    const chain = {
      sort: (arg) => ((seen.sort = arg), chain),
      limit: (arg) => ((seen.limit = arg), chain),
      select: (arg) => ((seen.select = arg), chain),
      lean: async () => rows,
    };
    return chain;
  });
  return seen;
}

const feedbackDoc = (n, extra = {}) => ({
  _id: `fb${n}`,
  category: 'idea',
  message: `Feedback number ${n}`,
  name: 'Asha Kumar Patil',
  email: 'asha@example.com', // present on purpose: the route must never forward it
  status: 'replied',
  repliedBy: 'admin-user',
  createdAt: new Date(`2026-10-0${n}T10:00:00Z`),
  publishedAt: new Date(`2026-10-0${n}T12:00:00Z`),
  ...extra,
});

const questionDoc = (n, extra = {}) => ({
  _id: `q${n}`,
  question: 'My roll number is 23CE045, can I join?', // original: must never be forwarded
  publicQuestion: `Question number ${n}`,
  answer: `Answer ${n}`,
  answeredAt: new Date(`2026-10-0${n}T13:00:00Z`),
  createdAt: new Date(`2026-10-0${n}T11:00:00Z`),
  publishedAt: new Date(`2026-10-0${n}T14:00:00Z`),
  ...extra,
});

test('asks only for approved items, and re-checks consent for feedback on every read', async (t) => {
  const fb = mockFind(t, Feedback, []);
  const q = mockFind(t, Query, []);
  await withServer(t, async (base) => {
    assert.equal((await fetch(base)).status, 200);
  });
  assert.deepEqual(fb.filter, { published: true, consentPublic: true });
  assert.deepEqual(q.filter, { published: true, publicQuestion: { $ne: '' } });
  assert.deepEqual(fb.sort, { publishedAt: -1 });
  assert.equal(fb.limit, 11, 'default page of 10, plus one row to learn whether there is another page');
});

test('asks the database for named fields only (an explicit projection)', async (t) => {
  const fb = mockFind(t, Feedback, []);
  const q = mockFind(t, Query, []);
  await withServer(t, async (base) => {
    await fetch(base);
  });
  assert.equal(fb.select, 'category about message name createdAt publishedAt reply repliedAt');
  assert.equal(q.select, 'publicQuestion answer answeredAt createdAt publishedAt');
  for (const field of ['email', 'status', 'repliedBy', 'answeredBy', 'consentPublic']) {
    assert.ok(!fb.select.split(' ').includes(field) && !q.select.split(' ').includes(field), `${field} is never selected`);
  }
});

test('returns merged items newest-approved first, with replies, and never leaks private fields', async (t) => {
  mockFind(t, Feedback, [feedbackDoc(1, { reply: 'Thanks, noted!', repliedAt: new Date('2026-10-02T09:00:00Z') }), feedbackDoc(3)]);
  mockFind(t, Query, [questionDoc(2)]);
  await withServer(t, async (base) => {
    const response = await fetch(base);
    const text = await response.text();
    const body = JSON.parse(text);

    assert.equal(response.status, 200);
    assert.deepEqual(
      body.items.map((item) => item.id),
      ['q2', 'fb3', 'fb1'].sort((a, b) => ({ q2: 2, fb3: 3, fb1: 1 })[b] - ({ q2: 2, fb3: 3, fb1: 1 })[a]),
      'sorted by when each was approved, across both kinds'
    );
    assert.deepEqual(body.items[0], {
      id: 'fb3',
      kind: 'feedback',
      category: 'idea',
      about: null,
      text: 'Feedback number 3',
      author: 'Asha P.',
      at: '2026-10-03T10:00:00.000Z',
      reply: null,
    });
    const withReply = body.items.find((item) => item.id === 'fb1');
    assert.deepEqual(withReply.reply, { text: 'Thanks, noted!', at: '2026-10-02T09:00:00.000Z' });
    const question = body.items.find((item) => item.kind === 'question');
    assert.equal(question.text, 'Question number 2');
    assert.equal(question.author, 'A visitor');

    for (const secret of ['asha@example.com', 'Kumar', 'Patil', '23CE045', 'admin-user', 'repliedBy', '"status"', '_id', 'consentPublic']) {
      assert.ok(!text.includes(secret), `"${secret}" must not appear in the public response`);
    }
  });
});

test('paging: a full page reports hasMore and a cursor; the cursor becomes a "before" filter', async (t) => {
  const fb = mockFind(t, Feedback, [feedbackDoc(5), feedbackDoc(4), feedbackDoc(3)]);
  mockFind(t, Query, []);
  await withServer(t, async (base) => {
    const first = await (await fetch(`${base}?limit=2`)).json();
    assert.equal(first.items.length, 2);
    assert.equal(first.hasMore, true, 'a third row came back, so there is another page');
    assert.equal(first.next, '2026-10-04T12:00:00.000Z', 'the cursor is the last returned item’s approval time');
    assert.equal(fb.limit, 3);

    await fetch(`${base}?limit=2&before=${encodeURIComponent(first.next)}`);
    assert.deepEqual(fb.filter.publishedAt, { $lt: new Date('2026-10-04T12:00:00.000Z') });
  });
});

test('the last page has hasMore false and next null when empty', async (t) => {
  mockFind(t, Feedback, [feedbackDoc(1)]);
  mockFind(t, Query, []);
  await withServer(t, async (base) => {
    const body = await (await fetch(base)).json();
    assert.equal(body.hasMore, false);
    assert.equal(body.items.length, 1);
  });

  t.mock.restoreAll();
  mockFind(t, Feedback, []);
  mockFind(t, Query, []);
  await withServer(t, async (base) => {
    assert.deepEqual(await (await fetch(base)).json(), { items: [], hasMore: false, next: null });
  });
});

test('kind=feedback and kind=question each query only their own collection', async (t) => {
  const fb = mockFind(t, Feedback, [feedbackDoc(1)]);
  const q = mockFind(t, Query, [questionDoc(2)]);
  await withServer(t, async (base) => {
    const onlyFeedback = await (await fetch(`${base}?kind=feedback`)).json();
    assert.deepEqual(onlyFeedback.items.map((i) => i.kind), ['feedback']);
    assert.equal(q.calls, 0);

    const onlyQuestions = await (await fetch(`${base}?kind=question`)).json();
    assert.deepEqual(onlyQuestions.items.map((i) => i.kind), ['question']);
    assert.equal(fb.calls, 1, 'still just the one call from the first request');
  });
});

test('the page size is capped, and bad parameters are refused before any database call', async (t) => {
  const fb = mockFind(t, Feedback, []);
  mockFind(t, Query, []);
  await withServer(t, async (base) => {
    assert.equal((await fetch(`${base}?limit=100000`)).status, 200);
    assert.equal(fb.limit, 21, 'limit is capped at 20 (+1)');

    const callsBefore = fb.calls;
    for (const query of ['kind=everything', 'kind=a&kind=b', 'limit=0', 'limit=-3', 'limit=abc', 'limit=2&limit=3', 'before=not-a-date', 'before=a&before=b']) {
      const response = await fetch(`${base}?${query}`);
      assert.equal(response.status, 400, query);
    }
    assert.equal(fb.calls, callsBefore, 'nothing reached the database');
  });
});

test('query-string tricks cannot inject database operators (default parser: ignored)', async (t) => {
  // Express 5 does not build nested objects from "a[$gt]=1" by default, so these
  // are just unknown keys: the request is answered as if they were absent and
  // the database filter carries nothing from the query string.
  const fb = mockFind(t, Feedback, []);
  mockFind(t, Query, []);
  await withServer(t, async (base) => {
    const response = await fetch(`${base}?before[$gt]=2000-01-01&kind[$ne]=x`);
    assert.equal(response.status, 200);
    assert.deepEqual(fb.filter, { published: true, consentPublic: true });
  });
});

test('query-string tricks cannot inject database operators (nested parser: refused)', async (t) => {
  // Defence in depth: should the app ever switch to the nested parser, the type
  // checks in the route turn the same input into a 400 before any database call.
  const fb = mockFind(t, Feedback, []);
  mockFind(t, Query, []);
  await withServer(
    t,
    async (base) => {
      assert.equal((await fetch(`${base}?before[$gt]=2000-01-01`)).status, 400);
      assert.equal((await fetch(`${base}?kind[$ne]=x`)).status, 400);
      assert.equal((await fetch(`${base}?limit[$gt]=1`)).status, 400);
      assert.equal(fb.calls, 0);
    },
    { extendedQueryParser: true }
  );
});

test('responses may be cached briefly, and a database failure gives a generic 500', async (t) => {
  mockFind(t, Feedback, []);
  mockFind(t, Query, []);
  await withServer(t, async (base) => {
    assert.equal((await fetch(base)).headers.get('cache-control'), 'public, max-age=30');
  });

  t.mock.restoreAll();
  t.mock.method(Feedback, 'find', () => {
    throw new Error('connection string mongodb://user:secret@host failed');
  });
  t.mock.method(Query, 'find', () => ({ sort: () => ({ limit: () => ({ select: () => ({ lean: async () => [] }) }) }) }));
  t.mock.method(console, 'error', () => {});
  await withServer(t, async (base) => {
    const response = await fetch(base);
    const text = await response.text();
    assert.equal(response.status, 500);
    assert.doesNotMatch(text, /mongodb|secret/i);
  });
});
