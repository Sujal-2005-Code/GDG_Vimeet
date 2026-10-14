const test = require('node:test');
const assert = require('node:assert/strict');

const { validateFeedback, MESSAGE_MIN, MESSAGE_MAX, NAME_MAX, ABOUT_MAX } = require('./validateFeedback');

const ok = (body) => {
  const result = validateFeedback(body);
  assert.equal(result.error, undefined, result.error);
  return result.feedback;
};

test('accepts a minimal submission: category defaults, nothing public, no email', () => {
  assert.deepEqual(ok({ message: 'The events page is great!' }), {
    category: 'general',
    message: 'The events page is great!',
    name: '',
    email: '',
    about: '',
    consentPublic: false,
  });
});

test('keeps a valid category, and falls back to "general" for an unknown one', () => {
  assert.equal(ok({ message: 'More workshops please', category: 'idea' }).category, 'idea');
  assert.equal(ok({ message: 'More workshops please', category: 'admin' }).category, 'general');
  assert.equal(ok({ message: 'More workshops please', category: { $ne: 1 } }).category, 'general');
});

test('only whitelisted fields are ever returned (no status, id, published or extras)', () => {
  const result = ok({ message: 'Looks good to me', status: 'replied', _id: 'x', role: 'admin', published: true, reply: 'hi', __proto__: { a: 1 } });
  assert.deepEqual(Object.keys(result).sort(), ['about', 'category', 'consentPublic', 'email', 'message', 'name']);
});

test('consent to public display is opt-in and only a real boolean true counts', () => {
  assert.equal(ok({ message: 'A fine message here', consentPublic: true }).consentPublic, true);
  for (const notConsent of [false, 'true', 'yes', 1, 'on', null, undefined, {}, [true]]) {
    assert.equal(ok({ message: 'A fine message here', consentPublic: notConsent }).consentPublic, false, `value ${JSON.stringify(notConsent)}`);
  }
});

test('about: optional plain text on one line, capped', () => {
  assert.equal(ok({ message: 'A fine message here', about: '  Nirmaan\n  Webathon ' }).about, 'Nirmaan Webathon');
  assert.equal(ok({ message: 'A fine message here', about: 'x'.repeat(ABOUT_MAX + 50) }).about.length, ABOUT_MAX);
  assert.equal(ok({ message: 'A fine message here', about: { a: 1 } }).about, '');
});

test('message: required, trimmed, and bounded', () => {
  assert.match(validateFeedback({}).error, /write your feedback/i);
  assert.match(validateFeedback({ message: '   ' }).error, /write your feedback/i);
  assert.match(validateFeedback({ message: 'too short' }).error, /at least/i);
  assert.equal(validateFeedback({ message: 'x'.repeat(MESSAGE_MIN - 1) }).error !== undefined, true);
  assert.equal(ok({ message: ' '.repeat(5) + 'x'.repeat(MESSAGE_MIN) + ' '.repeat(5) }).message, 'x'.repeat(MESSAGE_MIN));
  assert.match(validateFeedback({ message: 'x'.repeat(MESSAGE_MAX + 1) }).error, /under/i);
  assert.equal(ok({ message: 'x'.repeat(MESSAGE_MAX) }).message.length, MESSAGE_MAX);
});

test('message: newlines are kept, control characters are removed, long blank runs shrink', () => {
  assert.equal(ok({ message: 'line one\nline two\u0000\u0007 done' }).message, 'line one\nline two done');
  assert.equal(ok({ message: 'first paragraph here\n\n\n\n\nsecond paragraph' }).message, 'first paragraph here\n\nsecond paragraph');
});

test('non-string values are treated as missing, never coerced', () => {
  assert.match(validateFeedback({ message: 12345678901 }).error, /write your feedback/i);
  assert.match(validateFeedback({ message: ['a long enough message'] }).error, /write your feedback/i);
  assert.equal(ok({ message: 'A fine message here', name: { a: 1 }, email: 42 }).name, '');
  assert.equal(ok({ message: 'A fine message here', name: { a: 1 }, email: 42 }).email, '');
});

test('name: optional, collapsed to one line, bounded', () => {
  assert.equal(ok({ message: 'A fine message here', name: '  Asha   K\nPatil ' }).name, 'Asha K Patil');
  assert.match(validateFeedback({ message: 'A fine message here', name: 'n'.repeat(NAME_MAX + 1) }).error, /name/i);
});

test('email: optional; valid ones are lower-cased; bad ones are refused', () => {
  assert.equal(ok({ message: 'A fine message here', email: ' Asha@Example.COM ' }).email, 'asha@example.com');
  assert.equal(ok({ message: 'A fine message here', email: '' }).email, '');
  for (const bad of ['not-an-email', 'a@b', 'a b@c.com', 'a@b.com, c@d.com', '<x>@y.com', 'a@b.com\nBcc: evil@x.com', `${'a'.repeat(250)}@b.com`]) {
    assert.match(validateFeedback({ message: 'A fine message here', email: bad }).error ?? '', /email/i, `should refuse ${JSON.stringify(bad)}`);
  }
});

test('a filled honeypot ("hp_check") is reported as spam and nothing else', () => {
  assert.deepEqual(validateFeedback({ message: 'Buy cheap pills now please', hp_check: 'ACME' }), { spam: true });
  assert.equal(ok({ message: 'A fine message here', hp_check: '   ' }).message, 'A fine message here');
});

test('rejects a missing, non-object or array body', () => {
  for (const body of [undefined, null, 'text', 7, [], [{ message: 'A fine message here' }]]) {
    assert.match(validateFeedback(body).error, /invalid request body/i);
  }
});
