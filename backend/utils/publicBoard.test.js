const test = require('node:test');
const assert = require('node:assert/strict');

const { publicAuthor, toPublicItem } = require('./publicBoard');

test('publicAuthor shows a first name and a last initial, never the full name', () => {
  assert.equal(publicAuthor('Asha Kumar Patil'), 'Asha P.');
  assert.equal(publicAuthor('  asha   patil '), 'asha P.');
  assert.equal(publicAuthor('Asha'), 'Asha');
  assert.equal(publicAuthor('Ananya देशमुख'), 'Ananya द.');
});

test('publicAuthor falls back to "A visitor" and tolerates odd input', () => {
  for (const nothing of ['', '   ', undefined, null, 42, {}, ['Asha']]) {
    assert.equal(publicAuthor(nothing), 'A visitor', JSON.stringify(nothing));
  }
  assert.equal(publicAuthor('x'.repeat(200)).length, 30, 'a very long first name is cut');
});

const FEEDBACK_DOC = {
  _id: '507f1f77bcf86cd799439011',
  category: 'idea',
  message: 'Please add a dark mode.',
  name: 'Asha Kumar Patil',
  email: 'asha@example.com',
  about: 'Nirmaan Webathon',
  status: 'replied',
  consentPublic: true,
  published: true,
  reply: 'Good idea, thanks!',
  repliedAt: new Date('2026-10-15T09:00:00Z'),
  repliedBy: 'admin-user',
  createdAt: new Date('2026-10-14T10:00:00Z'),
  publishedAt: new Date('2026-10-15T09:30:00Z'),
};

test('a feedback item exposes only what is meant to be public', () => {
  const item = toPublicItem('feedback', FEEDBACK_DOC);
  assert.deepEqual(item, {
    id: '507f1f77bcf86cd799439011',
    kind: 'feedback',
    category: 'idea',
    about: 'Nirmaan Webathon',
    text: 'Please add a dark mode.',
    author: 'Asha P.',
    at: '2026-10-14T10:00:00.000Z',
    reply: { text: 'Good idea, thanks!', at: '2026-10-15T09:00:00.000Z' },
  });
  const json = JSON.stringify(item);
  for (const secret of ['asha@example.com', 'Kumar', 'Patil', 'admin-user', 'repliedBy', 'status', 'consentPublic']) {
    assert.ok(!json.includes(secret), `"${secret}" must not appear in a public item`);
  }
});

test('a feedback item without a reply or context has reply and about set to null', () => {
  const item = toPublicItem('feedback', { ...FEEDBACK_DOC, reply: '', repliedAt: null, about: '' });
  assert.equal(item.reply, null);
  assert.equal(item.about, null);
});

test('a question shows the admin-written wording, never the original, and is anonymous', () => {
  const item = toPublicItem('question', {
    _id: '507f1f77bcf86cd799439022',
    question: 'My roll no is 23CE045, can I join?',
    publicQuestion: 'Can first-year students join?',
    answer: 'Yes, all years can apply.',
    answeredAt: new Date('2026-10-15T10:00:00Z'),
    answeredBy: 'admin-user',
    createdAt: new Date('2026-10-14T12:00:00Z'),
    source: 'chat-no-answer',
    status: 'resolved',
  });
  assert.deepEqual(item, {
    id: '507f1f77bcf86cd799439022',
    kind: 'question',
    category: null,
    about: null,
    text: 'Can first-year students join?',
    author: 'A visitor',
    at: '2026-10-14T12:00:00.000Z',
    reply: { text: 'Yes, all years can apply.', at: '2026-10-15T10:00:00.000Z' },
  });
  const json = JSON.stringify(item);
  for (const secret of ['23CE045', 'admin-user', 'chat-no-answer', 'resolved']) {
    assert.ok(!json.includes(secret), `"${secret}" must not appear in a public question`);
  }
});
