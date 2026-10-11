/**
 * Real event photography as planes in the world. They sit in the anchor
 * (same frame as the mark) and stay invisible until the community chapter
 * flies them in. Images are only fetched when `on` becomes true (the stage
 * flips it when the visitor nears that part of the page), so nobody pays for
 * photos they never scroll to.
 *
 * Decorative here (the stage is aria-hidden); the same photos are fully
 * described in the Events gallery.
 */

import Photo from '../../components/ui/Photo';

// Decode each photo as soon as it has loaded (a screen before it is needed),
// so decoding never lands on the frame where it flies in.
const predecode = (img) => {
  img?.decode?.().catch(() => {});
};

const Photos = ({ srcs = [], on = false }) =>
  srcs.map((src, i) => (
    <div key={src} data-entity={`photo-${i + 1}`} className="story-entity story-photo">
      {/* A card is ~17rem wide: let the browser pick the 480/960px copy, not the 1600px original. */}
      {on && <Photo ref={predecode} src={src} alt="" sizes="17rem" loading="eager" />}
    </div>
  ));

export default Photos;
