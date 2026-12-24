'use client';

import { useRef } from 'react';
import { careerLabel, education, monthsBetween, nowYM, profile, roles } from '@/data/profile';
import { dailyLog, dailyTotals, REPORT_PERIOD } from '@/data/report';
import { Count, EASE, PAD, Reveal, ramp, useEnter, usePassProgress } from '../kit';
import { Sub } from './Sub';

const CAP = 'font-mono text-[10px] uppercase tracking-[0.14em]';
const GREEN = '#1F5A43', INK = '#1B1D1A';
const draw = (on: boolean, i = 0) => ({ strokeDasharray: 1, strokeDashoffset: on ? 0 : 1, transition: `stroke-dashoffset 1.1s cubic-bezier(.4,0,.2,1) ${on ? 150 + i * 130 : 0}ms` });

/* ---------- 02.1 About ---------- */

const STRENGTHS = [
  {
    k: 'Business development',
    from: 'EurosHub and CEL, since January 2023',
    text: 'Reading requirements, bidding, following up and keeping clients and internal teams on the same page.',
    // A line of posts that narrows to one conversation.
    paths: ['M10 20h70l50 30h70', 'M10 50h190', 'M10 80h70l50-30', 'M188 40l12 10-12 10'],
  },
  {
    k: 'A designer’s eye',
    from: 'Graphic design at CEL, 2023 to 2024',
    text: 'Branded graphics, marketing material and social content, so what a client sees is clear and well presented.',
    paths: ['M20 12h110v76h-110z', 'M20 36h110M56 36v52', 'M150 84l34-58 14 8-34 58-18 6z', 'M178 36l14 8'],
  },
  {
    k: 'Technical footing',
    from: 'BS Computer Science, and daily AI tools',
    text: 'Enough technical background to follow a software brief, with AI tools for research and drafting.',
    paths: ['M20 12h180v62h-180z', 'M50 30l-16 13 16 13', 'M82 30l16 13-16 13', 'M116 56h48M84 88h52'],
  },
];

/** What three backgrounds add to the work, each with a line drawing that draws itself. */
export function Strengths() {
  const [ref, state] = useEnter<HTMLUListElement>(0.3);
  const on = state !== 'wait';
  return (
    <Sub n="02.1" title="What I bring to the pipeline." note="Three parts of one background, all from the CV.">
      <ul ref={ref} className="grid gap-px border-t border-st-line bg-st-line md:grid-cols-3">
        {STRENGTHS.map((s, i) => (
          <Reveal as="li" key={s.k} delay={i * 90} className={`group flex flex-col bg-st-bg py-6 transition-colors duration-500 hover:bg-st-paper ${PAD}`}>
            <svg viewBox="0 0 220 100" className="h-28 w-full max-w-[260px]" aria-hidden fill="none" strokeWidth="1.5">
              {s.paths.map((d, j) => (
                <path key={d} d={d} pathLength={1} stroke={j === s.paths.length - 1 ? GREEN : INK} style={draw(on, i * 2 + j)} />
              ))}
            </svg>
            <h4 className="mt-6 font-name text-xl font-extrabold tracking-tight md:text-2xl">{s.k}</h4>
            <p className="mt-2 max-w-[40ch] text-sm leading-relaxed text-st-mute">{s.text}</p>
            <p className={`mt-5 text-st-oxide ${CAP}`}>{s.from}</p>
          </Reveal>
        ))}
      </ul>
    </Sub>
  );
}

/* ---------- 05.1 Overview ---------- */

const days = dailyLog.length;
const bestFollow = dailyLog.reduce((a, d) => (d.followUps > a.followUps ? d : a));
const maxBids = Math.max(...dailyLog.map((d) => d.bids));
const bidDays = dailyLog.filter((d) => d.bids === maxBids);

/** Ten squares, one a day, with the days that matter filled in. */
function DayStrip({ hit, shown }: { hit: (i: number) => boolean; shown: boolean }) {
  return (
    <span aria-hidden className="grid grid-cols-10 gap-1">
      {dailyLog.map((d, i) => (
        <i key={d.date} className={`h-3 ${hit(i) ? 'bg-st-oxide' : 'bg-st-ink/10'}`} style={{ transform: `scaleY(${shown ? 1 : 0})`, transformOrigin: '50% 100%', transition: `transform .5s ${EASE} ${shown ? i * 45 : 0}ms` }} />
      ))}
    </span>
  );
}

