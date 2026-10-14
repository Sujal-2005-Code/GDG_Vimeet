// Turns feedback items into a CSV that opens correctly in Excel and Google Sheets.
//
// Spreadsheet formula injection: a cell that starts with = + - @ (or a tab or
// carriage return) can be run as a formula when the file is opened. Visitors
// write this text, so such cells get a leading apostrophe, which makes the
// spreadsheet show them as plain text.

const COLUMNS = ['Received (UTC)', 'Category', 'About', 'Status', 'Name', 'Email', 'Message', 'OK to show publicly', 'On the website', 'Public reply'];
const FORMULA_START = /^[=+\-@\t\r]/;
const BOM = String.fromCharCode(0xfeff); // lets Excel read the file as UTF-8
const yesNo = (value) => (value ? 'yes' : 'no');

const cell = (value) => {
  const text = String(value ?? '');
  const safe = FORMULA_START.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** @param {Array} items feedback documents; @param {Object} categoryLabels category id -> readable label */
export const feedbackToCsv = (items, categoryLabels = {}) => {
  const rows = items.map((item) => [
    new Date(item.createdAt).toISOString(),
    categoryLabels[item.category] ?? item.category,
    item.about,
    item.status,
    item.name,
    item.email,
    item.message,
    yesNo(item.consentPublic),
    yesNo(item.published),
    item.reply,
  ]);
  return `${BOM}${[COLUMNS, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
};

/** Starts a browser download of `text` as a file. */
export const downloadCsv = (filename, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
