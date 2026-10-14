import { useEffect, useState } from 'react';
import { personalDetailsIn } from '../../lib/personalDetails';

// One editor for both inboxes. For a feedback message the admin writes a public
// reply and decides whether the message is shown on the website; for a question
// the admin writes the anonymous wording that is shown, the answer, and decides
// the same. Nothing is public until "Publish" is pressed, and the server
// re-checks every rule (consent, wording present) regardless of this page.

const LIMITS = { reply: 1000, answer: 1500, question: 1000 };

const field =
  'w-full rounded-field border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-2/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';
const button =
  'text-xs font-medium px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-2 border border-line text-ink transition disabled:opacity-50';

/**
 * @param {'feedback'|'question'} kind
 * @param item  the stored message or question
 * @param {(patch: object) => Promise<void>} onSave  sends the patch; rejects with an Error whose message is shown
 */
const PublishPanel = ({ kind, item, onSave }) => {
  const isQuestion = kind === 'question';
  const consent = isQuestion ? true : item.consentPublic === true;
  const savedText = isQuestion ? item.answer || '' : item.reply || '';
  const savedQuestion = item.publicQuestion || item.question || '';

  const [open, setOpen] = useState(false);
  const [text, setText] = useState(savedText);
  const [question, setQuestion] = useState(savedQuestion);
  const [busy, setBusy] = useState(null); // 'save' | 'publish' | 'unpublish'
  const [error, setError] = useState('');

  // After a save the server's copy is the truth: show it.
  useEffect(() => {
    setText(savedText);
    setQuestion(savedQuestion);
  }, [item._id, savedText, savedQuestion]);

  // The text visitors would read: the wording being edited for a question, the message itself for feedback.
  const warnings = personalDetailsIn(isQuestion ? question : item.message);

  const textKey = isQuestion ? 'answer' : 'reply';
  const textMax = isQuestion ? LIMITS.answer : LIMITS.reply;

  const run = async (name, patch) => {
    setBusy(name);
    setError('');
    try {
      await onSave(patch);
    } catch (err) {
      setError(err?.message || 'Could not save. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const draft = () => ({ [textKey]: text, ...(isQuestion ? { publicQuestion: question } : {}) });
  const dirty = text !== savedText || (isQuestion && question !== savedQuestion);
  const summary = item.published ? 'Shown on the website' : 'Not shown on the website';

  return (
    <div className="mt-4 rounded-card border border-line bg-surface-2 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex min-h-7 items-center rounded-full px-3 text-xs font-semibold ${
            item.published ? 'bg-success-tint text-success' : 'bg-surface border border-line text-ink-2'
          }`}
        >
          {summary}
        </span>
        {!isQuestion && (
          <span className="text-xs text-ink-2">
            {consent ? 'The visitor agreed to public display.' : 'The visitor did not agree to public display.'}
          </span>
        )}
        {warnings.length > 0 && (
          <span className="inline-flex min-h-7 items-center rounded-full bg-warning-tint px-3 text-xs font-semibold text-ink">
            May contain personal details
          </span>
        )}
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`${button} ml-auto`}>
          {open ? 'Close' : isQuestion ? 'Public answer…' : 'Public reply…'}
        </button>
      </div>

      {open && (
        <div className="mt-4 flex flex-col gap-3">
          {isQuestion && (
            <div>
              <label htmlFor={`pq-${item._id}`} className="block text-xs font-semibold text-ink">
                Question as shown on the website
              </label>
              <p className="mt-0.5 text-xs text-ink-2">Written without names, phone numbers or other personal details. The original stays private.</p>
              <textarea
                id={`pq-${item._id}`}
                rows={2}
                maxLength={LIMITS.question}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className={`${field} mt-1.5`}
              />
            </div>
          )}

          <div>
            <label htmlFor={`pt-${item._id}`} className="block text-xs font-semibold text-ink">
              {isQuestion ? 'Answer' : 'Reply shown under the message'}
            </label>
            <textarea
              id={`pt-${item._id}`}
              rows={3}
              maxLength={textMax}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isQuestion ? 'Your answer…' : 'Your reply (optional)…'}
              className={`${field} mt-1.5`}
            />
            <p className="mt-1 text-right text-xs tabular-nums text-ink-2">
              {text.length}/{textMax}
            </p>
          </div>

          {warnings.length > 0 && (
            <p className="rounded-card bg-warning-tint px-3 py-2 text-sm text-ink">
              <strong className="font-semibold">Check before publishing:</strong> this text appears to contain {warnings.join(' and ')}. Visitors will read it exactly as it is written
              {isQuestion ? ' above, so edit the wording to remove it.' : '. If you would rather not show it, leave this message unpublished.'}
            </p>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy !== null || !dirty} onClick={() => run('save', draft())} className={button}>
              {busy === 'save' ? 'Saving…' : 'Save'}
            </button>
            {item.published ? (
              <>
                <button type="button" disabled={busy !== null || !dirty} onClick={() => run('publish', { ...draft(), published: true })} className={button}>
                  {busy === 'publish' ? 'Updating…' : 'Update on the website'}
                </button>
                <button type="button" disabled={busy !== null} onClick={() => run('unpublish', { published: false })} className={`${button} text-danger`}>
                  {busy === 'unpublish' ? 'Removing…' : 'Remove from the website'}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy !== null || !consent}
                title={consent ? 'Show this on the Feedback page' : 'The visitor did not agree to public display'}
                onClick={() => run('publish', { ...draft(), published: true })}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary-strong transition disabled:opacity-50"
              >
                {busy === 'publish' ? 'Publishing…' : 'Publish on the website'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PublishPanel;
