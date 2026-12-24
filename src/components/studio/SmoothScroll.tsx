'use client';

import { useEffect } from 'react';
import type Lenis from 'lenis';
import { prefersReduced } from './motion';
import { scrollPageTo, setLenis } from './scroll';

/** The section the page was opened at (/#contact), read before the header rewrites the address. */
const openedAt = typeof window === 'undefined' ? '' : window.location.hash.slice(1);
let landed = false;

/**
 * Eased wheel and keyboard scrolling (Lenis, MIT) for a mouse or trackpad. Touch screens keep their own scrolling, and nothing
 * changes with reduced motion. It waits behind the opening screen and while a window is open over the page.
 */
export function SmoothScroll() {
  // The page grows as the sections above take their full height, so hold the asked-for section in place
  // until it settles or the visitor moves.
  useEffect(() => {
    const el = !landed && openedAt ? document.getElementById(openedAt) : null;
    if (!el) return;
    const hold = () => el.scrollIntoView({ behavior: 'instant' });
    const ro = new ResizeObserver(hold);
    const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    const stop = () => {
      landed = true;
      clearTimeout(t);
      ro.disconnect();
      moves.forEach((m) => window.removeEventListener(m, stop));
    };
    const t = setTimeout(stop, 4000);
    ro.observe(document.body);
    moves.forEach((m) => window.addEventListener(m, stop, { passive: true }));
    return () => {
      clearTimeout(t);
      ro.disconnect();
      moves.forEach((m) => window.removeEventListener(m, stop));
    };
  }, []);

  useEffect(() => {
    if (prefersReduced() || !window.matchMedia('(pointer: fine)').matches) return;
    let lenis: Lenis | null = null;
    let dead = false;
    let raf = 0;
    const root = document.documentElement;
    const held = () => root.style.overflow === 'hidden' || (!!document.querySelector('.mf-loader') && getComputedStyle(document.querySelector('.mf-loader')!).display !== 'none');
    // Links to a section of this page glide there too.
    const onLink = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#"]');
      const id = a?.getAttribute('href')?.slice(1);
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      e.preventDefault();
      history.pushState(null, '', `#${id}`);
      scrollPageTo(id === 'top' ? 0 : el);
      // As the browser would: the keyboard carries on from there.
      const to = el.querySelector<HTMLElement>('h2[tabindex]') ?? el;
      if (to.hasAttribute('tabindex')) to.focus({ preventScroll: true });
    };
    import('lenis').then(({ default: L }) => {
      if (dead) return;
      lenis = new L({
        lerp: 0.14,
        smoothWheel: true,
        // Space, arrows, Page Up/Down, Home and End glide too; fields, buttons and the desk keep their own keys.
        smoothKeyboard: true,
        syncTouch: false,
        // Panels and windows that scroll by themselves keep the wheel.
        allowNestedScroll: true,
        // Zooming with Ctrl and the wheel, and anything held back, stays with the browser.
        virtualScroll: ({ event }) => !event.ctrlKey && !held(),
      });
      setLenis(lenis);
      document.addEventListener('click', onLink);
      const tick = (t: number) => {
        lenis?.raf(t);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }).catch(() => {});
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('click', onLink);
      setLenis(null);
      lenis?.destroy();
    };
  }, []);
  return null;
}
