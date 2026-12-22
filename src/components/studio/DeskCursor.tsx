'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { prefersReduced } from './motion';

/**
 * A custom pointer for the desk section, on devices with a fine pointer that can hover.
 * Three states: a small solid square by default, a larger hollow square over links and buttons,
 * and a wide tag carrying a one-word verb over desk objects (from their `data-cursor` attribute).
 * It trails the pointer slightly, changes size smoothly, and fades out when the pointer leaves the section.
 */
export function useDeskCursor() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setOn(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return on;
}

type Mode = '' | 'link' | string;

/** Without `sectionRef` it covers the whole page (and hides the native pointer there, except in text fields). */
export function DeskCursor({ sectionRef, on }: { sectionRef?: RefObject<HTMLElement | null>; on: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const box = boxRef.current, text = textRef.current, section = sectionRef ? sectionRef.current : document.documentElement;
    if (!on || !box || !text || !section) return;
    const reduced = prefersReduced();
    let x = -100, y = -100, tx = -100, ty = -100, raf = 0, last = 0, mode: Mode = '-', shown = false, down = false;

    const place = () => {
      box.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${down ? 0.8 : 1})`;
    };
    // Follow with a short trail (about 0.12 s to settle).
    const tick = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      const k = reduced ? 1 : 1 - Math.exp(-dt / 0.04);
      x += (tx - x) * k;
      y += (ty - y) * k;
      place();
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(tick) : 0;
      if (!raf) {
        x = tx;
        y = ty;
        place();
        last = 0;
      }
    };
    const setMode = (m: Mode) => {
      if (m === mode) return;
      mode = m;
      const tag = m !== '' && m !== 'link' && m !== 'field';
      text.textContent = tag ? m.toUpperCase() : '';
      box.dataset.mode = tag ? 'tag' : m === 'link' ? 'link' : m === 'field' ? 'field' : 'dot';
      // Text fields keep the native text cursor; the square steps aside there.
      if (shown) box.style.opacity = m === 'field' ? '0' : '1';
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      tx = e.clientX;
      ty = e.clientY;
      if (!shown) {
        // Appear where the pointer is, without sliding in from the last spot.
        x = tx;
        y = ty;
        place();
        box.style.opacity = '1';
        shown = true;
      }
      const el = e.target instanceof Element ? e.target : null;
      const tagged = el?.closest<HTMLElement | SVGElement>('[data-cursor]');
      if (tagged) setMode(tagged.dataset.cursor ?? '');
      else if (el?.closest('input,textarea,select,[contenteditable="true"]')) setMode('field');
      else if (el?.closest('a,button,[role=button],[role=tab],summary,label')) setMode('link');
      else setMode('');
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      down = true;
      place();
    };
    const onUp = () => {
      down = false;
      place();
    };
    const onLeave = () => {
      down = false;
      box.style.opacity = '0';
      shown = false;
      setMode('');
    };
    setMode('');
    if (!sectionRef) document.documentElement.classList.add('has-cursor');
    section.addEventListener('pointermove', onMove, { passive: true });
    // Hide on leaving the section, a cancelled pointer, the window losing focus, or the tab being hidden.
    const onHidden = () => document.visibilityState === 'hidden' && onLeave();
    section.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointerup', onUp, true);
    section.addEventListener('pointercancel', onLeave);
    window.addEventListener('blur', onLeave);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointerup', onUp, true);
      section.removeEventListener('pointercancel', onLeave);
      window.removeEventListener('blur', onLeave);
      document.removeEventListener('visibilitychange', onHidden);
      cancelAnimationFrame(raf);
      box.style.opacity = '0';
      if (!sectionRef) document.documentElement.classList.remove('has-cursor');
    };
  }, [on, sectionRef]);

  if (!on) return null;
  return (
    <div
      ref={boxRef}
      aria-hidden
      data-mode="dot"
      className="desk-cursor pointer-events-none fixed left-0 top-0 z-[300] grid place-items-center rounded-[2px] border border-st-oxide bg-st-oxide opacity-0 transition-[width,height,background-color,opacity] duration-[350ms,350ms,200ms,200ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] motion-reduce:transition-none data-[mode=dot]:h-2.5 data-[mode=dot]:w-2.5 data-[mode=link]:h-[18px] data-[mode=link]:w-[18px] data-[mode=link]:bg-transparent data-[mode=tag]:h-7 data-[mode=tag]:w-16 data-[mode=field]:h-2.5 data-[mode=field]:w-2.5"
    >
      <span ref={textRef} className="font-mono text-[0.62rem] font-medium tracking-[0.08em] text-st-paper" />
    </div>
  );
}
