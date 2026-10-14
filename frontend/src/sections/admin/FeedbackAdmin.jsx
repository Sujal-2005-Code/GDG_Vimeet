import { useEffect, useState } from 'react';
import { downloadCsv, feedbackToCsv } from '../../lib/feedbackCsv';
import { deleteFeedback, getFeedback, setFeedbackNewCount, updateFeedback, updateFeedbackStatus } from '../../services/adminFeedback';
import PublishPanel from './PublishPanel';

const CATEGORY_LABELS = {
  general: 'General',
  idea: 'Idea',
  problem: 'Problem',
  event: 'Event',
  other: 'Other',
};

const STATUS_STYLES = {
  new: 'bg-primary-tint border-primary/40 text-primary-strong',
  read: 'bg-surface border-line-strong text-ink',
  replied: 'bg-success-tint border-success/40 text-success',
  archived: 'bg-surface border-line-strong text-ink-2',
};

// "Inbox" is everything not archived, so finished items never pile up in the way.
const FILTERS = [
  { key: 'inbox', label: 'Inbox', test: (item) => item.status !== 'archived' },
  { key: 'new', label: 'New', test: (item) => item.status === 'new' },
  { key: 'replied', label: 'Replied', test: (item) => item.status === 'replied' },
  { key: 'archived', label: 'Archived', test: (item) => item.status === 'archived' },
];

/** A ready-to-send reply in the admin's own mail app. Nothing is sent by this site. */
const replyLink = (item) => {
  const quote = item.message.length > 300 ? `${item.message.slice(0, 300)}…` : item.message;
  const body = `Hi ${item.name || 'there'},\n\nThank you for your feedback to GDG ViMEET:\n\n> ${quote.replace(/\n/g, '\n> ')}\n\n`;
  return `mailto:${item.email}?subject=${encodeURIComponent('Re: your feedback to GDG ViMEET')}&body=${encodeURIComponent(body)}`;
};

const smallButton =
  'text-xs font-medium px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-2 border border-line text-ink transition disabled:opacity-50';

