const test = require('node:test');
const assert = require('node:assert/strict');

const { stripControl, oneLine, multiline } = require('./cleanText');

test('stripControl removes control characters and line separators, keeps everything else', () => {
  assert.equal(stripControl('a\u0000b\u0007c\u007Fd'), 'abcd');
  assert.equal(stripControl('a b c'), 'abc');
  assert.equal(stripControl('tab\tand\nnewline stay'), 'tab\tand\nnewline stay');
  assert.equal(stripControl('नमस्ते 👋 café'), 'नमस्ते 👋 café');
});

test('oneLine collapses all whitespace (including line breaks) into single spaces', () => {
  assert.equal(oneLine('  Asha \n\t  Patil  '), 'Asha Patil');
  assert.equal(oneLine('a\r\nBcc: x@y.com'), 'a Bcc: x@y.com', 'a header-injection attempt becomes plain text on one line');
});

test('multiline keeps line breaks, normalises them, and allows at most one blank line in a row', () => {
  assert.equal(multiline('one\r\ntwo\rthree'), 'one\ntwo\nthree');
  assert.equal(multiline('a\n\n\n\n\nb'), 'a\n\nb');
  assert.equal(multiline('  \n hello \n  '), 'hello');
  assert.equal(multiline('x\u0000y'), 'xy');
});
