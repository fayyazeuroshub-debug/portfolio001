'use client';

import { useEffect, useRef, useState } from 'react';
import { processSteps } from '@/data/studio';
import { FRAME, Head, Marks, PAD, Reveal, clamp, ramp, usePinnable, useRunProgress } from '../kit';

const INTRO = 'The same five steps every working day, closed with an end-of-day report.';
/** What each step leaves behind (from the services and the report format). */
const OUTPUT = ['A shortlist worth bidding on', 'The best-matched profile chosen', 'A proposal built on the client’s problem', 'Threads kept moving, meetings booked', 'A clean hand-off and a daily EOD report'];

/**
 * 04 Process. On large screens the section pins and the step cards travel sideways with the vertical
 * scroll; the step indicator follows. On small screens (and with reduced motion) it is a vertical list.
 */
export function Process() {
  const ref = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLOListElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const pin = usePinnable();
  const p = useRunProgress(ref, pin);
  const [dist, setDist] = useState(0);

  useEffect(() => {
    if (!pin) return;
    const measure = () => {
      const t = trackRef.current, v = viewRef.current;
      if (t && v) setDist(Math.max(0, t.scrollWidth - v.clientWidth));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [pin]);

  const k = ramp(p, 0.06, 0.94);
  const active = clamp(Math.round(k * (processSteps.length - 1)), 0, processSteps.length - 1);

  if (!pin) {
    return (
      <section id="process" aria-labelledby="process-title" className="relative">
        <div className={`${FRAME} border-t border-st-line`}>
          <Marks />
          <div className={`${PAD} py-20 md:py-28`}>
            <Head id="process" n="04" label="Process" title="A daily cadence, in five steps." intro={INTRO} />
            <ol className="mt-12 grid gap-px border border-st-line bg-st-line md:grid-cols-2">
              {processSteps.map((s, i) => (
                <Reveal as="li" key={s.n} delay={i * 60} className="bg-st-paper">
                  <Card i={i} on />
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="process" ref={ref} aria-labelledby="process-title" className="relative h-[calc(300svh-65px)]">
      <div className={`${FRAME} sticky top-[65px] flex h-[calc(100svh-65px)] flex-col overflow-hidden border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} pt-10 [@media(max-height:760px)]:pt-6`}>
          <Head id="process" n="04" label="Process" title="A daily cadence, in five steps." intro={INTRO} />
          {/* Step indicator */}
          <ol aria-label="Steps" className="relative mt-8 grid grid-cols-5 border-t border-st-line">
            <span aria-hidden className="absolute -top-px left-0 h-[2px] bg-st-oxide" style={{ width: `${(k * 100).toFixed(2)}%` }} />
            {processSteps.map((s, i) => (
              <li key={s.n} aria-current={i === active ? 'step' : undefined} className={`flex items-center gap-2 pt-3 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors duration-300 ${i <= active ? 'text-st-ink' : 'text-st-ink/40'}`}>
                <span aria-hidden className={`h-1.5 w-1.5 ${i <= active ? 'bg-st-oxide' : 'border border-st-ink/40'}`} />
                Step {s.n}
              </li>
            ))}
          </ol>
        </div>
        <div ref={viewRef} className="relative mt-8 min-h-0 flex-1 overflow-hidden [@media(max-height:760px)]:mt-5">
          <ol ref={trackRef} className={`flex h-full w-max gap-5 ${PAD} pb-8 will-change-transform`} style={{ transform: `translateX(${(-dist * k).toFixed(1)}px)` }}>
            {processSteps.map((s, i) => {
              // Each card settles in as it reaches the centre.
              const near = 1 - clamp(Math.abs(k * (processSteps.length - 1) - i) - 0.6, 0, 1);
              return (
                <li key={s.n} className="h-full w-[min(34vw,440px)] flex-none border border-st-line bg-st-paper transition-shadow duration-500" style={{ opacity: 0.45 + near * 0.55, boxShadow: i === active ? '0 24px 50px -30px rgba(27,29,26,.35)' : undefined }}>
                  <Card i={i} on={i <= active} />
                </li>
              );
            })}
            <li aria-hidden className="w-[8vw] flex-none" />
          </ol>
        </div>
      </div>
    </section>
  );
}

function Card({ i, on }: { i: number; on: boolean }) {
  const s = processSteps[i];
  return (
    <article className="flex h-full flex-col justify-between gap-8 p-6 md:p-8 [@media(max-height:760px)]:p-5">
      <div>
        <p className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">
          <span>Step {s.n}</span>
          <span className={on ? 'text-st-oxide' : ''}>{on ? '● Active' : '○ Next'}</span>
        </p>
        <p aria-hidden className="mt-6 font-name text-[clamp(3.5rem,7vw,6.5rem)] font-extrabold leading-none tracking-[-0.05em] text-st-ink/10 [@media(max-height:760px)]:mt-3 [@media(max-height:760px)]:text-[3.2rem]">
          {s.n}
        </p>
        <h3 className="mt-2 font-name text-2xl font-extrabold tracking-tight md:text-3xl">{s.title}</h3>
        <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-st-mute">{s.text}</p>
      </div>
      <p className="border-t border-st-line pt-4 text-sm">
        <span className="mr-2 font-mono text-[10px] uppercase tracking-[0.16em] text-st-oxide">Output</span>
        {OUTPUT[i]}
      </p>
    </article>
  );
}
