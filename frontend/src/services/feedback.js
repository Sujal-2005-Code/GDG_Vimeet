/**
 * Public feedback client. Same relative-path, no-credentials rule as
 * services/queries.js: these are public, unauthenticated endpoints.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export const submitFeedback = async ({ category, message, name, email, about, consentPublic, hp_check }) => {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // `hp_check` is the hidden spam trap: people never fill it in.
      body: JSON.stringify({ category, message, name, email, about, consentPublic, hp_check }),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || "Couldn't send your feedback right now. Please try again later.");
    error.status = response.status;
    throw error;
  }

  return data;
};

/**
 * One page of what the team has approved for the public: feedback, questions
 * and the team's replies. `kind` is 'all' | 'feedback' | 'question'; `before`
 * is the `next` value of the previous page.
 * Resolves to { items, hasMore, next }.
 */
export const getPublicFeedback = async ({ kind = 'all', before, limit = 10 } = {}) => {
  const params = new URLSearchParams({ kind, limit: String(limit) });
  if (before) params.set('before', before);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/feedback/public?${params}`);
  } catch {
    throw new Error('Could not reach the server.');
  }
  if (!response.ok) throw new Error('Could not load shared feedback right now.');
  return await response.json();
};
