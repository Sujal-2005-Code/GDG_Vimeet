const mongoose = require('mongoose');

// Visitor feedback. Name and email are optional: an email is only stored when
// the visitor chose to give one so the team can reply. Never validated or
// written from req.body directly (see utils/validateFeedback.js).
//
// Nothing here is public by default. A message can appear on the website only
// when BOTH the visitor agreed (`consentPublic`) AND an admin published it
// (`published`); see routes/adminFeedback.js and routes/feedbackPublic.js.
const CATEGORIES = ['general', 'idea', 'problem', 'event', 'other'];
const STATUSES = ['new', 'read', 'replied', 'archived'];

const feedbackSchema = new mongoose.Schema(
  {
    category: { type: String, enum: CATEGORIES, default: 'general' },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    name: { type: String, trim: true, maxlength: 60, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
    // What the feedback is about, e.g. an event's title (from the link on an event page).
    about: { type: String, trim: true, maxlength: 80, default: '' },
    status: { type: String, enum: STATUSES, default: 'new' },

    // The visitor ticked "you may show this on the website".
    consentPublic: { type: Boolean, default: false },
    // An admin approved it for the public Feedback page.
    published: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
    // The team's public reply, shown under the message once it is published.
    reply: { type: String, trim: true, maxlength: 1000, default: '' },
    repliedAt: { type: Date, default: null },
    repliedBy: { type: String, default: '' }, // admin username; never sent to the public
  },
  { timestamps: true }
);

feedbackSchema.index({ createdAt: -1 });
feedbackSchema.index({ published: 1, publishedAt: -1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.STATUSES = STATUSES;
