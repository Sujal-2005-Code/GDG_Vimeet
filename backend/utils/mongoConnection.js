function getMongoUri(env = process.env) {
  const uri = typeof env.MONGODB_URI === 'string' ? env.MONGODB_URI.trim() : '';

  if (!uri) {
    throw new Error('MONGODB_URI is required. Add your MongoDB Atlas connection string to the backend environment.');
  }

  try {
    const parsed = new URL(uri);
    if (
      !['mongodb:', 'mongodb+srv:'].includes(parsed.protocol)
      || !parsed.hostname
      || parsed.hash
      || uri.includes('#')
    ) {
      throw new Error('Invalid MongoDB URI');
    }

    decodeURIComponent(parsed.username);
    decodeURIComponent(parsed.password);
  } catch {
    throw new Error(
      'MONGODB_URI is malformed. Use a mongodb:// or mongodb+srv:// URI and URL-encode reserved characters in the username or password (for example, @ as %40 and # as %23).'
    );
  }

  return uri;
}

module.exports = { getMongoUri };