const FeedbackAdmin = () => {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('inbox');
  const [category, setCategory] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setItems(await getFeedback());
      setLoaded(true);
    } catch (err) {
      setError(
        err.status === 401 || err.status === 403
          ? 'Your admin session has expired. Please sign in again.'
          : 'Could not load feedback. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Keep the sidebar badge exact. Only after a successful load: a failed one
  // leaves `items` empty, which must not make the badge claim "0 new".
  const newCount = items.filter((i) => i.status === 'new').length;
  useEffect(() => {
    if (loaded) setFeedbackNewCount(newCount);
  }, [loaded, newCount]);

  const replaceItem = (updated) => setItems((current) => current.map((i) => (i._id === updated._id ? updated : i)));

  const setStatus = async (item, status) => {
    setBusyId(item._id);
    try {
      replaceItem(await updateFeedbackStatus(item._id, status));
    } catch {
      setError('Could not update this item. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  // Used by the reply/publish editor, which shows the server's own message when a save is refused.
  const savePublic = async (item, patch) => {
    replaceItem(await updateFeedback(item._id, patch));
  };

  const remove = async (id) => {
    setBusyId(id);
    try {
      await deleteFeedback(id);
      setItems((current) => current.filter((i) => i._id !== id));
      setConfirmDeleteId(null);
    } catch {
      setError('Could not delete this item. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  // The category narrows everything (tab counts included); the tab then picks a status.
  const inCategory = items.filter((i) => category === 'all' || i.category === category);
  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const visible = inCategory.filter(active.test);

  const exportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`feedback-${stamp}.csv`, feedbackToCsv(visible, CATEGORY_LABELS));
  };

  return (
    <div>
      <div className="mb-6">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink">Feedback</h1>
          {newCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-primary-tint border border-primary/40 text-primary-strong text-xs font-semibold">
              {newCount} New
            </span>
          )}
        </div>
        <p className="text-sm text-ink-2 mt-1">
          Messages from the public feedback form (/feedback). To reply privately, use “Reply by email” on a message that has an address, which opens your own mail app.
          Use “Public reply…” to write a reply, or to show a message on the website; only messages whose sender agreed can be shown.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Filter feedback by status" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const count = inCategory.filter(f.test).length;
            const selected = f.key === filter;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setFilter(f.key)}
                className={`min-h-9 rounded-full border px-4 text-sm font-medium transition ${
                  selected ? 'border-primary bg-primary-tint text-primary-strong' : 'border-line bg-surface text-ink hover:bg-surface-2'
                }`}
              >
                {f.label} <span className="text-ink-2">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <label htmlFor="feedback-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="feedback-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="min-h-9 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
          >
            <option value="all">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportCsv}
            disabled={visible.length === 0}
            title="Download the messages shown below as a spreadsheet file"
            className={`${smallButton} min-h-9`}
          >
            Download CSV ({visible.length})
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-6 flex items-start justify-between gap-4 p-4 rounded-xl border border-danger/30 bg-danger-tint">
          <p className="text-danger text-sm">{error}</p>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error" className="shrink-0 text-ink-2 hover:text-ink transition">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-16 rounded-2xl border border-line bg-surface">
          <span className="inline-block size-6 rounded-full border-2 border-line-strong border-t-primary animate-spin mb-3" />
          <p className="text-ink-2 text-sm">Loading feedback…</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="text-center py-16 rounded-2xl border border-dashed border-line-strong bg-surface">
          <p className="text-ink text-lg font-semibold mb-1">{items.length === 0 ? 'No feedback yet' : 'Nothing here'}</p>
          <p className="text-ink-2 text-sm">
            {items.length === 0 ? 'Feedback sent from the /feedback page will show up here.' : 'Try another filter.'}
          </p>
        </div>
      ) : (
        <ul className="rounded-2xl border border-line bg-surface divide-y divide-line overflow-hidden">
          {visible.map((item) => (
            <li key={item._id} className="p-4 sm:p-5 flex flex-col gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full border border-line bg-surface-2 text-ink">
                    {CATEGORY_LABELS[item.category] ?? item.category}
                  </span>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${STATUS_STYLES[item.status] ?? STATUS_STYLES.new}`}>
                    {item.status}
                  </span>
                  {item.published && (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full border border-success/40 bg-success-tint text-success">On the website</span>
                  )}
                  {item.about && <span className="text-xs text-ink-2">About: {item.about}</span>}
                  <span className="text-xs text-ink-2">{new Date(item.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-sm text-ink leading-relaxed break-words whitespace-pre-wrap">{item.message}</p>
                <p className="text-xs text-ink-2 mt-2 break-all">
                  {item.name || 'Anonymous'}
                  {item.email ? ` · ${item.email}` : ' · no email left'}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {item.email && (
                  <a href={replyLink(item)} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary-strong transition">
                    Reply by email
                  </a>
                )}
                {item.status === 'new' && (
                  <button type="button" disabled={busyId === item._id} onClick={() => setStatus(item, 'read')} className={smallButton}>
                    Mark read
                  </button>
                )}
                {(item.status === 'new' || item.status === 'read') && (
                  <button type="button" disabled={busyId === item._id} onClick={() => setStatus(item, 'replied')} className={smallButton}>
                    Mark replied
                  </button>
                )}
                {item.status !== 'archived' ? (
                  <button type="button" disabled={busyId === item._id} onClick={() => setStatus(item, 'archived')} className={smallButton}>
                    Archive
                  </button>
                ) : (
                  <button type="button" disabled={busyId === item._id} onClick={() => setStatus(item, 'read')} className={smallButton}>
                    Restore
                  </button>
                )}

                {confirmDeleteId === item._id ? (
                  <span className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => remove(item._id)}
                      disabled={busyId === item._id}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-danger hover:opacity-90 text-white transition disabled:opacity-50"
                    >
                      {busyId === item._id ? 'Deleting…' : 'Confirm delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      disabled={busyId === item._id}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-2 text-ink-2 border border-line transition"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(item._id)}
                    title="Delete this message permanently (also removes the email address, and takes it off the website)"
                    className="text-xs font-medium px-3 py-1.5 rounded-lg text-ink-2 hover:text-danger hover:bg-danger-tint transition"
                  >
                    Delete
                  </button>
                )}
              </div>

              <PublishPanel kind="feedback" item={item} onSave={(patch) => savePublic(item, patch)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default FeedbackAdmin;
