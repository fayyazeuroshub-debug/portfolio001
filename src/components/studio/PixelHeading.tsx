'use client';

import { useEffect, useRef, useState } from 'react';
import { clamp, ramp, useEnter } from './kit';

const CELL = 6;
/** Steady pseudo-random 0–1, so scrolling back runs exactly the same picture in reverse. */
const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

type Src = { ink: string; cv: HTMLCanvasElement; cover: number[]; w: number; h: number };

/**
 * A large heading that arrives in small square cells and, when `leave` (0–1) rises with the scroll, breaks into
 * columns of ink that run down the page. The real heading is always in the page; the canvas only stands in while
 * something is moving. Still with reduced motion.
 */
export function PixelHeading({ id, text, leave = 0, drop = 420, className = '' }: { id: string; text: string; leave?: number; drop?: number; className?: string }) {
  const [ref, state] = useEnter<HTMLHeadingElement>(0.35);
  const cv = useRef<HTMLCanvasElement>(null);
  const src = useRef<Src | null>(null);
  const [ver, setVer] = useState(0);
  const [come, setCome] = useState(1);

  // Copy the heading's words, where the browser placed them, onto a canvas to take apart.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const build = () => {
      const box = el.getBoundingClientRect();
      if (!box.width) return;
      const st = getComputedStyle(el);
      const c = document.createElement('canvas');
      const w = Math.ceil(box.width), h = Math.ceil(box.height + 12);
      c.width = w * 2;
      c.height = h * 2;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return;
      g.scale(2, 2);
      g.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
      if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = st.letterSpacing;
      const ink = st.color;
      g.fillStyle = ink;
      el.querySelectorAll<HTMLElement>('[data-w]').forEach((s) => {
        const r = s.getBoundingClientRect();
        const m = g.measureText(s.textContent ?? '');
        g.fillText(s.textContent ?? '', r.left - box.left, r.top - box.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
      });
      // How much ink each column holds: that is how dark its streak will be.
      const d = g.getImageData(0, 0, w * 2, h * 2).data;
      const cover: number[] = [];
      for (let x = 0; x < w; x += CELL) {
        let ink = 0, all = 0;
        for (let y = 0; y < h * 2; y += 4) {
          all++;
          if (d[(y * w * 2 + Math.min(w * 2 - 1, x * 2 + CELL)) * 4 + 3] > 100) ink++;
        }
        cover.push(ink / all);
      }
      src.current = { ink, cv: c, cover, w, h };
      setVer((v) => v + 1);
    };
    document.fonts?.ready.then(build);
    const ro = new ResizeObserver(build);
    ro.observe(el);
    window.addEventListener('mf:night', build);
    return () => {
      ro.disconnect();
      window.removeEventListener('mf:night', build);
    };
  }, [ref, text]);

  useEffect(() => {
    if (state === 'wait') setCome(0);
    if (state !== 'in') return;
    let raf = 0, spent = 0, last = performance.now();
    const tick = (t: number) => {
      spent += Math.min(40, Math.max(0, t - last));
      last = Math.max(last, t);
      setCome(Math.min(1, spent / 850));
      if (spent < 850) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  const moving = come < 1 || leave > 0;

  useEffect(() => {
    const c = cv.current, s = src.current;
    if (!c || !s || !moving) return;
    const g = c.getContext('2d');
    if (!g) return;
    const H = s.h + (leave > 0 ? drop : 0);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(s.w * dpr);
    c.height = Math.round(H * dpr);
    c.style.width = `${s.w}px`;
    c.style.height = `${H}px`;
    g.scale(dpr, dpr);
    const cols = s.cover.length;
    if (leave <= 0) {
      // Arriving: the cells fill in, roughly left to right.
      const rows = Math.ceil(s.h / CELL);
      for (let x = 0; x < cols; x++)
        for (let y = 0; y < rows; y++)
          if (come > (x / cols) * 0.35 + rnd(x * 91 + y * 7) * 0.62) g.drawImage(s.cv, x * CELL * 2, y * CELL * 2, CELL * 2, CELL * 2, x * CELL, y * CELL, CELL, CELL);
      return;
    }
    for (let x = 0; x < cols; x++) {
      const t = clamp((leave - rnd(x * 3) * 0.4) / 0.6);
      const px = x * CELL;
      g.globalAlpha = 1 - ramp(t, 0.05, 0.45);
      if (g.globalAlpha > 0) g.drawImage(s.cv, px * 2, 0, CELL * 2, s.h * 2, px, 0, CELL, s.h);
      const cover = s.cover[x];
      if (t <= 0 || cover < 0.05) continue;
      const long = 0.55 + rnd(x * 17) * 0.45;
      const q = (v: number) => Math.round(v / CELL) * CELL;
      const y0 = q(ramp(t, 0.4, 1) * (H * long)), y1 = q(s.h * 0.4 * ramp(t, 0, 0.2) + ramp(t, 0.05, 0.75) * (H * long - s.h * 0.4));
      g.globalAlpha = Math.min(0.9, 0.12 + cover * 1.25) * (1 - ramp(t, 0.8, 1));
      g.fillStyle = s.ink;
      if (y1 > y0) g.fillRect(px, y0, CELL, y1 - y0);
      // Loose cells ahead of the column.
      for (let n = 1; n < 7; n++) if (rnd(x * 13 + n * 5) > 0.55) g.fillRect(px, y1 + n * CELL, CELL, CELL);
    }
    g.globalAlpha = 1;
  }, [come, leave, drop, moving, ver]);

  const words = text.split(' ');
  return (
    <h2 id={id} ref={ref} tabIndex={-1} className={`relative outline-none ${className}`}>
      <span style={moving && src.current ? { opacity: 0 } : state === 'wait' ? { opacity: 0 } : undefined}>
        {words.map((w, i) => (
          <span key={i}>
            <span data-w="" className="inline-block">
              {w}
            </span>
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </span>
      <canvas ref={cv} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[2] max-w-none" style={{ display: moving ? undefined : 'none' }} />
    </h2>
  );
}
