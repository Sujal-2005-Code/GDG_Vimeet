import { useEffect } from 'react';
import Container from '../components/layout/Container';
import Button from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import ColorStroke from '../components/ui/ColorStroke';
import Photo from '../components/ui/Photo';
import TextLink from '../components/ui/TextLink';
import { findEvent } from '../data/events';
import { story, storyCopy, studyJams } from '../data/story';
import useMotionTier from '../hooks/useMotionTier';
import { LITE_TRACK_SCALE, storyChapters } from '../story/chapters';

/**
 * The scroll story after the Hero. Every beat is real, readable HTML.
 *
 * Two presentations of the same content:
 *   pinned   (full / lite tiers, ≥768px) each chapter is a pinned frame; the
 *            copy stays on the left while the persistent stage (story/) plays
 *            on the right, choreographed by story/chapters.js — one
 *            `data-story-chapter` section per chapter.
 *   flowing  (flow tier = phones, and static tier = reduced motion) the
 *            chapters are ordinary stacked blocks with no pinning, no stage
 *            and no timelines (see story.css). The three numbers become one
 *            row and the event photos sit inline, because there is no stage
 *            to show them.
 *
 * Order: TIER 1 / 3 YEARS STRONG → Google Cloud → Cloud Study Jams →
 * 245+ → 107 → 20+ → 4TH COLLEGE TO COMPLETE THE JAMS → event photography.
 *
 * `data-at="0.45"` = that element fades in when the chapter is 45% through
 * (pinned presentation only).
 * `data-count` = number that counts up the first time it appears (the final
 * value is always in the markup).
 *
 * Copy comes from data/story.js — never edit strings here.
 */
const PINNED = Object.fromEntries(storyChapters.map((c) => [c.id, c.pinned]));
// How far the first track tucks under the hero. The further it tucks, the sooner the
// first headline arrives after the hero's headline leaves (no empty screen). It is capped
// by the room left after the two text blocks (~340px), so on short windows the first
// chapter's words never land on top of the hero's.
const HERO_OVERLAP = 'max(0px, min(50svh, 100svh - 340px))';

/** A photo of an event, by [slug, 1-based number] — src and alt come from data/events.js. */
const eventPhoto = ([slug, n]) => findEvent(slug)?.photos[n - 1] ?? null;

const Track = ({ id, index, tier, slot = false, children }) => {
  const pinned = (PINNED[id] ?? 0) * (tier === 'full' ? 1 : LITE_TRACK_SCALE);
  return (
    <section
      data-story-chapter={id}
      aria-labelledby={`${id}-title`}
      className="story-track relative z-10"
      // Each track is its pinned length plus one viewport, and overlaps the
      // previous track by one viewport so chapters are contiguous. The first
      // track also tucks under the bottom of the hero, so there is no empty
      // screen between the hero's copy leaving and the story's first words.
      style={{ height: `${pinned + 100}svh`, marginTop: index === 0 ? `calc(-1 * ${HERO_OVERLAP})` : '-100svh' }}
    >
      <div className="story-pin pt-[var(--nav-h)]">
        <Container className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:items-center md:gap-10">
          <div
            data-story-copy="track"
            className="flex min-h-0 flex-1 flex-col justify-center py-4 md:max-w-[34rem] md:flex-none md:py-0"
          >
            {children}
          </div>
          {/* Same reserved space on every chapter; only the first is measured. */}
          <div
            {...(slot ? { 'data-story-slot': 'story' } : {})}
            aria-hidden="true"
            className="story-slot-space hidden md:block w-full shrink-0 md:h-[min(72svh,36rem)]"
          />
        </Container>
      </div>
    </section>
  );
};

/** Small mono label above a heading — the same style SectionHeader uses. */
const Eyebrow = ({ children, at }) => (
  <p data-at={at} className="mb-3 font-mono text-overline font-medium uppercase text-ink-2">
    {children}
  </p>
);

/** The plain-language sentence under a heading. */
const Lede = ({ children, at, className = '' }) => (
  <p data-at={at} className={`mt-5 max-w-[30rem] text-body-lg text-pretty text-ink-2 ${className}`}>
    {children}
  </p>
);

