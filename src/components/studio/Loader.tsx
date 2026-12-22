'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Opening screen: "Drawing the desk" with a counter and a line, then it lifts away.
 * Shown once per visit. CSS hides it on its own after a few seconds, so the page never stays covered
 * if scripts fail; with reduced motion it is not shown at all.
 */
export function Loader() {
  const [n, setN] = useState(0);
  const [gone, setGone] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    let seen = false;
    try {
      seen = sessionStorage.getItem('mf:intro') === '1';
      sessionStorage.setItem('mf:intro', '1');
    } catch {}
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash) {
      setGone(true);
      return;
    }
    el?.classList.add('is-js');
    const t0 = performance.now();
    const DUR = 1300;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / DUR);
      setN(Math.round((1 - Math.pow(1 - k, 2.2)) * 100));
      if (k < 1) raf = requestAnimationFrame(tick);
      else {
        el?.classList.add('is-done');
        setTimeout(() => setGone(true), 750);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (gone) return null;
  return (
    <div ref={ref} aria-hidden className="mf-loader drafting-grid fixed inset-0 z-[400] flex flex-col justify-between bg-st-bg px-[calc(var(--gutter)+16px)] py-6 lg:px-[calc(var(--gutter)+32px)]">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-st-mute">MF · Business development · Upwork operations</p>
      <div>
        <div className="flex items-end justify-between gap-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-st-mute">Drawing the desk</p>
          <p className="font-mono text-[clamp(2.5rem,6vw,4.5rem)] leading-none tabular-nums tracking-tight">{String(n).padStart(3, '0')}%</p>
        </div>
        <div className="mt-4 h-px bg-st-line">
          <div className="h-px origin-left bg-st-oxide" style={{ transform: `scaleX(${n / 100})` }} />
        </div>
      </div>
    </div>
  );
}
