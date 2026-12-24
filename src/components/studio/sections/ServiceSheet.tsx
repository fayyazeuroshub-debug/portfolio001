'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { services } from '@/data/studio';
import { prefersReduced } from '../motion';
import { ServiceFigure } from './ServiceFigure';
import { IsoIcon } from './IsoIcons';

/** One service, opened as a sheet over the page. Arrow keys turn to the next one; Esc, Close or the backdrop closes it. */
export function ServiceSheet({ i, onTurn, onClose }: { i: number; onTurn: (i: number) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const s = services[i];
  const n = services.length;
  const no = (v: number) => String(v + 1).padStart(2, '0');

  // Hold the page still behind the sheet, without the layout moving when the scrollbar goes.
  useEffect(() => {
    const root = document.documentElement;
    const bar = window.innerWidth - root.clientWidth;
    const was = { o: root.style.overflow, p: root.style.paddingRight };
    root.style.overflow = 'hidden';
    root.style.paddingRight = `${bar}px`;
    box.current?.focus();
    if (!prefersReduced()) box.current?.animate([{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], { duration: 460, easing: 'cubic-bezier(.16,1,.3,1)' });
    return () => {
      root.style.overflow = was.o;
      root.style.paddingRight = was.p;
    };
  }, []);

  const turn = (by: number) => {
    onTurn((i + by + n) % n);
    if (!prefersReduced()) page.current?.animate([{ opacity: 0, transform: `translateX(${by * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };

  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowRight') turn(1);
    else if (e.key === 'ArrowLeft') turn(-1);
    else if (e.key === 'Tab') {
      const all = [...(box.current?.querySelectorAll<HTMLElement>('button') ?? [])];
      const at = all.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey ? at <= 0 : at === all.length - 1) {
        e.preventDefault();
        all[e.shiftKey ? all.length - 1 : 0]?.focus();
      }
    }
  };
  const btn = 'border border-st-line px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors hover:border-st-ink hover:bg-st-ink hover:text-st-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-st-oxide';

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-3 text-st-ink sm:p-6">
      <div aria-hidden onClick={onClose} data-cursor="Close" className="absolute inset-0 bg-st-ink/45" style={{ animation: 'sheet-fade .3s ease' }} />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="svc-sheet-title" tabIndex={-1} onKeyDown={onKey} className="relative flex max-h-full w-full max-w-[860px] flex-col border border-st-ink bg-st-paper shadow-[10px_10px_0_rgba(27,29,26,0.14)] outline-none">
        <div className="flex flex-none items-center justify-between gap-4 border-b border-st-line px-4 py-2.5 sm:px-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-st-mute">
            File 03 · Sheet <span className="text-st-oxide">{no(i)}</span> of {no(n - 1)}
          </p>
          <button type="button" onClick={onClose} className={btn}>
            Close
          </button>
        </div>
        <div ref={page} className="grid min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-thin md:grid-cols-[minmax(0,1fr)_250px]">
          <div className="px-4 py-6 sm:px-6 sm:py-8" aria-live="polite">
            <h3 id="svc-sheet-title" className="font-name text-[clamp(1.9rem,4.4vw,3.1rem)] font-extrabold leading-[1] tracking-[-0.035em]">
              {s.title}
            </h3>
            <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-st-mute">{s.text}</p>
            <div key={i} className="mt-6">
              <ServiceFigure i={i} />
            </div>
            <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">What it covers</p>
            <ol className="mt-3 border-t border-st-line">
              {s.points.map((pt, k) => (
                <li key={pt} className="flex items-baseline gap-4 border-b border-st-line py-3 text-[15px] font-medium">
                  <span aria-hidden className="font-mono text-[11px] font-normal text-st-oxide">
                    {no(k)}
                  </span>
                  {pt}
                </li>
              ))}
            </ol>
          </div>
          <aside className="flex flex-col gap-6 border-t border-st-line bg-[#E9E4DA] px-4 py-6 sm:px-6 md:border-l md:border-t-0">
            <IsoIcon key={i} i={i} className="hidden h-36 w-full md:block" />
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">Related tools, from the CV</p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {s.tools.map((t) => (
                  <li key={t} className="border border-st-ink/20 bg-st-paper px-2 py-1 font-mono text-[11px]">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <p aria-hidden className="mt-auto hidden -rotate-3 self-start border-2 border-st-oxide px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-st-oxide md:block">
              One pipeline
            </p>
          </aside>
        </div>
        <div className="flex flex-none items-center justify-between gap-3 border-t border-st-line px-4 py-3 sm:px-6">
          <button type="button" onClick={() => turn(-1)} className={btn}>
            ← Previous
          </button>
          <p aria-hidden className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute sm:block">
            Arrow keys turn the sheets
          </p>
          <button type="button" onClick={() => turn(1)} className={btn}>
            Next →
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