/** What the daily log shows when it is read closely. Every figure is worked out from the log above it. */
export function LogReading() {
  const [ref, state] = useEnter<HTMLUListElement>(0.3);
  const shown = state !== 'wait';
  const items = [
    { v: (dailyTotals.followUps / dailyTotals.bids).toFixed(1), k: 'follow-ups for every bid', t: `${dailyTotals.followUps} follow-ups against ${dailyTotals.bids} bids. Most of the work happens after the proposal is sent.`, hit: () => true },
    { v: (dailyTotals.followUps / days).toFixed(1), k: 'follow-ups a working day', t: `The average over ${days} logged days.`, hit: (i: number) => dailyLog[i].followUps >= dailyTotals.followUps / days },
    { v: String(bestFollow.followUps), k: `follow-ups on ${bestFollow.date}`, t: 'The fullest day of the period for client threads.', hit: (i: number) => dailyLog[i] === bestFollow },
    { v: String(maxBids), k: 'bids on the busiest days', t: `Reached on ${bidDays.map((d) => d.date).join(', ')}.`, hit: (i: number) => dailyLog[i].bids === maxBids },
  ];
  return (
    <Sub n="05.1" title="Reading the daily log." note={`Worked out from the ten logged days, ${REPORT_PERIOD}. These describe that period only.`} className="mt-20 md:mt-28">
      <ul ref={ref} className="grid gap-px border-y border-st-line bg-st-line sm:grid-cols-2 lg:grid-cols-4">
        {items.map((x, i) => (
          <Reveal as="li" key={x.k} delay={i * 80} className={`flex flex-col gap-6 bg-st-paper py-6 transition-colors duration-300 hover:bg-[#EFEADF] ${PAD}`}>
            <DayStrip hit={x.hit} shown={shown} />
            <div>
              <p className="font-name text-[clamp(2.4rem,4vw,3.6rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
                <Count value={x.v} />
              </p>
              <p className="mt-2 font-medium">{x.k}</p>
              <p className="mt-2 text-sm leading-relaxed text-st-mute">{x.t}</p>
            </div>
          </Reveal>
        ))}
      </ul>
      <p className={`pt-3 text-st-mute ${CAP} ${PAD}`}>One square is one working day, 15 to 26 August</p>
    </Sub>
  );
}

/* ---------- 07.1 and 07.2 Experience ---------- */

const START = '2023-01';

