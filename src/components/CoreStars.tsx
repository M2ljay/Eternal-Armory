import { useEffect, useRef, VFC } from 'react';

import { sharedStarfield, STARFIELD_FPS } from '../utils/coreStarfield';
import { CORE } from '../utils/corePalette';

/*
  Core's drifting starfield behind Armory's black backgrounds (Core's rule: "black means starfield"), the same field
  and depth model as Core's own pages (src/utils/coreStarfield.ts, a copy of Core's). Adapted from Core's CoreStars.tsx:
  it fills the nearest positioned parent, sits under the content (z-index 0; the content above it is positioned with a
  higher z-index), draws at most STARFIELD_FPS frames a second, and holds still while a game runs, while the page is
  hidden and under reduced motion.
*/
const CoreStars: VFC<{ className?: string }> = ({ className }) => {
  const canvas = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const view = element.ownerDocument?.defaultView ?? window;
    const field = sharedStarfield();
    let frame: number | undefined;
    let last: number | undefined;
    let stopped = false;
    const still = () => {
      try {
        const running = Number((window as any).SteamUIStore?.MainRunningAppID ?? 0) > 0;
        return running || view.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
      } catch {
        return false;
      }
    };
    const paint = () => {
      const width = Math.round(element.clientWidth);
      const height = Math.round(element.clientHeight);
      if (element.width !== width) element.width = width;
      if (element.height !== height) element.height = height;
      const context = element.getContext('2d');
      if (context) field.draw(context, width, height);
    };
    const tick = (time: number) => {
      frame = undefined;
      if (stopped) return;
      if (element.ownerDocument?.visibilityState === 'hidden') {
        frame = view.requestAnimationFrame(tick);
        return;
      }
      if (last === undefined || time - last >= 1000 / STARFIELD_FPS - 1) {
        last = time;
        if (!still()) field.advanceTo(time);
        paint();
      }
      // Held still: check again twice a second instead of every frame.
      if (still()) {
        const timer = view.setTimeout(() => { if (!stopped) frame = view.requestAnimationFrame(tick); }, 500);
        frame = -timer;
      } else {
        frame = view.requestAnimationFrame(tick);
      }
    };
    frame = view.requestAnimationFrame(tick);
    return () => {
      stopped = true;
      if (frame !== undefined) {
        if (frame < 0) view.clearTimeout(-frame);
        else view.cancelAnimationFrame(frame);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-core-stars="armory"
      className={className}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0, pointerEvents: 'none', background: CORE.black }}
    />
  );
};

export default CoreStars;
