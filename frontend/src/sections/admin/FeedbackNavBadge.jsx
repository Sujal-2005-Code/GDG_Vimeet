import { useEffect, useState } from 'react';
import { getCachedFeedbackNewCount, loadFeedbackNewCount, onFeedbackNewCount } from '../../services/adminFeedback';

/**
 * The count of unread feedback, shown on the sidebar's Feedback item. It
 * never gets in the way: if the count can't be loaded it simply stays hidden.
 */
const FeedbackNavBadge = () => {
  const [count, setCount] = useState(getCachedFeedbackNewCount());

  useEffect(() => {
    if (getCachedFeedbackNewCount() === null) loadFeedbackNewCount().catch(() => {});
    return onFeedbackNewCount(setCount);
  }, []);

  if (!count) return null;
  return (
    <span
      aria-label={`${count} new`}
      className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-semibold text-white"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
};

export default FeedbackNavBadge;
