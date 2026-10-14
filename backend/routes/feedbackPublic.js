const express = require('express');

const Feedback = require('../models/Feedback');
const Query = require('../models/Query');
const { toPublicItem } = require('../utils/publicBoard');

const router = express.Router();

const KINDS = ['all', 'feedback', 'question'];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 20;

// GET /api/feedback/public — what the Feedback page shows: messages and
// questions an admin approved, newest approval first, with the team's reply.
//
//   ?kind=all|feedback|question   (default all)
//   ?limit=1..20                  (default 10)
//   ?before=<ISO date>            the `next` value of the previous page
//
// No login, and deliberately no per-IP rate limit: behind the Vercel rewrite
// every visitor may share one address, and a shared bucket would lock everyone
// out of a plain page. It is bounded instead: a hard page size, indexed reads,
// a short cache, and only approved items.
router.get('/', async (req, res) => {
  const kind = req.query.kind === undefined ? 'all' : req.query.kind;
  if (typeof kind !== 'string' || !KINDS.includes(kind)) {
    return res.status(400).json({ error: `kind must be one of: ${KINDS.join(', ')}` });
  }

  let limit = DEFAULT_LIMIT;
  if (req.query.limit !== undefined) {
    const parsed = typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : NaN;
    if (!Number.isInteger(parsed) || parsed < 1) return res.status(400).json({ error: 'limit must be a positive whole number.' });
    limit = Math.min(parsed, MAX_LIMIT);
  }

  let before = null;
  if (req.query.before !== undefined) {
    before = typeof req.query.before === 'string' ? new Date(req.query.before) : new Date(NaN);
    if (Number.isNaN(before.getTime())) return res.status(400).json({ error: 'before must be a date.' });
  }

  const range = before ? { publishedAt: { $lt: before } } : {};
  // Each source returns one extra row, which is how "is there another page?" is known.
  const take = (Model, extra, fields) =>
    Model.find({ published: true, ...extra, ...range })
      .sort({ publishedAt: -1 })
      .limit(limit + 1)
      .select(fields)
      .lean();

  try {
    const [feedbackDocs, questionDocs] = await Promise.all([
      kind === 'question'
        ? []
        : // consentPublic is checked again on every read: even a document published by mistake never shows without it.
          take(Feedback, { consentPublic: true }, 'category about message name createdAt publishedAt reply repliedAt'),
      kind === 'feedback' ? [] : take(Query, { publicQuestion: { $ne: '' } }, 'publicQuestion answer answeredAt createdAt publishedAt'),
    ]);

    const rows = [
      ...feedbackDocs.map((doc) => ({ publishedAt: doc.publishedAt, item: toPublicItem('feedback', doc) })),
      ...questionDocs.map((doc) => ({ publishedAt: doc.publishedAt, item: toPublicItem('question', doc) })),
    ].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

    const page = rows.slice(0, limit);
    res.set('Cache-Control', 'public, max-age=30');
    res.json({
      items: page.map((row) => row.item),
      hasMore: rows.length > limit,
      next: page.length ? new Date(page[page.length - 1].publishedAt).toISOString() : null,
    });
  } catch (err) {
    console.error('Failed to load the public feedback board:', err);
    res.status(500).json({ error: 'Could not load shared feedback right now.' });
  }
});

module.exports = router;
