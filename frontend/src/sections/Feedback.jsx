import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import useReveal from '../animations/reveal';
import PublicFeedback from '../components/feedback/PublicFeedback';
import Container from '../components/layout/Container';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import { site } from '../data/site';
import usePageMeta from '../hooks/usePageMeta';
import { submitFeedback } from '../services/feedback';

// These mirror backend/utils/validateFeedback.js, which is what actually
// enforces them; checking here just saves a round trip.
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 2000;
const NAME_MAX = 60;
const ABOUT_MAX = 80;
const EMAIL_RE = /^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[^\s@<>"',;:()[\]\\]+$/;

const CATEGORIES = [
  { value: 'general', label: 'General' },
  { value: 'idea', label: 'An idea' },
  { value: 'problem', label: 'Something isn’t working' },
  { value: 'event', label: 'An event' },
  { value: 'other', label: 'Something else' },
];

const inputClass = (invalid) =>
  `w-full min-h-12 rounded-field border bg-surface px-4 text-base text-ink placeholder:text-ink-2/70 transition-colors duration-[var(--dur-fast)] focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary ${
    invalid ? 'border-danger' : 'border-line-strong hover:border-ink-2'
  }`;

const FieldError = ({ id, message }) =>
  message ? (
    <p id={id} className="mt-2 inline-flex items-start gap-1.5 text-sm font-medium text-danger">
      <Icon name="info" className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  ) : null;

/** What a link such as /feedback?category=event&about=Nirmaan can pre-fill. Both values are checked before use. */
const fromLink = (params) => {
  const category = CATEGORIES.some((c) => c.value === params.get('category')) ? params.get('category') : 'general';
  // Plain text on one line, capped; it is only ever shown and sent, never interpreted.
  const about = (params.get('about') ?? '').replace(/\s+/g, ' ').trim().slice(0, ABOUT_MAX);
  return { category, about };
};

const BLANK = { message: '', name: '', email: '', consentPublic: false, hp_check: '' };

const Feedback = () => {
  usePageMeta('Feedback', 'Tell GDG On Campus Vishwaniketan what you think — ideas, problems with the website, or thoughts on our events — and see what others have shared.');
  const ref = useRef(null);
  useReveal(ref);

  const [params] = useSearchParams();
  const [form, setForm] = useState(() => ({ ...BLANK, category: fromLink(params).category }));
  const [about, setAbout] = useState(() => fromLink(params).about);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | success | error
  const [serverError, setServerError] = useState('');

  const setField = (name) => (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [name]: value }));
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const validate = () => {
    const next = {};
    const message = form.message.trim();
    if (!message) next.message = 'Please write your feedback.';
    else if (message.length < MESSAGE_MIN) next.message = `Please write a little more (at least ${MESSAGE_MIN} characters).`;
    const email = form.email.trim();
    if (email && !EMAIL_RE.test(email)) next.email = 'That email address doesn’t look right. You can also leave it blank.';
    return next;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (status === 'sending') return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(found.message ? 'message' : 'email')?.focus();
      return;
    }

    setStatus('sending');
    setServerError('');
    try {
      await submitFeedback({
        category: form.category,
        message: form.message.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        about,
        consentPublic: form.consentPublic,
        hp_check: form.hp_check,
      });
      setStatus('success');
      setForm({ ...BLANK, category: 'general' });
      setAbout('');
    } catch (err) {
      setServerError(err?.message || "Couldn't send your feedback right now. Please try again later.");
      setStatus('error');
    }
  };

  const remaining = MESSAGE_MAX - form.message.length;

  return (
    <main id="main" ref={ref}>
      <PageHeader
        current="Feedback"
        overline="Feedback"
        title={
          <>
            Tell us what <span className="text-primary">you think</span>
          </>
        }
        lede="An idea, a problem with the website, a thought on an event — anything. A real person on the team reads every message, and you can see below what others have shared and how we replied."
      />

      <Container className="grid gap-6 pb-20 lg:grid-cols-12 lg:gap-8 lg:pb-28">
        <section aria-labelledby="feedback-title" data-reveal className="rounded-media border border-line bg-surface p-6 sm:p-8 lg:col-span-8">
          <h2 id="feedback-title" className="sr-only">
            Feedback form
          </h2>

          {status === 'success' ? (
            <div role="status" className="py-8 text-center">
              <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-success-tint text-success">
                <Icon name="check" className="size-7" />
              </span>
              <p className="mt-5 text-h3 text-ink">Thank you!</p>
              <p className="mx-auto mt-2 max-w-[44ch] text-ink-2">
                Your feedback has reached the GDG ViMEET team. If you left an email address, we may write back to you there.
              </p>
              <Button variant="secondary" size="sm" className="mt-6" onClick={() => setStatus('idle')}>
                Send more feedback
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
              <fieldset>
                <legend className="block text-sm font-semibold text-ink">What is it about?</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {CATEGORIES.map((c) => (
                    <label key={c.value} className="cursor-pointer">
                      <input
                        type="radio"
                        name="category"
                        value={c.value}
                        checked={form.category === c.value}
                        onChange={setField('category')}
                        className="peer sr-only"
                      />
                      <span className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-ink-2 peer-checked:border-primary peer-checked:bg-primary-tint peer-checked:text-primary-strong peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40">
                        {c.label}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {about && (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card bg-surface-2 px-4 py-3 text-sm text-ink">
                  <span>
                    Feedback about: <strong className="font-semibold">{about}</strong>
                  </span>
                  <button type="button" onClick={() => setAbout('')} className="min-h-9 font-medium text-primary-strong hover:underline">
                    Remove
                  </button>
                </p>
              )}

              <div>
                <label htmlFor="message" className="block text-sm font-semibold text-ink">
                  Your feedback <span className="text-danger" aria-hidden="true">*</span>
                </label>
                <textarea
                  id="message"
                  name="message"
                  rows={6}
                  maxLength={MESSAGE_MAX}
                  value={form.message}
                  onChange={setField('message')}
                  placeholder="What would you like us to know?"
                  aria-required="true"
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'message-error message-count' : 'message-count'}
                  className={`${inputClass(errors.message)} mt-2 min-h-40 py-3`}
                />
                <div className="mt-1 flex items-start justify-between gap-4">
                  <FieldError id="message-error" message={errors.message} />
                  <p id="message-count" className={`ml-auto text-sm ${remaining < 100 ? 'text-danger' : 'text-ink-2'}`}>
                    {remaining} characters left
                  </p>
                </div>
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="block text-sm font-semibold text-ink">
                    Your name <span className="font-normal text-ink-2">(optional)</span>
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    maxLength={NAME_MAX}
                    value={form.name}
                    onChange={setField('name')}
                    className={`${inputClass(false)} mt-2`}
                  />
                </div>
                <div>
                  <label htmlFor="email" className="block text-sm font-semibold text-ink">
                    Your email <span className="font-normal text-ink-2">(optional)</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={setField('email')}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'email-error email-hint' : 'email-hint'}
                    className={`${inputClass(errors.email)} mt-2`}
                  />
                  <p id="email-hint" className="mt-1 text-sm text-ink-2">
                    Only if you’d like a reply. We use it for nothing else.
                  </p>
                  <FieldError id="email-error" message={errors.email} />
                </div>
              </div>

              {/* Opt-in, unticked by default: without it, nothing is ever shown on the site. */}
              <div className="rounded-card border border-line bg-surface-2 p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    name="consentPublic"
                    checked={form.consentPublic}
                    onChange={(event) => setForm((current) => ({ ...current, consentPublic: event.target.checked }))}
                    aria-describedby="consent-hint"
                    className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary"
                  />
                  <span className="text-sm text-ink">
                    <span className="font-semibold">The team may show my feedback on this website.</span>
                    <span id="consent-hint" className="mt-0.5 block text-ink-2">
                      Only after they have reviewed it, with my first name and last initial (or “A visitor” if I gave no name). My email is never shown.
                    </span>
                  </span>
                </label>
              </div>

              {/* Spam trap: invisible to people and skipped by keyboards and screen readers. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="hp_check">Leave this field empty</label>
                <input id="hp_check" name="hp_check" type="text" tabIndex={-1} autoComplete="off" value={form.hp_check} onChange={setField('hp_check')} />
              </div>

              {status === 'error' && (
                <div role="alert" className="flex items-start gap-2 rounded-card border border-danger/30 bg-danger-tint p-4 text-sm font-medium text-danger">
                  <Icon name="info" className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {serverError}{' '}
                    <a href={`mailto:${site.email}`} className="underline">
                      Or email {site.email}.
                    </a>
                  </span>
                </div>
              )}

              <div>
                <Button type="submit" icon="send" disabled={status === 'sending'}>
                  {status === 'sending' ? 'Sending…' : 'Send feedback'}
                </Button>
              </div>
            </form>
          )}
        </section>

        <aside aria-labelledby="after-title" data-reveal className="flex flex-col gap-4 rounded-media border border-line bg-surface-2 p-6 sm:p-8 lg:col-span-4">
          <h2 id="after-title" className="text-h3 text-ink">
            What happens next
          </h2>
          <ul className="flex flex-col gap-3 text-ink-2">
            <li>The core team reads every message.</li>
            <li>Leave an email if you’d like an answer; without one we can’t write back personally.</li>
            <li>Your feedback is private unless you tick the box and the team approves it. Your email is never shown.</li>
          </ul>
          <p className="text-sm text-ink-2">
            For something urgent, write to{' '}
            <a href={`mailto:${site.email}`} className="font-medium text-primary-strong hover:underline">
              {site.email}
            </a>
            .
          </p>
        </aside>
      </Container>

      <PublicFeedback />
    </main>
  );
};

export default Feedback;
