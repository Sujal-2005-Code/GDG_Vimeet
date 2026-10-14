// A safety net for the admin: before a visitor's text goes on the public page,
// flag anything that looks like contact details. It only warns (it never blocks
// or changes anything); the admin decides. Deliberately narrow, so ordinary
// numbers such as dates or years do not trigger it.

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
// An Indian mobile number (10 digits starting 6-9, optional +91), or an international number written with a "+".
const PHONE = /(?:\+91[\s-]?)?\b[6-9]\d{9}\b|\+\d{1,3}[\s-]?\d[\d\s-]{7,}\d/;

/** @returns {string[]} what the text appears to contain, e.g. ['an email address', 'a phone number'] */
export const personalDetailsIn = (text) => {
  const found = [];
  if (EMAIL.test(text)) found.push('an email address');
  if (PHONE.test(text)) found.push('a phone number');
  return found;
};
