'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { prefersReduced } from './motion';

/**
 * Entrance pieces for the About section, the first thing after the desk.
 * Each starts hidden only if it is still below the screen once scripts run, so the content is always
 * there without JavaScript, and with reduced motion nothing animates.
 */

/** Waits until the element is below the fold at mount, then reports when it scrolls into view. */
function useEnter<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const [state, setState] = useState<'idle' | 'wait' | 'in'>('idle');
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced() || typeof IntersectionObserver === 'undefined') return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return; // already on screen: leave it as is
    setState('wait');
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setState('in');
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, state] as const;
}

/** The portrait resolves from coarse pixels to the photo as it enters, then the canvas steps aside. */
export function PixelPortrait({ src, alt }: { src: string; alt: string }) {
  const [ref, state] = useEnter<HTMLDivElement>(0.3);
  const cv = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (state === 'idle') return;
    const box = ref.current, canvas = cv.current;
    if (!box || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return setDone(true);
    const img = new window.Image();
    img.src = src;
    let raf = 0;
    let cancelled = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const draw = (block: number) => {
      const w = box.clientWidth, h = box.clientHeight;
      if (!w || !h || !img.naturalWidth) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      // object-cover crop, sampled down to one pixel per block and drawn back up without smoothing.
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const sw = w / s, sh = h / s;
      const sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2;
      const cols = Math.max(1, Math.round(w / block)), rows = Math.max(1, Math.round(h / block));
      const tmp = document.createElement('canvas');
      tmp.width = cols;
      tmp.height = rows;
      const t = tmp.getContext('2d');
      if (!t) return;
      t.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
    };
    const run = () => {
      if (cancelled) return;
      draw(56);
      if (state !== 'in') return; // hold the coarsest frame until it scrolls in
      const steps = [56, 36, 24, 14, 8, 4];
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = (now - t0) / 900;
        if (k >= 1) {
          canvas.style.opacity = '0';
          setTimeout(() => !cancelled && setDone(true), 260);
          return;
        }
        draw(steps[Math.min(steps.length - 1, Math.floor(k * steps.length))]);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    if (img.complete) run();
    else img.onload = run;
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [state, src, ref]);

  return (
    <div ref={ref} className="relative aspect-[4/5] max-w-sm overflow-hidden bg-st-stone">
      <Image src={src} alt={alt} fill sizes="(min-width: 1024px) 380px, 90vw" className="object-cover" />
      {state !== 'idle' && !done && <canvas ref={cv} aria-hidden className="absolute inset-0 h-full w-full transition-opacity duration-200" />}
    </div>
  );
}

/** Text that rises out of a mask when it enters (used for the label and heading). */
export function Rise({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, state] = useEnter<HTMLSpanElement>(0.5);
  const hidden = state === 'wait';
  return (
    <span ref={ref} className={`block overflow-hidden pb-[0.08em] ${className}`}>
      <span
        className="block"
        style={
          state === 'idle'
            ? undefined
            : {
                transform: hidden ? 'translateY(105%)' : 'none',
                opacity: hidden ? 0 : 1,
                transition: `transform 0.8s cubic-bezier(.2,.8,.2,1) ${delay}ms, opacity 0.5s ease ${delay}ms`,
              }
        }
      >
        {children}
      </span>
    </span>
  );
}

/** A paragraph whose words fill from faint to ink as it scrolls up through the screen (and empty again going back). */
export function FillWords({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text.split(' ');
  const [lit, setLit] = useState(words.length);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Starts as the paragraph's top reaches 85% of the screen, complete once its bottom passes 55%.
      const start = vh * 0.85, end = vh * 0.55 - r.height;
      const k = Math.min(1, Math.max(0, (start - r.top) / (start - end)));
      setLit(Math.round(k * words.length));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [words.length]);
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <span key={i} className="transition-colors duration-300" style={{ color: i < lit ? undefined : 'rgb(22 24 27 / 0.22)' }}>
          {w}
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}
