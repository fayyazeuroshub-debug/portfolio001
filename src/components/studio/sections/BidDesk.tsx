'use client';

import { useEffect, useRef, useState } from 'react';
import { services } from '@/data/studio';
import { EASE, PAD, Reveal, useEnter } from '../kit';
import { Illustrative, Sub, useStage } from './Sub';

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide';
const CAP = 'font-mono text-[10px] uppercase tracking-[0.14em]';
const no = (i: number) => String(i + 1).padStart(2, '0');

/** The checks named in the CV and the report's daily format. */
const CHECKS = [
  { k: 'Scope', q: 'Is the work described clearly enough to plan?' },
  { k: 'Budget', q: 'Does the budget match what is being asked for?' },
  { k: 'Timeline', q: 'Can it be delivered by the date the client needs?' },
  { k: 'Competition', q: 'How crowded is the post already?' },
  { k: 'Profile match', q: 'Which profile is the strongest fit for this job?' },
];

/** 03.1 The checks before a bid. They tick themselves on entering; after that the visitor can switch any of them. */
export function BidChecks() {
  const [ref, state] = useEnter<HTMLDivElement>(0.35);
  const [on, setOn] = useState<boolean[]>(CHECKS.map(() => true));
  const touched = useRef(false);
  useEffect(() => {
    if (state === 'wait') setOn(CHECKS.map(() => false));
    if (state !== 'in') return;
    const t = CHECKS.map((_, i) => setTimeout(() => !touched.current && setOn((o) => o.map((v, j) => v || j === i)), 350 + i * 320));
    return () => t.forEach(clearTimeout);
  }, [state]);
  const open = CHECKS.filter((_, i) => !on[i]);
  const pass = open.length === 0;

  return (
    <Sub n="03.1" title="Five checks before a bid." note="Research comes first, so time goes to jobs that fit. Switch a check off to see what happens to the decision.">
      <div ref={ref} className="grid border-y border-st-line bg-st-paper lg:grid-cols-12">
        <ul className="divide-y divide-st-line lg:col-span-8 lg:border-r lg:border-st-line">
          {CHECKS.map((c, i) => (
            <li key={c.k}>
              <button
                type="button"
                role="switch"
                aria-checked={on[i]}
                onClick={() => {
                  touched.current = true;
                  setOn((o) => o.map((v, j) => (j === i ? !v : v)));
                }}
                className={`group grid w-full grid-cols-[2rem_1fr_auto] items-center gap-3 py-4 text-left transition-colors duration-300 hover:bg-st-sand/60 sm:grid-cols-[3rem_10rem_1fr_auto] ${PAD} ${FOCUS}`}
              >
                <span className="font-mono text-[11px] text-st-oxide">{no(i)}</span>
                <span className="font-name text-lg font-extrabold tracking-tight md:text-xl">{c.k}</span>
                <span className="col-span-2 col-start-2 row-start-2 text-sm text-st-mute sm:col-span-1 sm:col-start-3 sm:row-start-1">{c.q}</span>
                <span aria-hidden className={`grid h-7 w-7 place-items-center border transition-colors duration-300 ${on[i] ? 'border-st-oxide bg-st-oxide' : 'border-st-ink/30'}`}>
                  <svg viewBox="0 0 12 12" className="h-3.5 w-3.5">
                    <path d="M1.5 6.5 4.6 9.5 10.5 2.5" pathLength={1} fill="none" stroke="rgb(var(--st-paper))" strokeWidth="1.8" strokeDasharray="1" strokeDashoffset={on[i] ? 0 : 1} style={{ transition: 'stroke-dashoffset .35s ease' }} />
                  </svg>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className={`flex flex-col justify-between gap-8 border-t border-st-line py-6 transition-colors duration-500 lg:col-span-4 lg:border-t-0 ${PAD} ${pass ? 'bg-st-oxide text-st-paper' : 'bg-st-sand'}`}>
          <div className="flex items-center justify-between">
            <p className={CAP}>Decision</p>
            <p className={`${CAP} tabular-nums`}>
              {CHECKS.length - open.length} / {CHECKS.length}
            </p>
          </div>
          <div aria-live="polite">
            <p className="font-name text-[clamp(1.8rem,3vw,2.6rem)] font-extrabold leading-none tracking-[-0.035em]">{pass ? 'Write the proposal.' : 'Hold the bid.'}</p>
            <p className={`mt-3 text-sm leading-relaxed ${pass ? 'text-st-paper/80' : 'text-st-mute'}`}>{pass ? 'Every check is clear, so the job earns a tailored proposal.' : `Still open: ${open.map((c) => c.k.toLowerCase()).join(', ')}.`}</p>
          </div>
          <div aria-hidden className="grid grid-cols-5 gap-1">
            {CHECKS.map((c, i) => (
              <span key={c.k} className="h-2 overflow-hidden bg-current/15" style={{ background: pass ? 'rgb(var(--st-paper) / .25)' : 'rgb(var(--st-ink) / .12)' }}>
                <span className={`block h-full origin-left ${pass ? 'bg-st-paper' : 'bg-st-oxide'}`} style={{ transform: `scaleX(${on[i] ? 1 : 0})`, transition: `transform .5s ${EASE}` }} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </Sub>
  );
}

const PARTS = [
  { k: 'Opening', line: 'You need [the task in the post] ready by [the client’s date].', why: 'Starts with the client’s problem, in the client’s own terms. The introduction can wait.' },
  { k: 'Requirements', line: 'From your post, the work covers [requirement], [requirement] and [requirement].', why: 'Shows the post was read in full before anything was offered.' },
  { k: 'Plan', line: 'First [step one], then [step two], with an update after each.', why: 'A clear, relevant plan the client can picture and question.' },
  { k: 'Fit', line: 'The closest match on this profile is [relevant work].', why: 'Sent from the best-matched profile, with only the experience that applies.' },
  { k: 'Next step', line: 'One question before we start: [the detail still missing]?', why: 'Ends with something easy to answer, which is how a conversation opens.' },
];

/** 03.2 A proposal taken apart: its lines are written in one part at a time as the page scrolls. */
export function ProposalAnatomy() {
  const ref = useRef<HTMLDivElement>(null);
  const [at, pick] = useStage(ref, PARTS.length);
  return (
    <Sub n="03.2" title="Anatomy of a tailored proposal." note="A five-part layout that puts the client’s problem first. The brackets are filled from the client’s own post." className="mt-20 md:mt-28">
      <div ref={ref} className="grid border-y border-st-line lg:grid-cols-12">
        <div className={`flex items-center bg-st-sand py-10 lg:col-span-7 lg:border-r lg:border-st-line ${PAD}`}>
          <div className="mx-auto w-full max-w-[560px] border border-st-ink/60 bg-st-paper shadow-[10px_10px_0_rgba(27,29,26,0.08)]">
            <div className="flex items-center justify-between gap-3 border-b border-st-line px-4 py-2.5 sm:px-6">
              <p className={CAP}>Proposal</p>
              <Illustrative>Layout only</Illustrative>
            </div>
            <ol className="px-4 py-3 sm:px-6">
              {PARTS.map((s, i) => {
                const done = i <= at, now = i === at;
                return (
                  <li key={s.k} className="relative grid min-h-[72px] grid-cols-[1.75rem_1fr] items-center gap-2 py-2">
                    <span aria-hidden className="absolute inset-y-1 -left-2 -right-2 origin-left border-l-2 border-st-oxide bg-st-oxide/10 sm:-left-3 sm:-right-3" style={{ transform: `scaleX(${now ? 1 : 0})`, transition: `transform .6s ${EASE}` }} />
                    <span className={`relative font-mono text-[11px] transition-colors ${done ? 'text-st-oxide' : 'text-st-ink/60'}`}>{no(i)}</span>
                    <span className="relative">
                      <span className="block text-[14px] leading-snug sm:text-[15px]" style={{ clipPath: `inset(0 ${done ? 0 : 100}% 0 0)`, transition: 'clip-path .8s cubic-bezier(.3,0,.2,1)' }}>
                        {s.line}
                      </span>
                      {/* Faint ruling where a line has not been written yet. */}
                      <span aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-2 transition-opacity duration-300" style={{ opacity: done ? 0 : 1 }}>
                        <i className="h-px w-[86%] bg-st-ink/20" />
                        <i className="h-px w-[58%] bg-st-ink/20" />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
        <ol className="divide-y divide-st-line border-t border-st-line bg-st-paper lg:col-span-5 lg:border-t-0">
          {PARTS.map((s, i) => {
            const now = i === at;
            return (
              <li key={s.k}>
                <button type="button" aria-expanded={now} onClick={() => pick(i)} className={`flex w-full gap-4 py-4 text-left transition-colors duration-300 hover:bg-st-sand/60 ${PAD} ${FOCUS}`}>
                  <span className="pt-1 font-mono text-[11px] text-st-oxide">{no(i)}</span>
                  <span className="block flex-1">
                    <span className={`flex items-center justify-between font-name text-lg font-extrabold tracking-tight transition-colors md:text-xl ${now ? 'text-st-ink' : 'text-st-ink/60'}`}>
                      {s.k}
                      <span aria-hidden className={`h-2 w-2 transition-colors duration-300 ${now ? 'bg-st-oxide' : 'border border-st-ink/30'}`} />
                    </span>
                    <span className="grid transition-[grid-template-rows] duration-500 ease-out motion-reduce:transition-none" style={{ gridTemplateRows: now ? '1fr' : '0fr' }}>
                      <span className="overflow-hidden">
                        <span className="block max-w-[42ch] pb-1 pt-2 text-sm leading-relaxed text-st-mute">{s.why}</span>
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </Sub>
  );
}

const STAGES = [
  { k: 'Found', did: 'Picked from the job feed or an invitation', rest: 3 },
  { k: 'Qualified', did: 'Scope, budget, timeline and competition checked', rest: 2 },
  { k: 'Proposed', did: 'Tailored proposal sent from the best-matched profile', rest: 2 },
  { k: 'Following up', did: 'Thread monitored daily, messages kept personal', rest: 1 },
  { k: 'In discussion', did: 'Meeting booked and the team brought in', rest: 0 },
];

/** 04.1 One lead crossing the board. The card moves a column at a time with the scroll, or by the buttons. */
export function LeadBoard() {
  const ref = useRef<HTMLDivElement>(null);
  const [at, pick] = useStage(ref, STAGES.length);
  const btn = `border border-st-line bg-st-paper px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors enabled:hover:border-st-ink enabled:hover:bg-st-ink enabled:hover:text-st-paper disabled:text-st-ink/35 ${FOCUS}`;
  return (
    <Sub n="04.1" title="One lead, across the board." note="How a single opportunity travels from the job feed to a conversation, and what happens to it at each stop.">
      <div ref={ref} className="border-y border-st-line">
        <div className="relative grid grid-rows-5 lg:grid-cols-5 lg:grid-rows-1">
          {STAGES.map((s, i) => (
            <div key={s.k} className={`h-[116px] border-b border-st-line transition-colors duration-500 last:border-b-0 lg:h-[330px] lg:border-b-0 lg:border-r lg:last:border-r-0 ${i === at ? 'bg-st-sand' : i < at ? 'bg-st-paper' : ''}`}>
              <p className={`flex items-center justify-between px-4 pt-3 sm:px-6 lg:px-5 lg:pt-4 ${CAP} ${i <= at ? 'text-st-ink' : 'text-st-mute'}`}>
                <span>
                  <span className="mr-2 text-st-oxide">{no(i)}</span>
                  {s.k}
                </span>
                <span aria-hidden className={`h-2 w-2 transition-colors duration-500 ${i <= at ? 'bg-st-oxide' : 'border border-st-ink/40'}`} />
              </p>
              <div aria-hidden className="hidden flex-col gap-2 px-5 pt-[146px] lg:flex">
                {Array.from({ length: s.rest }, (_, j) => (
                  <span key={j} className="block h-10 border border-st-line bg-st-bg px-3 pt-3">
                    <i className="block h-px w-3/4 bg-st-ink/20" />
                    <i className="mt-2 block h-px w-1/2 bg-st-ink/20" />
                  </span>
                ))}
              </div>
            </div>
          ))}
          {/* The lead itself: slides down the list on small screens, across the columns on large ones. */}
          <div className="lead-card absolute left-0 w-full px-4 sm:px-6 lg:w-1/5 lg:px-3" style={{ ['--i' as string]: at }}>
            <div className="border border-st-oxide bg-st-oxide px-3 py-2.5 text-st-paper shadow-[6px_6px_0_rgba(27,29,26,0.12)] lg:min-h-[112px] lg:py-3">
              <p className={`flex justify-between text-st-paper/75 ${CAP}`}>
                <span>Lead</span>
                <span className="tabular-nums">
                  {at + 1}/{STAGES.length}
                </span>
              </p>
              <p aria-live="polite" className="mt-1.5 text-[13px] font-medium leading-snug">
                {STAGES[at].did}
              </p>
            </div>
          </div>
        </div>
        <div className={`flex flex-wrap items-center justify-between gap-3 border-t border-st-line py-3 ${PAD}`}>
          <Illustrative />
          <div className="flex gap-2">
            <button type="button" className={btn} disabled={at === 0} onClick={() => pick(at - 1)}>
              ← Back
            </button>
            <button type="button" className={btn} disabled={at === STAGES.length - 1} onClick={() => pick(at + 1)}>
              Next stage →
            </button>
          </div>
        </div>
      </div>
    </Sub>
  );
}

const TOOLS = [...new Set(services.flatMap((s) => s.tools))];

/** 06.1 Which tool suits which part of the work: a grid of squares on large screens, a list on small ones. */
export function ToolMap() {
  const [ref, state] = useEnter<HTMLDivElement>(0.25);
  const [cross, setCross] = useState<[number, number] | null>(null);
  const shown = state !== 'wait';
  return (
    <Sub n="06.1" title="Where each tool earns its place." note="Upwork and tools from the CV, matched to the six services they suit." className="mt-20 md:mt-28">
      <div ref={ref} className="border-y border-st-line bg-st-paper">
        <ul className="divide-y divide-st-line lg:hidden">
          {services.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 40} className={`py-4 ${PAD}`}>
              <p className="font-name text-lg font-extrabold tracking-tight">{s.title}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {s.tools.map((t) => (
                  <li key={t} className="border border-st-line px-2 py-1 font-mono text-[11px]">
                    {t}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </ul>
        <table className="hidden w-full table-fixed border-collapse lg:table" onPointerLeave={() => setCross(null)}>
          <caption className="sr-only">Tools used for each service</caption>
          <thead>
            <tr className="border-b border-st-line">
              <th scope="col" className={`w-[25%] text-left align-bottom font-normal ${PAD} pb-3 text-st-mute ${CAP}`}>
                Service
              </th>
              {TOOLS.map((t, x) => (
                <th key={t} scope="col" className={`h-[150px] border-l border-st-line align-bottom font-normal transition-colors duration-200 ${cross?.[0] === x ? 'bg-st-sand' : ''}`}>
                  <span className={`mx-auto mb-3 block w-max rotate-180 font-mono text-[11px] tracking-[0.04em] [writing-mode:vertical-rl] ${cross?.[0] === x ? 'text-st-oxide' : ''}`}>{t}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {services.map((s, y) => (
              <tr key={s.title} className={`border-b border-st-line transition-colors duration-200 last:border-b-0 ${cross?.[1] === y ? 'bg-st-sand' : ''}`}>
                <th scope="row" className={`py-4 text-left text-[15px] font-semibold ${PAD}`}>
                  {s.title}
                </th>
                {TOOLS.map((t, x) => {
                  const has = s.tools.includes(t);
                  const hot = cross && (cross[0] === x || cross[1] === y);
                  return (
                    <td key={t} onPointerEnter={() => setCross([x, y])} className={`border-l border-st-line p-0 text-center transition-colors duration-200 ${cross?.[0] === x ? 'bg-st-sand' : ''}`}>
                      {has ? (
                        <>
                          <span aria-hidden className={`inline-block align-middle ${hot ? 'bg-st-oxide' : 'bg-st-ink'}`} style={{ width: 14, height: 14, transform: `scale(${shown ? (hot ? 1.35 : 1) : 0})`, transition: `transform .5s ${EASE} ${shown && !cross ? (x + y) * 45 : 0}ms, background-color .2s` }} />
                          <span className="sr-only">Yes</span>
                        </>
                      ) : (
                        <span aria-hidden className="inline-block h-[3px] w-[3px] bg-st-ink/20 align-middle" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Sub>
  );
}
