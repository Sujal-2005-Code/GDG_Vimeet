// Text cleaning shared by the feedback and Q&A code. Everything a visitor or an
// admin types passes through here before it is stored or shown.

// Control characters have no place in feedback (tab and newline are handled
// separately). Removing them also keeps a stored value from carrying a line
// break into an email header if it is ever used in one.
const CONTROL = new RegExp('[\x00-\x08\x0B\x0C\x0E-\x1F\x7F' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');

/** Control characters removed; everything else untouched. */
const stripControl = (value) => value.replace(CONTROL, '');

/** One line: control characters removed, runs of whitespace collapsed, trimmed. */
const oneLine = (value) => stripControl(value).replace(/\s+/g, ' ').trim();

/** Several lines: control characters removed, line breaks normalised, no more than one blank line in a row. */
const multiline = (value) =>
  stripControl(value)
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

module.exports = { stripControl, oneLine, multiline };