/** The two roles drawn to the same time scale. */
export function CareerScale() {
  const ref = useRef<HTMLDivElement>(null);
  const p = usePassProgress(ref);
  const total = Math.max(1, monthsBetween(START, 'present'));
  const lastYear = Number(nowYM().slice(0, 4));
  const years = Array.from({ length: lastYear - 2023 + 1 }, (_, i) => 2023 + i);
  const pc = (ym: string) => (monthsBetween(START, ym) / total) * 100;
  const cut = ramp(p, 0.12, 0.5) * 100;
  return (
    <Sub n="07.1" title="Two roles, to scale." note={`${careerLabel} of professional work without a gap between roles.`}>
      <div ref={ref} className={`border-y border-st-line bg-st-paper py-8 ${PAD}`}>
        <div className="relative h-[150px]">
          {years.map((y) => (
            <span key={y} aria-hidden className="absolute inset-y-0 border-l border-st-line pl-1.5 font-mono text-[10px] text-st-mute" style={{ left: `${pc(`${y}-01`)}%` }}>
              {pc(`${y}-01`) < 94 ? y : ''}
            </span>
          ))}
          {[...roles].reverse().map((r, i) => {
            const a = pc(r.start), b = r.end === 'present' ? 100 : pc(r.end);
            return (
              <div key={r.id} className="absolute h-12" style={{ left: `${a}%`, width: `${b - a}%`, top: 28 + i * 60 }}>
                <span aria-hidden className={`absolute inset-0 origin-left ${i ? 'bg-st-oxide' : 'bg-st-ink'}`} style={{ transform: `scaleX(${ramp(cut, a, b).toFixed(3)})` }} />
                <span className="absolute inset-0 flex flex-col justify-center overflow-hidden whitespace-nowrap px-3 text-st-paper" style={{ opacity: ramp(cut, a + 6, a + 22) }}>
                  <span className="font-name text-sm font-extrabold sm:text-base">{r.org}</span>
                  <span className="font-mono text-[10px]">{r.label}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Sub>
  );
}

const SKILLS = ['Upwork bidding', 'Tailored proposals', 'Client acquisition', 'Lead research', 'Client communication', 'Inquiry handling', 'Stakeholder communication', 'Project monitoring', 'Reporting & dashboards', 'Performance tracking', 'Workflow automation', 'Content planning', 'Outreach', 'Graphic design'];

/** Skills from the CV as a row of tags that arrive one after another, then education as ruled lines. */
export function SkillsAndStudy() {
  const [ref, state] = useEnter<HTMLUListElement>(0.3);
  const on = state !== 'wait';
  return (
    <Sub n="07.2" title="Key skills and education." note="From the CV and the services above." className="mt-20 md:mt-28">
      <ul ref={ref} className={`flex flex-wrap gap-2 border-t border-st-line py-7 ${PAD}`}>
        {SKILLS.map((s, i) => (
          <li
            key={s}
            className="border border-st-line bg-st-paper px-3 py-2 text-sm hover:border-st-oxide hover:text-st-oxide"
            style={state === 'idle' ? undefined : { opacity: on ? 1 : 0, clipPath: on ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)', transition: `opacity .3s ease ${on ? i * 65 : 0}ms, clip-path .5s ${EASE} ${on ? i * 65 : 0}ms, color .2s, border-color .2s` }}
          >
            {s}
          </li>
        ))}
      </ul>
      <Reveal className={`grid gap-1 border-y border-st-line py-5 sm:grid-cols-[1fr_auto] sm:items-baseline sm:gap-6 ${PAD}`}>
        <p className="text-[15px]">
          <strong className="font-semibold">{education.degree}</strong> <span className="text-st-mute">· {education.schoolShort}</span>
        </p>
        <p className="font-mono text-xs text-st-mute">{education.period}</p>
      </Reveal>
    </Sub>
  );
}

/* ---------- 08 Cases: the period behind a verified case ---------- */

/** Ten days of one measure, as bars that rise when the case opens. */
export function CaseDays({ k, on }: { k: 'bids' | 'followUps'; on: boolean }) {
  const max = Math.max(...dailyLog.map((d) => d[k]));
  const label = k === 'bids' ? 'Bids' : 'Follow-ups';
  return (
    <div className={`mb-10 ${PAD}`}>
      <div className="border border-st-line bg-st-paper p-4 sm:p-5">
        <p className={`flex flex-wrap justify-between gap-2 text-st-mute ${CAP}`}>
          <span className="text-st-ink">{label}, day by day</span>
          <span>{REPORT_PERIOD}</span>
        </p>
        <ol className="mt-5 grid h-[120px] grid-cols-10 items-end gap-1 sm:gap-2" aria-label={`${label} per working day`}>
          {dailyLog.map((d, i) => (
            <li key={d.date} className="flex h-full flex-col justify-end text-center">
              <span className="font-mono text-[10px] tabular-nums">{d[k]}</span>
              <span aria-hidden className={`mt-1 block ${d[k] === max ? 'bg-st-oxide' : 'bg-st-ink/75'}`} style={{ height: `${(d[k] / max) * 72}px`, transform: `scaleY(${on ? 1 : 0})`, transformOrigin: '50% 100%', transition: `transform .7s ${EASE} ${on ? 260 + i * 45 : 0}ms` }} />
              <span className="mt-1.5 font-mono text-[9px] text-st-mute sm:text-[10px]">
                {d.date.split(' ')[0]}
                <span className="sr-only"> August</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/* ---------- 09.1 Contact ---------- */

const ASK = [
  { k: 'The role or project', t: 'What you need done, or the position you are filling.' },
  { k: 'Your clients', t: 'What you sell and who usually buys it.' },
  { k: 'The sticking point', t: 'Finding leads, winning replies or keeping threads alive.' },
  { k: 'How to reach you', t: 'Your time zone and the channel you prefer.' },
];
const OUTLINE = `mailto:${profile.email}?subject=${encodeURIComponent('About your pipeline work')}&body=${encodeURIComponent(ASK.map((a) => `${a.k}:\n\n`).join('\n'))}`;

/** What makes a first message easy to answer, with an email that already has the outline in it. */
export function FirstMessage() {
  return (
    <Sub n="09.1" title="What helps in a first message." note="Four lines are enough to start a useful conversation." className="mt-20 md:mt-28">
      <ol className="grid gap-px border-y border-st-line bg-st-line sm:grid-cols-2 lg:grid-cols-4">
        {ASK.map((a, i) => (
          <Reveal as="li" key={a.k} delay={i * 90} className={`group relative bg-st-bg py-6 transition-colors duration-300 hover:bg-st-paper ${PAD}`}>
            <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 bg-st-oxide transition-transform duration-500 ease-out group-hover:scale-x-100" />
            <p className="font-mono text-[11px] text-st-oxide">{String(i + 1).padStart(2, '0')}</p>
            <p className="mt-8 font-name text-xl font-extrabold tracking-tight">{a.k}</p>
            <p className="mt-2 text-sm leading-relaxed text-st-mute">{a.t}</p>
          </Reveal>
        ))}
      </ol>
      <Reveal className={`pt-6 ${PAD}`}>
        <a href={OUTLINE} className="inline-flex items-center gap-2 border border-st-ink px-5 py-3 font-mono text-[12px] uppercase tracking-[0.12em] transition hover:bg-st-ink hover:text-st-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-st-oxide">
          Email with this outline →
        </a>
      </Reveal>
    </Sub>
  );
}
