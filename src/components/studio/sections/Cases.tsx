'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { cases, type Basis } from '@/data/studio';
import { BLEED, FRAME, Head, Marks, PAD, Reveal } from '../kit';
import { CaseDays } from './Details';

const BASIS: Record<Basis, string> = { verified: '● Verified report', cv: '● From CV', placeholder: '◌ Placeholder' };

/** 08 Case studies: ruled rows that open into Challenge → Action → Outcome. A small preview follows the pointer over a closed row. */
export function Cases() {
  const [open, setOpen] = useState<string | null>(cases[0].id);
  const [peek, setPeek] = useState<{ id: string; x: number; y: number } | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  const onMove = (id: string) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || open === id) return setPeek(null);
    const r = listRef.current?.getBoundingClientRect();
    if (r) setPeek({ id, x: e.clientX - r.left, y: e.clientY - r.top });
  };
  const peekCase = peek && cases.find((c) => c.id === peek.id);

  return (
    <section id="cases" aria-labelledby="cases-title" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} py-20 md:py-28`}>
          <Head id="cases" n="08" label="Case studies" title="Challenge, action, outcome." intro="Each case states where its facts come from. Client names stay private, and missing results are left as placeholders, never estimated." />

          <ol ref={listRef} className={`relative mt-12 border-t border-st-ink ${BLEED}`} onPointerLeave={() => setPeek(null)}>
            {cases.map((c, i) => {
              const on = open === c.id;
              const ph = c.basis === 'placeholder';
              return (
                <Reveal as="li" key={c.id} delay={i * 60} className="border-b border-st-line">
                  <h3>
                    <button
                      type="button"
                      aria-expanded={on}
                      aria-controls={`case-${c.id}`}
                      onClick={() => setOpen(on ? null : c.id)}
                      onPointerMove={onMove(c.id)}
                      data-cursor={on ? 'Close' : 'Open'}
                      className="group grid w-full grid-cols-[2.5rem_1fr_auto] items-center gap-4 px-4 py-6 text-left sm:px-6 lg:px-8 transition-colors hover:bg-st-paper/70 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide md:grid-cols-[3.5rem_1fr_auto] md:gap-6 lg:grid-cols-[3.5rem_minmax(0,1fr)_auto_auto] md:py-7"
                    >
                      <span className="font-mono text-[11px] text-st-oxide">[{String(i + 1).padStart(2, '0')}]</span>
                      <span>
                        <span className={`block font-name text-xl font-extrabold leading-tight tracking-tight transition-transform duration-500 group-hover:translate-x-1 md:text-[1.75rem] ${ph ? 'text-st-mute' : ''}`}>{c.title}</span>
                        <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute">{c.context}</span>
                      </span>
                      <span className="hidden flex-wrap justify-end gap-1.5 lg:flex">
                        <span className={`border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] ${ph ? 'border-dashed border-st-ink/30 text-st-mute' : 'border-st-ink/25'}`}>{BASIS[c.basis]}</span>
                        {c.tags.map((t) => (
                          <span key={t} className="border border-st-line px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-st-mute">
                            {t}
                          </span>
                        ))}
                      </span>
                      <span aria-hidden className="grid h-9 w-9 place-items-center border border-st-line text-lg transition-[transform,background-color,color] duration-300 group-hover:bg-st-ink group-hover:text-st-paper" style={{ transform: on ? 'rotate(45deg)' : 'none' }}>
                        +
                      </span>
                    </button>
                  </h3>
                  {/* Accordion body: grid rows 0fr → 1fr for a smooth height change. */}
                  <div id={`case-${c.id}`} role="region" aria-labelledby={undefined} aria-label={c.title} className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none" style={{ gridTemplateRows: on ? '1fr' : '0fr' }} inert={!on}>
                    <div className="overflow-hidden">
                      <div className="grid gap-8 pb-10 md:grid-cols-3 md:gap-0">
                        {(
                          [
                            ['Challenge', [c.challenge]],
                            ['Action', c.action],
                            ['Outcome', c.outcome],
                          ] as const
                        ).map(([k, items], j) => (
                          <div key={k} className={`${PAD} ${j ? 'md:border-l md:border-st-line' : ''}`} style={{ opacity: on ? 1 : 0, transform: on ? 'none' : 'translateY(10px)', transition: `opacity .5s ease ${on ? 120 + j * 90 : 0}ms, transform .7s cubic-bezier(.2,.8,.2,1) ${on ? 120 + j * 90 : 0}ms` }}>
                            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-st-oxide">
                              {k}
                              {j < 2 && <span aria-hidden>→</span>}
                            </p>
                            <ul className="mt-3 space-y-2 text-[15px] leading-relaxed">
                              {items.map((t) => (
                                <li key={t} className={k === 'Outcome' && c.basis === 'verified' ? 'font-name text-lg font-extrabold tracking-tight' : 'text-st-ink/85'}>
                                  {t}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                      {c.id === 'sprint' && <CaseDays k="bids" on={on} />}
                      {c.id === 'followups' && <CaseDays k="followUps" on={on} />}
                      <div className={`flex flex-wrap gap-1.5 pb-8 lg:hidden ${PAD}`}>
                        <span className="border border-st-ink/25 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]">{BASIS[c.basis]}</span>
                        {c.tags.map((t) => (
                          <span key={t} className="border border-st-line px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-st-mute">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
            {/* Hover preview (pointer only, decorative: the row itself carries the same text). */}
            {peekCase && peek && (
              <li aria-hidden className="pointer-events-none absolute z-10 hidden w-72 border border-st-ink bg-st-paper p-4 shadow-[8px_8px_0_rgba(27,29,26,0.1)] md:block" style={{ left: peek.x + 22, top: peek.y + 18, animation: 'svc-up .25s ease' }}>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-st-oxide">{BASIS[peekCase.basis]}</p>
                <p className="mt-2 text-sm leading-snug">{peekCase.challenge}</p>
                <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute">Click to open the case</p>
              </li>
            )}
          </ol>
        </div>
      </div>
    </section>
  );
}
