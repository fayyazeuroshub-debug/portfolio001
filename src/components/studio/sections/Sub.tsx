'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { BLEED, EASE, MaskWords, PAD, Reveal, clamp, ramp, useEnter, usePassProgress } from '../kit';
import type { RefObject } from 'react';

const SQUARES = 48;
const rnd = (n: number) => {
  const s = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return s - Math.floor(s);
};

/** A row of squares along a rule, one to each quarter column, that switch off at random as it enters. */
function PixelRule() {
  const [ref, state] = useEnter<HTMLDivElement>(0.2);
  return (
    <div ref={ref} aria-hidden className="relative h-2 border-t border-st-line">
      {state !== 'idle' && (
        <div className="absolute inset-x-0 top-0 grid h-full" style={{ gridTemplateColumns: `repeat(${SQUARES}, 1fr)` }}>
          {Array.from({ length: SQUARES }, (_, i) => (
            <i key={i} className={rnd(i) > 0.72 ? 'bg-st-oxide' : 'bg-st-ink'} style={{ transform: `scaleY(${state === 'wait' ? 1 : 0})`, transformOrigin: '50% 0', opacity: 0.25 + rnd(i * 3) * 0.75, transition: `transform .5s ${EASE} ${Math.round(i * 9 + rnd(i * 7) * 420)}ms` }} />
          ))}
        </div>
      )}
    </div>
  );
}

/** A part of a section: a ruled, numbered sub-heading with a note, then its content from frame line to frame line. */
export function Sub({ n, title, note, children, className = '' }: { n: string; title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`${BLEED} ${className}`}>
      <PixelRule />
      <div className="grid gap-3 pb-8 pt-6 lg:grid-cols-12 lg:items-end lg:gap-0">
        <div className={`${PAD} lg:col-span-8`}>
          <Reveal>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-st-oxide">[{n}]</p>
          </Reveal>
          <h3 className="mt-3 font-name text-[clamp(1.6rem,3vw,2.6rem)] font-extrabold leading-[1.02] tracking-[-0.035em]">
            <MaskWords text={title} />
          </h3>
        </div>
        {note && (
          <Reveal delay={120} className={`${PAD} text-sm leading-relaxed text-st-mute lg:col-span-4`}>
            {note}
          </Reveal>
        )}
      </div>
      {children}
    </div>
  );
}

/** Small caption that says a drawing is an illustration, not a record. */
export function Illustrative({ children = 'Illustration, no client data' }: { children?: ReactNode }) {
  return (
    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute">
      <span aria-hidden>◌ </span>
      {children}
    </p>
  );
}

/** A step (0 to n-1) that follows the element through the screen, both ways, until the visitor picks one; the next scroll step takes over again. */
export function useStage(ref: RefObject<HTMLElement | null>, n: number, from = 0.3, to = 0.66) {
  const p = usePassProgress(ref);
  const auto = clamp(Math.floor(ramp(p, from, to) * n), 0, n - 1);
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => setPick(null), [auto]);
  return [pick ?? auto, setPick] as const;
}
