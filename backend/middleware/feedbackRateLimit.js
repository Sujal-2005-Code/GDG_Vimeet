const { createRateLimiter } = require('./rateLimit');

// Same shape as queryRateLimit.js. A real visitor sends one or two; this only
// closes off scripted spam. The daily cap bounds how much a single network
// can ever add to the inbox.
const feedbackRateLimit = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  windowMax: 5,
  dayMax: 20,
  message: 'Too much feedback was sent from this network in a short time. Please wait a few minutes and try again.',
  dailyMessage: 'This network has reached today’s feedback limit. Please try again tomorrow.',
});

module.exports = { feedbackRateLimit };
