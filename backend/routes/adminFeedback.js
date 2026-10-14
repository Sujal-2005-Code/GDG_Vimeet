const express = require('express');

const Feedback = require('../models/Feedback');
const { requireAdmin } = require('../middleware/adminAuth');
const { multiline } = require('../utils/cleanText');

const router = express.Router();

// Every route below is admin-only: the same requireAdmin guard as the queries
// inbox. Feedback includes optional email addresses, so none of it is public.
router.use(requireAdmin);

const VALID_STATUSES = ['new', 'read', 'replied', 'archived'];
const LIST_LIMIT = 500;
const REPLY_MAX = 1000;

// GET /api/admin/feedback — newest first.
router.get('/', async (req, res) => {
  try {
    const items = await Feedback.find().sort({ createdAt: -1 }).limit(LIST_LIMIT).lean();
    res.json(items);
  } catch (err) {
    console.error('Failed to list feedback:', err);
    res.status(500).json({ error: 'Could not load feedback.' });
  }
});

// GET /api/admin/feedback/summary — how many messages are unread, for the sidebar badge.
// A count only (no messages are loaded), so it is cheap to call once per admin visit.
router.get('/summary', async (req, res) => {
  try {
    res.json({ new: await Feedback.countDocuments({ status: 'new' }) });
  } catch (err) {
    console.error('Failed to count feedback:', err);
    res.status(500).json({ error: 'Could not load the feedback summary.' });
  }
});

// PATCH /api/admin/feedback/:id — only three things can change, each checked
// here: `status`, the public `reply`, and whether the message is `published`
// on the website. The client cannot write any other field this way.
router.patch('/:id', async (req, res) => {
  const { status, reply, published } = req.body || {};
  const update = {};

  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
    }
    update.status = status;
  }

  let replyText;
  if (reply !== undefined) {
    if (typeof reply !== 'string') return res.status(400).json({ error: 'The reply must be text.' });
    replyText = multiline(reply);
    if (replyText.length > REPLY_MAX) return res.status(400).json({ error: `Please keep the reply under ${REPLY_MAX} characters.` });
  }

  if (published !== undefined && typeof published !== 'boolean') {
    return res.status(400).json({ error: '"published" must be true or false.' });
  }

  if (Object.keys(update).length === 0 && replyText === undefined && published === undefined) {
    return res.status(400).json({ error: 'Send a status, a reply, or published true/false.' });
  }

  try {
    // Replying and publishing depend on the stored message (its consent, its
    // status), so those two read it first. A status-only change does not.
    if (replyText !== undefined || published !== undefined) {
      const current = await Feedback.findById(req.params.id).select('status consentPublic publishedAt').lean();
      if (!current) return res.status(404).json({ error: 'Feedback not found.' });

      if (replyText !== undefined) {
        update.reply = replyText;
        update.repliedAt = replyText ? new Date() : null;
        update.repliedBy = replyText ? req.admin.username : '';
        // Answering a message that is still waiting counts as replied, unless the admin chose a status.
        if (replyText && status === undefined && (current.status === 'new' || current.status === 'read')) {
          update.status = 'replied';
        }
      }

      if (published === true) {
        // The visitor's choice is checked here on the server, not just hidden in the page.
        if (current.consentPublic !== true) {
          return res.status(409).json({ error: 'This visitor did not agree to public display, so it cannot be published.' });
        }
        update.published = true;
        update.publishedAt = current.publishedAt || new Date();
      } else if (published === false) {
        update.published = false;
        update.publishedAt = null;
      }
    }

    const updated = await Feedback.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
    if (!updated) {
      return res.status(404).json({ error: 'Feedback not found.' });
    }
    res.json(updated);
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid feedback id.' });
    }
    console.error('Failed to update feedback:', err);
    res.status(500).json({ error: 'Could not update the feedback.' });
  }
});

// DELETE /api/admin/feedback/:id — also how an email address is erased on request.
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Feedback.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Feedback not found.' });
    }
    res.json({ success: true });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid feedback id.' });
    }
    console.error('Failed to delete feedback:', err);
    res.status(500).json({ error: 'Could not delete the feedback.' });
  }
});

module.exports = router;
