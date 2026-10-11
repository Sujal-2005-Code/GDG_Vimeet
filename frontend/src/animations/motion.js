/**
 * Motion policy — no GSAP import, safe to use anywhere (including hooks that
 * must not pull animation code into a chunk).
 *
 * Four tiers decide how much motion a visitor gets:
 *
 *   full   desktop-class: ≥1024px wide, mouse-like pointer, motion allowed
 *          → scroll-scrubbed journey, smoother scrub
 *   lite   tablets and touch laptops (≥768px), motion allowed
 *          → the same journey, shorter chapters, a slightly smaller mark
 *   flow   phones (<768px), motion allowed
 *          → no pinned frames, no timelines: the story is ordinary flowing
 *            content (a short explanation and a photo per chapter) whose
 *            blocks fade in once as they scroll into view
 *   static prefers-reduced-motion (any width)
 *          → no timelines; the same flowing content, shown without motion
 */

export const MQ = {
  reduce: '(prefers-reduced-motion: reduce)',
  compact: '(max-width: 767px)',
  wide: '(min-width: 1024px)',
  finePointer: '(hover: hover) and (pointer: fine)',
};

/** Mirrors the CSS motion tokens in index.css (seconds, for GSAP). */
export const DURATION = { fast: 0.15, base: 0.25, slow: 0.45 };

/** GSAP eases standing in for the CSS cubic-beziers (no CustomEase needed). */
export const EASE = { standard: 'power3.out', emphasized: 'expo.out', inOut: 'power2.inOut' };

const matches = (query) =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false;

export const prefersReducedMotion = () => matches(MQ.reduce);

export const getMotionTier = () => {
  if (typeof window === 'undefined') return 'static';
  if (matches(MQ.reduce)) return 'static';
  if (matches(MQ.compact)) return 'flow';
  if (matches(MQ.wide) && matches(MQ.finePointer)) return 'full';
  return 'lite';
};

/** Subscribe to every media query the tier depends on. */
export const subscribeToTier = (onChange) => {
  const lists = Object.values(MQ).map((q) => window.matchMedia(q));
  lists.forEach((l) => l.addEventListener('change', onChange));
  return () => lists.forEach((l) => l.removeEventListener('change', onChange));
};

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
