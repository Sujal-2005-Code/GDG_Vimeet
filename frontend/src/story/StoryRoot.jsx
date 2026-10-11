import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import useMotionTier from '../hooks/useMotionTier';
import StoryStage from './StoryStage';

// Neither of these is needed to paint the hero, and both pull in GSAP + ScrollTrigger
// (~46 kB gzip), so they are loaded on demand instead of ahead of the first render.
const StoryDebug = lazy(() => import('./StoryDebug'));

/**
 * Wrap the page that hosts the journey. Renders the persistent stage and
 * (re)builds the scroll timelines whenever the motion tier or the viewport
 * width changes. All timelines/triggers are created inside one gsap.context
 * and reverted on cleanup, so nothing leaks between routes.
 */
const StoryRoot = ({ children }) => {
  const tier = useMotionTier();
  const rootRef = useRef(null);
  const [epoch, setEpoch] = useState(0);

  // Build the timelines once the engine (and GSAP with it) has loaded. It is a
  // dynamic import so the hero's words are not waiting on animation code:
  // phones (the `flow` tier) never download it for
  // the story. Everyone else (including reduced motion, which only needs the
  // mark placed) gets it right after first paint. Until the engine places the
  // stage, story.css keeps its pieces hidden, so nothing flashes.
  useEffect(() => {
    if (tier === 'flow') return undefined; // phones: the story is plain content, nothing to build
    let cancelled = false;
    let story;
    import('./engine').then(({ buildStory }) => {
      if (!cancelled) story = buildStory({ root: rootRef.current, tier });
    });
    return () => {
      cancelled = true;
      story?.destroy();
    };
  }, [tier, epoch]);

  // Rebuild on width change, on a *large* height change (a desktop window
  // being resized — the story's geometry is in viewport heights), and once
  // webfonts settle, since text height moves the slot. Small height changes
  // are phone URL bars sliding in and out; those must not rebuild.
  useEffect(() => {
    let width = window.innerWidth;
    let height = window.innerHeight;
    let timer = 0;
    const rebuild = () => setEpoch((e) => e + 1);
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (window.innerWidth !== width || Math.abs(window.innerHeight - height) > 150) {
          width = window.innerWidth;
          height = window.innerHeight;
          rebuild();
        }
      }, 200);
    };
    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(rebuild);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const debug = new URLSearchParams(window.location.search).get('story') === 'debug';

  return (
    <div ref={rootRef} className="story-root" data-tier={tier}>
      <StoryStage tier={tier} />
      {children}
      {debug && (
        <Suspense fallback={null}>
          <StoryDebug />
        </Suspense>
      )}
    </div>
  );
};

export default StoryRoot;