/**
 * A real event photo with its description as a visible caption (the image
 * itself is then decorative). Dropped on short desktop windows, where a
 * pinned frame has no room for it (story.css).
 */
const StoryPhoto = ({ photo, at, sizes = '(min-width: 768px) 28rem, 100vw' }) =>
  photo ? (
    <figure data-at={at} className="story-pin-photo mt-6 max-w-[28rem]">
      <div className="aspect-video overflow-hidden rounded-card border border-line bg-surface-2">
        <Photo src={photo.src} alt="" sizes={sizes} className="size-full object-cover object-[50%_35%]" />
      </div>
      <figcaption className="mt-2 text-sm text-ink-2">{photo.alt}</figcaption>
    </figure>
  ) : null;

/** One metric per beat — numbers never share the screen at first. */
const Stat = ({ id, index, tier, stat, note }) => (
  <Track id={id} index={index} tier={tier}>
    <h2 id={`${id}-title`} className="text-ink">
      <span className="sr-only">
        {stat.value}
        {stat.suffix} {stat.label}
      </span>
      <span aria-hidden="true" className="flex items-baseline">
        <span data-at="0.1" className="text-display tabular-nums">
          <span data-count={stat.value} data-count-at="0.12">
            {stat.value}
          </span>
          <span className="text-primary">{stat.suffix}</span>
        </span>
      </span>
      <span aria-hidden="true" data-at="0.22" className="mt-3 block text-h3 font-medium text-ink-2">
        {stat.label}
      </span>
    </h2>
    <Lede at="0.4">{note}</Lede>
  </Track>
);

/** Flowing presentations only: the three numbers together, each with its note. */
const StatsRow = ({ tier, stats }) => (
  <Track id="metrics" index={3} tier={tier}>
    <h2 id="metrics-title" className="text-h2 text-balance text-ink">
      {storyCopy.metrics.title}
    </h2>
    <dl className="mt-6 grid gap-6 min-[560px]:grid-cols-3 min-[560px]:gap-4">
      {stats.map((stat, i) => (
        <div key={stat.label} className="flex flex-col border-l-2 border-line pl-4">
          <dd className="order-1 text-h1 tabular-nums text-ink">
            {stat.value}
            <span className="text-primary">{stat.suffix}</span>
          </dd>
          <dt className="order-2 text-h3 font-medium text-ink-2">{stat.label}</dt>
          <dd className="order-3 mt-1.5 text-sm text-pretty text-ink-2">{storyCopy.metrics.notes[i]}</dd>
        </div>
      ))}
    </dl>
  </Track>
);

