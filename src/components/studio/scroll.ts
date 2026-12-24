import type Lenis from 'lenis';
import { prefersReduced } from './motion';

let active: Lenis | null = null;
export const setLenis = (l: Lenis | null) => {
  active = l;
};

const ease = (t: number) => 1 - Math.pow(1 - t, 4);

/** Moves the page to a height or an element. Goes through Lenis when it runs, so the two never pull against each other. */
export function scrollPageTo(target: number | HTMLElement) {
  if (active) {
    active.scrollTo(target, { duration: 1.1, easing: ease });
    return;
  }
  const behavior = prefersReduced() ? 'auto' : 'smooth';
  if (typeof target === 'number') window.scrollTo({ top: target, behavior });
  else target.scrollIntoView({ behavior });
}
