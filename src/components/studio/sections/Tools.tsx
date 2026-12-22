'use client';

import { useRef } from 'react';
import { skillGroups } from '@/data/profile';
import { FRAME, Head, Marks, PAD, Reveal, usePassProgress } from '../kit';

/** Tools named in the CV, with the group the CV puts them in. Upwork comes from the role and the report. */
const pick = (names: string[]) =>
  names.flatMap((n) => {
    const g = skillGroups.find((x) => x.items.some((i) => i === n || i.startsWith(n)));
    return g ? [{ name: n, group: g.title }] : [];
  });

const ROW_A = [{ name: 'Upwork', group: 'Bidding, invitations and client threads' }, ...pick(['HubSpot', 'Zoho CRM', 'Notion', 'Trello', 'Asana', 'Monday.com', 'Jira', 'Google Workspace'])];
const ROW_B = pick(['Slack', 'Google Meet', 'Calendly', 'Excel', 'Google Analytics', 'ChatGPT', 'Microsoft Copilot', 'Canva', 'Adobe Photoshop']);

/** 06 Tools: two rows of tool cards drifting in opposite directions with the scroll, then the full list by group. */
export function Tools() {
  const ref = useRef<HTMLDivElement>(null);
  const p = usePassProgress(ref);
  return (
    <section id="tools" aria-labelledby="tools-title" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} pt-20 md:pt-28`}>
          <Head id="tools" n="06" label="Tools" title="The tools behind the pipeline." intro="CRM, task boards, calls, spreadsheets and AI writing aids, as listed in the CV. Grouped the same way below." />
        </div>
        <div ref={ref} className="mt-12 space-y-3 overflow-hidden py-2" aria-label="Tools">
          <Row items={ROW_A} shift={-4 - p * 18} />
          <Row items={ROW_B} shift={-22 + p * 18} />
        </div>
        <div className={`${PAD} pb-20 pt-14 md:pb-28`}>
          <dl className="grid gap-px border border-st-line bg-st-line md:grid-cols-2 xl:grid-cols-3">
            {skillGroups.map((g, i) => (
              <Reveal key={g.title} delay={i * 50} className="bg-st-paper p-5">
                <dt className="flex items-baseline gap-3 font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">
                  <span className="text-st-oxide">{String(i + 1).padStart(2, '0')}</span>
                  {g.title}
                </dt>
                <dd className="mt-3 text-sm leading-relaxed">{g.items.join(' · ')}</dd>
              </Reveal>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

function Row({ items, shift }: { items: { name: string; group: string }[]; shift: number }) {
  const card = (t: { name: string; group: string }, i: number, hidden: boolean) => (
    <li key={`${t.name}-${hidden ? 'h' : 'v'}-${i}`} aria-hidden={hidden || undefined} className="group w-[230px] flex-none border border-st-line bg-st-paper p-4 transition-colors duration-300 hover:border-st-ink hover:bg-st-bg md:w-[260px]">
      <p className="flex justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute">
        <span className="text-st-oxide">{String(i + 1).padStart(2, '0')}</span>
        <span className="transition-transform duration-300 group-hover:translate-x-0.5">↗</span>
      </p>
      <p className="mt-6 font-name text-xl font-extrabold tracking-tight">{t.name}</p>
      <p className="mt-1 text-xs text-st-mute">{t.group}</p>
    </li>
  );
  return (
    <ul className="flex w-max gap-3 px-4 will-change-transform motion-reduce:!transform-none sm:px-6 lg:px-8" style={{ transform: `translateX(${shift.toFixed(2)}%)` }}>
      {items.map((t, i) => card(t, i, false))}
      {items.map((t, i) => card(t, i, true))}
    </ul>
  );
}
