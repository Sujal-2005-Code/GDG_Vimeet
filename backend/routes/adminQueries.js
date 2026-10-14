const express = require('express');

const Query = require('../models/Query');
const { requireAdmin } = require('../middleware/adminAuth');
const { multiline } = require('../utils/cleanText');

const router = express.Router();

// Every route below is admin-only — mirrors the same requireAdmin guard used
// by /api/applications, reusing the project's one existing auth system.
router.use(requireAdmin);

const VALID_STATUSES = ['new', 'reviewing', 'resolved', 'dismissed'];
const QUESTION_MAX = 1000;
const QUESTION_MIN = 3;
const ANSWER_MAX = 1500;

// GET /api/admin/queries — newest first.
router.get('/', async (req, res) => {
  try {
    const queries = await Query.find().sort({ createdAt: -1 }).lean();
    res.json(queries);
  } catch (err) {
    console.error('Failed to list queries:', err);
    res.status(500).json({ error: 'Could not load queries.' });
  }
});

// PATCH /api/admin/queries/:id
//   { status }                               — status transitions (as before)
//   { publicQuestion, answer, published }    — the public Q&A: the anonymous wording
//                                              shown on the website, the team's answer,
//                                              and whether it is on the site
// Every field is checked here; the client cannot set any other field this way.
router.patch('/:id', async (req, res) => {
  const { status, publicQuestion, answer, published } = req.body || {};
  const touchesPublic = publicQuestion !== undefined || answer !== undefined || published !== undefined;

  // Status only: unchanged from before the public Q&A existed.
  if (!touchesPublic) {
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
    }

    try {
      const updated = await Query.findByIdAndUpdate(req.params.id, { status }, { new: true }).lean();
      if (!updated) {
        return res.status(404).json({ error: 'Query not found.' });
      }
      return res.json(updated);
    } catch (err) {
      if (err.name === 'CastError') {
        return res.status(400).json({ error: 'Invalid query id.' });
      }
      console.error('Failed to update query:', err);
      return res.status(500).json({ error: 'Could not update the query.' });
    }
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
  }

  let questionText;
  if (publicQuestion !== undefined) {
    if (typeof publicQuestion !== 'string') return res.status(400).json({ error: 'The question must be text.' });
    questionText = multiline(publicQuestion);
    if (questionText.length > QUESTION_MAX) return res.status(400).json({ error: `Please keep the question under ${QUESTION_MAX} characters.` });
    if (questionText && questionText.length < QUESTION_MIN) return res.status(400).json({ error: 'Please write the question out in full.' });
  }

  let answerText;
  if (answer !== undefined) {
    if (typeof answer !== 'string') return res.status(400).json({ error: 'The answer must be text.' });
    answerText = multiline(answer);
    if (answerText.length > ANSWER_MAX) return res.status(400).json({ error: `Please keep the answer under ${ANSWER_MAX} characters.` });
  }

  if (published !== undefined && typeof published !== 'boolean') {
    return res.status(400).json({ error: '"published" must be true or false.' });
  }

  try {
    const current = await Query.findById(req.params.id).select('status publicQuestion published publishedAt').lean();
    if (!current) return res.status(404).json({ error: 'Query not found.' });

    const update = {};
    if (status !== undefined) update.status = status;
    if (questionText !== undefined) update.publicQuestion = questionText;

    if (answerText !== undefined) {
      update.answer = answerText;
      update.answeredAt = answerText ? new Date() : null;
      update.answeredBy = answerText ? req.admin.username : '';
      // Answering a question that is still open resolves it, unless the admin chose a status.
      if (answerText && status === undefined && (current.status === 'new' || current.status === 'reviewing')) {
        update.status = 'resolved';
      }
    }

    const shownQuestion = questionText !== undefined ? questionText : current.publicQuestion || '';
    if (published === true) {
      // Only the admin-written wording is ever public, so it must exist first.
      if (shownQuestion.length < QUESTION_MIN) {
        return res.status(400).json({ error: 'Write the question as it should appear on the website before publishing.' });
      }
      update.published = true;
      update.publishedAt = current.publishedAt || new Date();
    } else if (published === false || (current.published && !shownQuestion)) {
      // Unpublishing, or emptying the wording of a published item (nothing left to show): take it down.
      update.published = false;
      update.publishedAt = null;
    }

    const updated = await Query.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
    if (!updated) return res.status(404).json({ error: 'Query not found.' });
    res.json(updated);
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid query id.' });
    }
    console.error('Failed to update query:', err);
    res.status(500).json({ error: 'Could not update the query.' });
  }
});

// DELETE /api/admin/queries/:id
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Query.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Query not found.' });
    }
    res.json({ success: true });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid query id.' });
    }
    console.error('Failed to delete query:', err);
    res.status(500).json({ error: 'Could not delete the query.' });
  }
});

module.exports = router;
