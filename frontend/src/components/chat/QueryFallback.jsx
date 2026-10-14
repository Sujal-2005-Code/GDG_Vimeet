import { useRef, useState } from 'react';
import { submitQuery } from '../../services/queries';
import { site } from '../../data/site';
import Icon from '../ui/Icon';
import ChatHeader from './ChatHeader';

// The backend accepts 3–1000 characters (backend/utils/validateQuery.js); the
// box stops at 500 so a question stays short enough to answer quickly.
const MIN_CHARS = 3;
const MAX_CHARS = 500;

// Shown in place of the chatbot whenever it can't answer at all (no provider
// configured, or the health check reports it offline). Never implies an AI
// answer is coming — the copy is explicit that a person will read this.
const QueryFallback = ({ onClose }) => {
  const [question, setQuestion] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | success | error
  const [errorMessage, setErrorMessage] = useState('');
  const textareaRef = useRef(null);

  const length = question.trim().length;
  const tooShort = length < MIN_CHARS;

  const submit = async () => {
    if (tooShort || status === 'sending') return;
    setStatus('sending');
    setErrorMessage('');
    try {
      await submitQuery(question.trim(), 'chat-unavailable');
      setStatus('success');
      setQuestion('');
    } catch (err) {
      // The service already words network and validation failures for a visitor.
      setErrorMessage(err?.message || "Couldn't submit your question right now. Please try again later.");
      setStatus('error');
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const another = () => {
    setStatus('idle');
    // The form is re-rendered on the next tick; put the cursor back in it.
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  return (
    <div className="flex h-full flex-col overflow-hidden border border-line bg-surface shadow-overlay sm:rounded-media">
      <ChatHeader onClose={onClose} />

      {/* `my-auto` (not justify-center) keeps the top of the form reachable when a phone keyboard shrinks the panel. */}
      <div className="flex flex-1 flex-col overflow-y-auto px-6 py-6">
        <div className="my-auto flex flex-col gap-3">
          {status === 'success' ? (
            <div role="status" className="text-center">
              <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-success-tint text-success">
                <Icon name="check" className="size-6" />
              </span>
              <p className="mt-4 text-lg font-semibold text-ink">Question sent</p>
              <p className="mt-1 text-sm text-ink-2">The GDG ViMEET team will review it.</p>
              <button
                type="button"
                onClick={another}
                className="mt-3 min-h-11 text-sm font-semibold text-primary hover:underline"
              >
                Send another question
              </button>
            </div>
          ) : (
            <>
              <p className="text-lg font-semibold text-ink">Have a question?</p>
              <p className="text-sm text-ink-2">
                {site.chatbot.name} is currently unavailable, but you can send your question to the GDG ViMEET team and
                a person will read it.
              </p>
              <div className="mt-2 flex flex-col gap-2">
                <label htmlFor="fallback-question" className="sr-only">
                  Your question
                </label>
                <textarea
                  ref={textareaRef}
                  id="fallback-question"
                  rows={3}
                  maxLength={MAX_CHARS}
                  value={question}
                  onChange={(e) => {
                    setQuestion(e.target.value);
                    if (status === 'error') setStatus('idle');
                  }}
                  onKeyDown={onKeyDown}
                  enterKeyHint="send"
                  aria-invalid={status === 'error' || undefined}
                  aria-describedby={`fallback-hint${status === 'error' ? ' fallback-error' : ''}`}
                  placeholder="Type your question…"
                  className="w-full resize-none rounded-field border border-line-strong bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-ink-2/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 sm:text-sm"
                />
                <div id="fallback-hint" className="flex items-start justify-between gap-3 text-xs text-ink-2">
                  {/* Enter sends on a keyboard; a touch keyboard's return key is shown as "Send" via enterKeyHint. */}
                  <span className="hidden [@media(hover:hover)]:inline">Enter to send · Shift+Enter for a new line</span>
                  <span className="ml-auto tabular-nums" aria-live="off">
                    {question.length}/{MAX_CHARS}
                  </span>
                </div>
                <p className="text-xs text-ink-2">The team may share questions it answers on the Feedback page, without your name. Please don’t include personal details.</p>
                {status === 'error' && (
                  <p id="fallback-error" role="alert" className="text-sm text-danger">
                    {errorMessage}
                  </p>
                )}
                <button
                  type="button"
                  onClick={submit}
                  disabled={status === 'sending' || tooShort}
                  className="min-h-11 w-full rounded-full bg-primary text-sm font-semibold text-white transition-colors hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {status === 'sending' ? 'Submitting…' : 'Submit question'}
                </button>
              </div>
            </>
          )}
          <a
            href={`mailto:${site.email}`}
            className="mt-2 inline-flex min-h-11 items-center justify-center text-sm text-ink-2 hover:text-ink hover:underline"
          >
            Or email {site.email} directly
          </a>
        </div>
      </div>
    </div>
  );
};

export default QueryFallback;
