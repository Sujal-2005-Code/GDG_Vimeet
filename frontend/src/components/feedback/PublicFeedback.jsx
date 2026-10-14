import { useCallback, useEffect, useState } from 'react';
import { getPublicFeedback } from '../../services/feedback';
import Container from '../layout/Container';
import Button from '../ui/Button';
import { Chip } from '../ui/Chip';

const CATEGORY_LABELS = {
  general: 'General',
  idea: 'Idea',
  problem: 'Problem',
  event: 'Event',
  other: 'Other',
};

const FILTERS = [
  { key: 'all', label: 'Everything' },
  { key: 'feedback', label: 'Feedback' },
  { key: 'question', label: 'Questions' },
];

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const Item = ({ item }) => {
  const isQuestion = item.kind === 'question';
  return (
    <li className="rounded-media border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex min-h-7 items-center rounded-full px-3 text-xs font-semibold ${
            isQuestion ? 'bg-warning-tint text-ink' : 'bg-primary-tint text-primary-strong'
          }`}
        >
          {isQuestion ? 'Question' : 'Feedback'}
        </span>
        {item.category && item.category !== 'general' && <Chip>{CATEGORY_LABELS[item.category] ?? item.category}</Chip>}
        {item.about && <Chip>About: {item.about}</Chip>}
      </div>

      {/* Visitor text is always plain text: React escapes it, and links are never made clickable. */}
      <p className="mt-3 whitespace-pre-wrap break-words text-ink">{item.text}</p>
      <p className="mt-3 text-sm text-ink-2">
        {item.author} · <time dateTime={item.at}>{formatDate(item.at)}</time>
      </p>

      {item.reply && (
        <div className="mt-4 rounded-card border-l-4 border-primary bg-surface-2 p-4">
          <p className="text-sm font-semibold text-ink">
            Reply from the GDG ViMEET team
            {item.reply.at && (
              <span className="font-normal text-ink-2">
                {' '}
                · <time dateTime={item.reply.at}>{formatDate(item.reply.at)}</time>
              </span>
            )}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-ink">{item.reply.text}</p>
        </div>
      )}
    </li>
  );
};

/**
 * The public board on the Feedback page: feedback, questions and the team's
 * replies that an admin approved. It never makes the page worse: if the list
 * can't be loaded it says so quietly and the form above it keeps working.
 */
const PublicFeedback = () => {
  const [kind, setKind] = useState('all');
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // A new filter (or a retry) starts again from the newest item. `ignore`
  // drops an answer that arrives after the visitor already changed the filter.
  useEffect(() => {
    let ignore = false;
    setStatus('loading');
    setMoreFailed(false);
    getPublicFeedback({ kind })
      .then((page) => {
        if (ignore) return;
        setItems(page.items);
        setNext(page.next);
        setHasMore(page.hasMore);
        setStatus('ready');
      })
      .catch(() => {
        if (!ignore) setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [kind, attempt]);

  const showMore = useCallback(async () => {
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const page = await getPublicFeedback({ kind, before: next });
      setItems((current) => [...current, ...page.items]);
      setNext(page.next);
      setHasMore(page.hasMore);
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }, [kind, next]);

  return (
    <section aria-labelledby="shared-title" className="border-t border-line bg-surface-2 py-14 sm:py-16">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="shared-title" className="text-h2 text-ink">
              Shared by visitors
            </h2>
            <p className="mt-2 max-w-[60ch] text-ink-2">
              Feedback, questions and the team’s replies, approved for this page. Nothing appears here until the team has reviewed it.
            </p>
          </div>
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                aria-pressed={kind === f.key}
                onClick={() => setKind(f.key)}
                className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ${
                  kind === f.key
                    ? 'border-primary bg-primary-tint text-primary-strong'
                    : 'border-line-strong bg-surface text-ink hover:border-ink-2'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8" aria-live="polite" aria-busy={status === 'loading'}>
          {status === 'loading' && (
            <ul aria-hidden="true" className="grid gap-4">
              {[0, 1].map((n) => (
                <li key={n} className="h-32 animate-pulse rounded-media border border-line bg-surface" />
              ))}
            </ul>
          )}

          {status === 'error' && (
            <div className="rounded-media border border-line bg-surface p-6 text-center">
              <p className="text-ink">We couldn’t load what others have shared right now.</p>
              <Button variant="secondary" size="sm" className="mt-4" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            </div>
          )}

          {status === 'ready' && items.length === 0 && (
            <div className="rounded-media border border-dashed border-line-strong bg-surface p-8 text-center">
              <p className="text-lg font-semibold text-ink">Nothing has been shared here yet</p>
              <p className="mt-1 text-ink-2">Send your feedback with the form above. If you tick the box and the team approves it, it can appear here.</p>
            </div>
          )}

          {status === 'ready' && items.length > 0 && (
            <>
              <ul className="grid gap-4">
                {items.map((item) => (
                  <Item key={`${item.kind}-${item.id}`} item={item} />
                ))}
              </ul>
              {(hasMore || moreFailed) && (
                <div className="mt-6 flex flex-col items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={showMore} disabled={loadingMore}>
                    {loadingMore ? 'Loading…' : 'Show more'}
                  </Button>
                  {moreFailed && (
                    <p role="alert" className="text-sm text-danger">
                      Couldn’t load more right now. Please try again.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </Container>
    </section>
  );
};

export default PublicFeedback;
