// Same discipline as validateQuery.js / validateApplication.js: never spread
// req.body. This endpoint is public and unauthenticated, so the only fields
// that ever reach the database are the ones read and checked here.
const { multiline, oneLine } = require('./cleanText');

const CATEGORIES = ['general', 'idea', 'problem', 'event', 'other'];
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 2000;
const NAME_MAX = 60;
const EMAIL_MAX = 254;
const ABOUT_MAX = 80;

// Simple on purpose: one "@", no spaces, a dot in the domain. Anything fancier
// rejects real addresses; the team replies by hand, so a typo just bounces.
const EMAIL_RE = /^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[^\s@<>"',;:()[\]\\]+$/;

/**
 * @returns {{ error: string } | { spam: true } | { feedback: object }}
 * `spam` means the hidden "hp_check" field was filled in, which no person does;
 * the route pretends to succeed and stores nothing.
 */
function validateFeedback(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid request body.' };
  }

  if (typeof body.hp_check === 'string' && body.hp_check.trim()) return { spam: true };

  const message = typeof body.message === 'string' ? multiline(body.message) : '';
  if (!message) return { error: 'Please write your feedback.' };
  if (message.length < MESSAGE_MIN) return { error: `Please write a little more (at least ${MESSAGE_MIN} characters).` };
  if (message.length > MESSAGE_MAX) return { error: `Please keep your feedback under ${MESSAGE_MAX} characters.` };

  const category = CATEGORIES.includes(body.category) ? body.category : 'general';

  const name = typeof body.name === 'string' ? oneLine(body.name) : '';
  if (name.length > NAME_MAX) return { error: `Please keep your name under ${NAME_MAX} characters.` };

  const email = typeof body.email === 'string' ? oneLine(body.email).toLowerCase() : '';
  if (email && (email.length > EMAIL_MAX || !EMAIL_RE.test(email))) {
    return { error: 'That email address doesn’t look right. You can also leave it blank.' };
  }

  // Which event or page this is about. It arrives from a link, so a made-up
  // value is possible: it is plain text, length-capped, and an admin sees it
  // before anything is published.
  const about = typeof body.about === 'string' ? oneLine(body.about).slice(0, ABOUT_MAX) : '';

  // Opt-in only: the box is unticked by default, and only a real `true` counts.
  const consentPublic = body.consentPublic === true;

  return { feedback: { category, message, name, email, about, consentPublic } };
}

module.exports = { validateFeedback, CATEGORIES, MESSAGE_MIN, MESSAGE_MAX, NAME_MAX, EMAIL_MAX, ABOUT_MAX };
