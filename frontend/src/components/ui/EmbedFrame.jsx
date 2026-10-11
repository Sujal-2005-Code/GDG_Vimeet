import { useState } from 'react';
import Icon from './Icon';

/**
 * A Google embed (Form, Map) that loads by itself — no click needed. The
 * browser's native lazy loading starts the request as the visitor scrolls
 * near it, so the page itself never waits on Google.
 *
 * While it loads, or if it never does (an ad/privacy blocker, no connection),
 * a placeholder holds the space and offers a plain link that opens the same
 * thing in a new tab, so the visitor is never left with an empty box.
 *
 * Note: a loaded Google embed makes requests to Google and may set its
 * cookies — that is why this page is the only place that uses it.
 */
const EmbedFrame = ({
  title,
  src,
  openHref,
  openLabel,
  className = '',
  frameClassName = '',
  ...iframeProps
}) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className={`relative ${className}`}>
      {!loaded && (
        <div
          role="status"
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface-2 p-6 text-center"
        >
          <span aria-hidden="true" className="size-6 animate-spin rounded-full border-2 border-line border-t-primary" />
          <p className="text-sm text-ink-2">Loading {title}…</p>
          {openHref && (
            <a
              href={openHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-strong hover:underline"
            >
              {openLabel}
              <Icon name="external" className="size-4" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
        </div>
      )}
      <iframe
        title={title}
        src={src}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={`size-full border-0 ${frameClassName}`}
        {...iframeProps}
      />
    </div>
  );
};

export default EmbedFrame;
