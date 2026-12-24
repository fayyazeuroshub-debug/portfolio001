'use client';

import { scrollPageTo } from '../scroll';
import { useEffect, useRef, useState } from 'react';
import { processSteps, services } from '@/data/studio';
import { LeadBoard } from './BidDesk';
import { BLEED, FRAME, Head, Marks, NAV_H, PAD, Reveal, clamp, ramp, usePinnable, useRunProgress } from '../kit';

const TITLE = 'A daily cadence, in five steps.';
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

  /** Scrolls to where a step is the active one (the scroll position is what drives the cards). */
  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const run = el.offsetHeight - (window.innerHeight - NAV_H);
    const at = 0.06 + (i / (processSteps.length - 1)) * 0.88;
    scrollPageTo(el.getBoundingClientRect().top + window.scrollY - NAV_H + run * at);
  };

  if (!pin) {
    return (
      <section id="process" aria-labelledby="process-title" className="relative">
        <div className={`${FRAME} border-t border-st-line`}>
          <Marks />
          <div className={`${PAD} py-20 md:py-28`}>
            <Head id="process" n="04" label="Process" title={TITLE} intro={INTRO} />
            <ol className={`mt-12 grid cells border-y border-st-line md:grid-cols-2 ${BLEED}`}>
              {processSteps.map((s, i) => (
                <Reveal as="li" key={s.n} delay={i * 60} className="bg-st-paper md:last:col-span-2">
                  <Card i={i} state="list" />
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="process" ref={ref} aria-labelledby="process-title" className="relative h-[calc(360svh-56px)]">
      <div className={`${FRAME} sticky top-[56px] flex h-[calc(100svh-56px)] flex-col overflow-hidden border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} pt-10 [@media(max-height:800px)]:pt-6`}>
          <Head id="process" n="04" label="Process" title={TITLE} intro={INTRO} />
        </div>
        <div ref={viewRef} className="relative mt-10 min-h-0 flex-1 overflow-hidden pb-8 [@media(max-height:800px)]:mt-4 [@media(max-height:800px)]:pb-4">
          {/* Marker, line and card travel together; a little over three cards show at once. */}
          <ol ref={trackRef} aria-label="Steps" className={`grid h-full w-full auto-cols-[30%] grid-flow-col gap-5 will-change-transform ${PAD}`} style={{ transform: `translateX(${(-dist * k).toFixed(1)}px)` }}>
            {processSteps.map((s, i) => {
              const at = k * (processSteps.length - 1);
              // Each card settles in as it reaches the centre.
              const near = 1 - clamp(Math.abs(at - i) - 0.6, 0, 1);
              return (
                <li key={s.n} aria-current={i === active ? 'step' : undefined} className="flex h-full min-h-0 flex-col">
                  <div className="relative mb-4 flex-none">
                    <span aria-hidden className="absolute -right-5 left-0 top-1/2 h-px bg-st-line" />
                    <span aria-hidden className="absolute -right-5 left-0 top-1/2 h-[2px] origin-left bg-st-oxide" style={{ transform: `scaleX(${clamp(at - i + (i === processSteps.length - 1 ? 1 : 0)).toFixed(3)})` }} />
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      className={`relative flex items-center gap-2 bg-st-bg py-1.5 pr-3 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors duration-300 hover:text-st-oxide focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide ${i === active ? 'text-st-ink' : 'text-st-mute'}`}
                    >
                      <span aria-hidden className={`h-2.5 w-2.5 flex-none transition-colors duration-300 ${i <= active ? 'bg-st-oxide' : 'border border-st-ink/40'}`} />
                      Step {s.n}
                    </button>
                  </div>
                  <div className={`min-h-0 flex-1 border bg-st-paper transition-[border-color,box-shadow] duration-500 ${i === active ? 'border-st-oxide shadow-[8px_8px_0_rgb(var(--st-ink)/0.07)]' : 'border-st-line'}`} style={{ opacity: 0.55 + near * 0.45 }}>
                    <Card i={i} state={i < active ? 'done' : i === active ? 'now' : 'next'} />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** 04.1: one opportunity followed across the board. */
export function ProcessDetail() {
  return (
    <section aria-label="Pipeline board" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} py-20 md:py-28`}>
          <LeadBoard />
        </div>
      </div>
    </section>
  );
}

/** The service each step belongs to, for its tools. */
const SERVICE = [0, 1, 2, 3, 5];

type State = 'done' | 'now' | 'next' | 'list';
const STATUS: Record<State, string> = { done: '✓ Done', now: '● Active', next: '○ Next', list: '' };

function Card({ i, state }: { i: number; state: State }) {
  const s = processSteps[i];
  const on = state !== 'next';
  return (
    <article className="flex h-full flex-col justify-between gap-6 px-4 py-6 sm:px-6 lg:px-8 [@media(max-height:800px)]:gap-3 [@media(max-height:800px)]:py-4">
      <div>
        <p className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-st-mute">
          <span>{s.title}</span>
          <span className={on ? 'text-st-oxide' : ''}>{STATUS[state]}</span>
        </p>
        <p aria-hidden className={`mt-5 font-name text-[clamp(3.2rem,6.4vw,6rem)] font-extrabold leading-none tracking-[-0.05em] transition-colors duration-500 [@media(max-height:800px)]:mt-2 [@media(max-height:800px)]:text-[2.4rem] ${state === 'now' ? 'text-st-oxide' : 'text-st-ink/10'}`}>
          {s.n}
        </p>
        <h3 className="mt-2 font-name text-2xl font-extrabold tracking-tight md:text-3xl">{s.title}</h3>
        <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-st-mute [@media(max-height:800px)]:mt-1 [@media(max-height:800px)]:text-sm">{s.text}</p>
        <ul className="mt-5 border-t border-st-line [@media(max-height:700px)]:hidden">
          {s.checks.map((c, j) => (
            <li key={c} className="flex items-center gap-3 border-b border-st-line py-2 text-sm">
              <svg viewBox="0 0 12 12" className="h-3 w-3 flex-none" aria-hidden>
                <path d="M1.5 6.5 4.6 9.5 10.5 2.5" pathLength={1} fill="none" stroke="rgb(var(--st-oxide))" strokeWidth="1.8" strokeDasharray="1" strokeDashoffset={on ? 0 : 1} style={{ transition: `stroke-dashoffset .4s ease ${on ? j * 110 : 0}ms` }} />
              </svg>
              {c}
            </li>
          ))}
        </ul>
      </div>
      <div>
      <ul aria-label="Tools" className="mb-3 flex flex-wrap gap-1.5 [@media(max-height:800px)]:hidden">
        {services[SERVICE[i]].tools.map((t) => (
          <li key={t} className="border border-st-line px-2 py-1 font-mono text-[10px]">
            {t}
          </li>
        ))}
      </ul>
      <p className="text-sm font-medium">
        <span className="mr-2 font-mono text-[10px] font-normal uppercase tracking-[0.16em] text-st-oxide">Output</span>
        {OUTPUT[i]}
      </p>
      </div>
    </article>
  );
}
