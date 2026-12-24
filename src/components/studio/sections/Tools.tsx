'use client';

import { useRef, useState } from 'react';
import { skillGroups } from '@/data/profile';
import { BLEED, FRAME, Head, Marks, PAD, Reveal, usePassProgress } from '../kit';
import { FillWords } from '../AboutReveal';

/** Tools named in the CV, with the group the CV puts them in. Upwork comes from the role and the report. */
const pick = (names: string[]) =>
  names.flatMap((n) => {
    const g = skillGroups.find((x) => x.items.some((i) => i === n || i.startsWith(n)));
    return g ? [{ name: n, group: g.title }] : [];
  });

import { ToolMap } from './BidDesk';

const UPWORK = 'Bids and client threads';

/** Three rows, by the kind of work: running the pipeline, talking and measuring, writing and making. */
const ROWS = [
  [{ name: 'Upwork', group: UPWORK }, ...pick(['HubSpot', 'Zoho CRM', 'Notion', 'Trello', 'Asana', 'Monday.com', 'Jira'])],
  pick(['Slack', 'Google Meet', 'Calendly', 'Google Workspace', 'Excel', 'Google Analytics', 'MS Office']),
  pick(['ChatGPT', 'Grammarly AI', 'Google Gemini', 'Microsoft Copilot', 'Canva', 'Adobe Photoshop', 'CapCut', 'ElevenLabs']),
];
/** Where each row starts and how far it travels (% of its width) while the section passes. */
const DRIFT = [
  [-3, -20],
  [-24, 20],
  [-8, -20],
];

/** 06 Tools: three rows of tool cards drifting against each other with the scroll. Pointing at a card, or tabbing to it, marks its group in the list below. */
export function Tools() {
  const ref = useRef<HTMLDivElement>(null);
  const p = usePassProgress(ref);
  const [lit, setLit] = useState<string | null>(null);
  return (
    <section id="tools" aria-labelledby="tools-title" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} pt-20 md:pt-28`}>
          <Head id="tools" n="06" label="Tools" title="The tools behind the pipeline." intro={<FillWords className="text-[17px] font-medium leading-[1.45] text-st-ink lg:text-lg" text="CRM, task boards, calls, spreadsheets and AI writing aids, as listed in the CV. Point at a tool to find its group below." />} />
        </div>
        <div ref={ref} role="group" aria-label="Tools" className="mt-12 border-t border-st-line" onPointerLeave={() => setLit(null)}>
          {ROWS.map((items, i) => (
            <Reveal key={i} delay={i * 110} y={34}>
              <Row items={items} shift={DRIFT[i][0] + p * DRIFT[i][1]} lit={lit} onLit={setLit} />
            </Reveal>
          ))}
        </div>
        <div className={`${PAD} pb-20 md:pb-28`}>
          <dl className={`mt-14 grid cells border-y border-st-line md:grid-cols-2 lg:grid-cols-3 ${BLEED}`}>
            {skillGroups.map((g, i) => (
              <Reveal key={g.title} delay={i * 50} className={`relative py-5 ${PAD} ${lit === g.title ? 'bg-st-sand' : 'bg-st-paper'}`}>
                <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] origin-left bg-st-oxide transition-transform duration-500 ease-out" style={{ transform: `scaleX(${lit === g.title ? 1 : 0})` }} />
                <dt className="flex items-baseline gap-3 font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">
                  <span className="text-st-oxide">{String(i + 1).padStart(2, '0')}</span>
                  {g.title}
                </dt>
                <dd className="mt-3 text-sm leading-relaxed">{g.items.join(' · ')}</dd>
              </Reveal>
            ))}
          </dl>
          <ToolMap />
        </div>
      </div>
    </section>
  );
}

type Tool = { name: string; group: string };

function Row({ items, shift, lit, onLit }: { items: Tool[]; shift: number; lit: string | null; onLit: (g: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  // Tabbing into a row holds it still and brings the card into view; the drift resumes afterwards.
  const [held, setHeld] = useState(false);
  const card = (t: Tool, i: number, copy: boolean) => (
    <li key={`${t.name}-${copy ? 'copy' : 'main'}`} aria-hidden={copy || undefined} className="flex-none border-r border-st-line">
      <button
        type="button"
        tabIndex={copy ? -1 : 0}
        aria-label={`${t.name}, ${t.group}`}
        onPointerEnter={() => onLit(t.group)}
        onFocus={(e) => {
          onLit(t.group);
          const el = e.currentTarget;
          if (!el.matches(':focus-visible')) return;
          setHeld(true);
          requestAnimationFrame(() => {
            if (box.current) box.current.scrollLeft = Math.max(0, (el.parentElement?.offsetLeft ?? 0) - 48);
          });
        }}
        onBlur={() => {
          onLit(null);
          setHeld(false);
          if (box.current) box.current.scrollLeft = 0;
        }}
        onClick={() => onLit(t.group)}
        className={`group relative block min-w-[210px] px-5 py-5 text-left transition-colors duration-300 hover:bg-st-paper focus-visible:bg-st-paper focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide md:min-w-[270px] md:px-6 md:py-6 ${lit === t.group ? 'bg-st-paper' : ''}`}
      >
        <span className="flex items-center justify-between gap-6 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.12em] text-st-mute">
          {t.group}
          <span aria-hidden className={`h-1.5 w-1.5 flex-none transition-colors duration-300 group-hover:bg-st-oxide group-focus-visible:bg-st-oxide ${lit === t.group ? 'bg-st-oxide' : 'bg-st-ink/20'}`} />
        </span>
        <span className="mt-4 block whitespace-nowrap font-name text-2xl font-extrabold tracking-[-0.03em] md:text-[2rem]">{t.name}</span>
      </button>
    </li>
  );
  return (
    <div ref={box} className="relative overflow-hidden border-b border-st-line">
      <ul className="flex w-max will-change-transform motion-reduce:!transform-none" style={{ transform: held ? 'none' : `translateX(${shift.toFixed(2)}%)` }}>
        {items.map((t, i) => card(t, i, false))}
        {items.map((t, i) => card(t, i, true))}
      </ul>
    </div>
  );
}
