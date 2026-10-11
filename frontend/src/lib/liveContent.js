/**
 * "Content changed" signal between the open tabs/windows of this site, so a
 * public page that is already open updates the moment an admin saves a change
 * in another tab — no manual refresh.
 *
 * It uses the browser's BroadcastChannel, so it reaches every tab of the same
 * browser profile and origin (the admin's own side-by-side windows). Other
 * visitors do not need it: their pages fetch fresh data when they load, and
 * `useLiveRefetch` also refreshes when a tab is brought back to the front.
 * Where BroadcastChannel is missing this quietly does nothing.
 */
const CHANNEL = 'gdg-content';
const supported = typeof BroadcastChannel !== 'undefined';

// One long-lived sender (a channel never delivers a message to itself).
let sender = null;

/** Tell other open tabs that `topic` ('team' | 'faculty') changed. */
export const notifyContentChanged = (topic) => {
  if (!supported) return;
  sender ??= new BroadcastChannel(CHANNEL);
  sender.postMessage({ topic });
};

/** Call `callback` when any of `topics` changes in another tab. Returns the unsubscribe function. */
export const onContentChanged = (topics, callback) => {
  if (!supported) return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event) => {
    if (topics.includes(event.data?.topic)) callback();
  };
  return () => channel.close();
};

/** True when two fetched payloads are identical, so a refetch with no change does not re-render. */
export const sameData = (a, b) => JSON.stringify(a) === JSON.stringify(b);
