const express = require('express');

const Feedback = require('../models/Feedback');
const { validateFeedback } = require('../utils/validateFeedback');
const { feedbackRateLimit } = require('../middleware/feedbackRateLimit');

const router = express.Router();

const THANKS = 'Thank you! Your feedback has been sent to the team.';

// POST /api/feedback — public. No admin field is ever accepted from the
// client: status is always server-set to 'new'. Sends no email; the team reads
// feedback in the admin inbox (/admin/feedback).
router.post('/', feedbackRateLimit, async (req, res) => {
  const { error, spam, feedback } = validateFeedback(req.body);
  if (error) {
    return res.status(400).json({ error });
  }
  // A bot filled the hidden field: answer exactly like a success, store nothing.
  if (spam) {
    return res.status(201).json({ success: true, message: THANKS });
  }

  try {
    await Feedback.create(feedback);
    res.status(201).json({ success: true, message: THANKS });
  } catch (err) {
    console.error('Failed to save feedback:', err);
    res.status(500).json({ error: "Couldn't send your feedback right now. Please try again later." });
  }
});

module.exports = router;
