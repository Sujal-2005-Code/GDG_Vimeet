/**
 * Admin-only client for the feedback inbox. Same cookie-credentialed,
 * same-origin pattern as services/adminQueries.js.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const request = async (path, options, failure) => {
  const response = await fetch(`${API_BASE_URL}/api/admin/feedback${path}`, { credentials: 'include', ...options });
  if (!response.ok) {
    // The server explains refusals in plain words (e.g. "did not agree to public display"): pass that on.
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.error || failure);
    error.status = response.status;
    throw error;
  }
  return await response.json();
};

const patchJson = (id, body, failure) =>
  request(`/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, failure);

export const getFeedback = () => request('', {}, 'Failed to fetch feedback');

export const updateFeedbackStatus = (id, status) => patchJson(id, { status }, 'Failed to update feedback');

/** `patch` may hold `reply` (public reply text) and/or `published` (true/false); the server checks both. */
export const updateFeedback = (id, patch) => patchJson(id, patch, 'Could not save. Please try again.');

export const deleteFeedback = (id) => request(`/${id}`, { method: 'DELETE' }, 'Failed to delete feedback');

// --- Unread count for the sidebar badge ---------------------------------------
// Fetched once when the admin area loads (never polled) and kept in step by the
// inbox page, which knows the exact number whenever it loads or changes a message.
let newCount = null;
let inflight = null;
const listeners = new Set();

export const getCachedFeedbackNewCount = () => newCount;

export const setFeedbackNewCount = (count) => {
  newCount = count;
  listeners.forEach((listener) => listener(count));
};

export const onFeedbackNewCount = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** One request at a time, even when the badge is mounted twice (desktop sidebar and mobile drawer). */
export const loadFeedbackNewCount = () => {
  inflight ??= request('/summary', {}, 'Failed to fetch the feedback summary')
    .then(({ new: count }) => {
      setFeedbackNewCount(count);
      return count;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
};
