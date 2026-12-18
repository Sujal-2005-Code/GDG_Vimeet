const test = require('node:test');
const assert = require('node:assert/strict');
const { getMongoUri } = require('./mongoConnection');

test('requires a MongoDB URI', () => {
  assert.throws(
    () => getMongoUri({}),
    /MONGODB_URI is required/
  );
});

test('accepts a MongoDB Atlas URI with encoded credentials', () => {
  const uri = 'mongodb+srv://user:p%40ss%23word@cluster.example.mongodb.net/gdg_vimeet';
  assert.equal(getMongoUri({ MONGODB_URI: uri }), uri);
});

test('rejects malformed or non-MongoDB URIs with an actionable message', () => {
  for (const uri of [
    'https://example.com/database',
    'mongodb+srv://user:p%ZZ@cluster.example.mongodb.net/gdg_vimeet',
    'mongodb+srv://user:pa#ss@cluster.example.mongodb.net/gdg_vimeet',
  ]) {
    assert.throws(
      () => getMongoUri({ MONGODB_URI: uri }),
      /MONGODB_URI is malformed.*URL-encode reserved characters/
    );
  }
});
