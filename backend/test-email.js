const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const { sendEmailMessage } = require('./utils/email');

test('sendEmailMessage sends through a mocked Brevo HTTP request', async (t) => {
  const previousApiKey = process.env.BREVO_API_KEY;
  const previousSender = process.env.EMAIL_USER;
  const originalPost = axios.post;
  const requests = [];

  process.env.BREVO_API_KEY = 'test-api-key';
  process.env.EMAIL_USER = 'sender@example.test';
  axios.post = async (...args) => {
    requests.push(args);
    return { data: { messageId: 'mock-message-id' } };
  };

  t.after(() => {
    axios.post = originalPost;
    if (previousApiKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = previousApiKey;
    if (previousSender === undefined) delete process.env.EMAIL_USER;
    else process.env.EMAIL_USER = previousSender;
  });

  const result = await sendEmailMessage(
    'recipient@example.test',
    'Test Email',
    '<p>This request is mocked.</p>'
  );

  assert.equal(result.messageId, 'mock-message-id');
  assert.equal(requests.length, 1);
  assert.equal(requests[0][0], 'https://api.brevo.com/v3/smtp/email');
  assert.equal(requests[0][1].to[0].email, 'recipient@example.test');
  assert.equal(requests[0][2].headers['api-key'], 'test-api-key');
});