const ScrollStory = () => {
  const tier = useMotionTier();
  const [participants, milestones, labs] = studyJams.stats;
  const [tierBadge, yearsBadge] = studyJams.achievements.badges;
  const { milestone } = studyJams.achievements;
  const copy = storyCopy;

  // The stage shows the photos only in the pinned presentation; otherwise they sit inline.
  const flowing = tier === 'flow' || tier === 'static';
  const cloudEvent = findEvent('cloud-study-jams');
  const communityPhotos = studyJams.photos
    .map((src) => cloudEvent?.photos.find((p) => p.src === src))
    .filter(Boolean);

  // Flowing presentations: no scroll-driven motion, so each chapter just fades
  // in once, when it first comes into view.
  useEffect(() => {
    if (!flowing || typeof IntersectionObserver === 'undefined') return undefined;
    const sections = [...document.querySelectorAll('[data-story-chapter]:not([data-story-chapter="hero"])')];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.dataset.inView = 'true';
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -8% 0px' }
    );
    sections.forEach((s) => {
      s.dataset.reveal = 'ready';
      observer.observe(s);
    });
    return () => {
      observer.disconnect();
      sections.forEach((s) => {
        delete s.dataset.reveal;
        delete s.dataset.inView;
      });
    };
  }, [flowing]);

  return (
    <>
      <Track id="tier1" index={0} tier={tier} slot>
        <Eyebrow at="0.03">{copy.tier1.eyebrow}</Eyebrow>
        <h2 id="tier1-title" className="text-ink">
          <span data-at="0.08" className="block text-display">
            {tierBadge}
          </span>
          <span data-at="0.3" className="mt-2 block text-h1 text-primary">
            {yearsBadge}
          </span>
        </h2>
        <Lede at="0.45">{copy.tier1.body}</Lede>
        <ul data-at="0.6" aria-label="What we do" className="mt-5 flex flex-wrap gap-2">
          {copy.tier1.topics.map((topic) => (
            <li key={topic}>
              <Chip>{topic}</Chip>
            </li>
          ))}
        </ul>
        <ColorStroke data-at="0.75" className="mt-6 h-[3px] w-28" />
      </Track>

      <Track id="cloud" index={1} tier={tier}>
        <Eyebrow at="0.03">{story.cloud.overline}</Eyebrow>
        <h2 id="cloud-title" className="text-h1 text-ink">
          {story.cloud.title}
        </h2>
        <Lede at="0.25">{copy.cloud.body}</Lede>
        <ColorStroke data-at="0.5" className="mt-6 h-[3px] w-28" />
      </Track>

      <Track id="jams" index={2} tier={tier}>
        <Eyebrow at="0.03">{copy.jams.eyebrow}</Eyebrow>
        <h2 id="jams-title" className="text-h1 text-balance text-ink">
          {studyJams.title}
        </h2>
        <Lede at="0.2" className="mt-4! font-medium text-ink">
          {studyJams.lede}
        </Lede>
        <Lede at="0.32" className="mt-3! text-base lg:text-body-lg">
          {copy.jams.body}
        </Lede>
        <StoryPhoto photo={eventPhoto(copy.jams.photo)} at="0.5" />
        <p data-at="0.72" className="mt-5 flex flex-wrap items-center gap-x-3 text-ink-2">
          {copy.jams.next.prompt}
          <TextLink to={copy.jams.next.to} icon="arrow-right" stroke>
            {copy.jams.next.label}
          </TextLink>
        </p>
      </Track>

      {flowing ? (
        <StatsRow tier={tier} stats={[participants, milestones, labs]} />
      ) : (
        <>
          <Stat id="m1" index={3} tier={tier} stat={participants} note={copy.metrics.notes[0]} />
          <Stat id="m2" index={4} tier={tier} stat={milestones} note={copy.metrics.notes[1]} />
          <Stat id="m3" index={5} tier={tier} stat={labs} note={copy.metrics.notes[2]} />
        </>
      )}

      <Track id="achieve" index={6} tier={tier}>
        <h2 id="achieve-title" className="text-h1 uppercase text-balance text-ink">
          <span data-at="0.1" className="block">
            {milestone}
          </span>
        </h2>
        <Lede at="0.3">{copy.achieve.body}</Lede>
        <StoryPhoto photo={eventPhoto(copy.achieve.photo)} at="0.5" />
        <ColorStroke data-at="0.7" className="mt-6 h-[3px] w-28" />
      </Track>

      <Track id="community" index={7} tier={tier}>
        <h2 id="community-title" data-at="0.05" className="text-h2 text-balance text-ink">
          {story.community.overline}
        </h2>
        <p data-at="0.25" className="mt-4 max-w-[28rem] text-ink-2">
          {studyJams.credits}
        </p>
        {flowing && (
          <ul className="mt-6 grid grid-cols-2 gap-3">
            {communityPhotos.map((photo) => (
              <li key={photo.src} className="aspect-4/3 overflow-hidden rounded-card border border-line bg-surface-2">
                <Photo src={photo.src} alt={photo.alt} sizes="(min-width: 640px) 18rem, 45vw" className="size-full object-cover" />
              </li>
            ))}
          </ul>
        )}
        <div data-at="0.5" className="mt-8">
          <Button to={story.community.cta.to} icon="arrow-right">
            {story.community.cta.label}
          </Button>
        </div>
      </Track>
    </>
  );
};

export default ScrollStory;
