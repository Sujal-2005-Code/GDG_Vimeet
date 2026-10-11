import { useEffect, useRef } from 'react';
import { onContentChanged } from '../lib/liveContent';

const MIN_GAP_MS = 1000; // focus and visibilitychange usually fire together

/**
 * Keeps a page's data fresh without a manual refresh. Calls `refetch`:
 *   - when an admin saves a change to one of `topics` in another tab (instant);
 *   - when the tab or window comes back to the front.
 * The first load stays in the page's own effect. There is no polling, so an
 * idle page costs the backend nothing.
 */
export const useLiveRefetch = (refetch, topics) => {
  const latest = useRef(refetch);
  useEffect(() => {
    latest.current = refetch;
  }, [refetch]);

  const key = topics.join(',');
  useEffect(() => {
    let last = 0;
    const run = () => {
      const now = Date.now();
      if (now - last < MIN_GAP_MS) return;
      last = now;
      latest.current();
    };
    const onVisible = () => {
      if (!document.hidden) run();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', run);
    const stop = onContentChanged(key.split(','), run);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', run);
      stop();
    };
  }, [key]);
};

export default useLiveRefetch;
