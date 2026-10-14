const mongoose = require('mongoose');

// Deliberately minimal: no name, email, or any identifying field is
// collected by default (see utils/validateQuery.js) — a query is a question
// text plus enough metadata for the admin inbox to triage it.
const querySchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['new', 'reviewing', 'resolved', 'dismissed'], default: 'new' },
    // Where the question came from — lets the admin inbox distinguish a
    // direct submission from a chatbot handoff without a second collection.
    source: {
      type: String,
      enum: ['manual', 'chat-unavailable', 'chat-no-answer', 'faq-feedback'],
      default: 'manual',
    },

    // Public Q&A. Nothing here is visible to visitors unless an admin sets
    // `published`. `publicQuestion` is the admin-edited, anonymous wording that
    // is shown instead of `question` (which may contain personal details); the
    // original is never sent to the public.
    publicQuestion: { type: String, trim: true, maxlength: 1000, default: '' },
    answer: { type: String, trim: true, maxlength: 1500, default: '' },
    answeredAt: { type: Date, default: null },
    answeredBy: { type: String, default: '' }, // admin username; never sent to the public
    published: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

querySchema.index({ published: 1, publishedAt: -1 });

module.exports = mongoose.model('Query', querySchema);
