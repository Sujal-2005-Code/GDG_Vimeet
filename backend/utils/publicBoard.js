// What the public may see of feedback and questions, in one place.
//
// Everything on the public board is opt-in AND approved by an admin; this file
// decides what an approved item looks like to a visitor. It builds each item
// from an explicit list of fields, so nothing else on a stored document
// (email, full name, status, who replied) can ever leak by accident.
const { oneLine } = require('./cleanText');

/** "Asha Kumar Patil" -> "Asha P."; one name stays as it is; no name -> "A visitor". Never the full surname. */
function publicAuthor(name) {
  const words = oneLine(typeof name === 'string' ? name : '').split(' ').filter(Boolean);
  if (words.length === 0) return 'A visitor';
  const first = Array.from(words[0]).slice(0, 30).join('');
  const initial = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
}

const iso = (value) => (value ? new Date(value).toISOString() : null);

/** @param {'feedback'|'question'} kind, @param doc a (lean) stored document */
function toPublicItem(kind, doc) {
  if (kind === 'question') {
    return {
      id: String(doc._id),
      kind: 'question',
      category: null,
      about: null,
      text: doc.publicQuestion,
      author: 'A visitor',
      at: iso(doc.createdAt),
      reply: doc.answer ? { text: doc.answer, at: iso(doc.answeredAt) } : null,
    };
  }
  return {
    id: String(doc._id),
    kind: 'feedback',
    category: doc.category,
    about: doc.about || null,
    text: doc.message,
    author: publicAuthor(doc.name),
    at: iso(doc.createdAt),
    reply: doc.reply ? { text: doc.reply, at: iso(doc.repliedAt) } : null,
  };
}

module.exports = { publicAuthor, toPublicItem };
