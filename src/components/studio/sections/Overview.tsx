'use client';

import { useState, type KeyboardEvent } from 'react';
import { careerLabel, upworkLabel } from '@/data/profile';
import { placeholders } from '@/data/studio';
import { dailyLog, focusAreas, REPORT_PERIOD, reportKpis } from '@/data/report';
import { BarChart, ChartFrame, HBars, LineChart } from '../../charts/Charts';
import { Count, FRAME, Head, Marks, PAD, Reveal, useEnter } from '../kit';

const KPI_KEYS = ['bids', 'followups', 'leads', 'profiles', 'eod'] as const;
const SERIES = [
  { key: 'bids', label: 'Bids', color: '#1B1D1A' },
  { key: 'followUps', label: 'Follow-ups', color: '#5E9479' },
];
const TABS = [
  { id: 'daily', label: 'Daily activity' },
  { id: 'trend', label: 'Follow-up trend' },
  { id: 'focus', label: 'Focus areas' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** 05 Overview: the verified figures as a dashboard. Period results are labelled with their period. */
export function Overview() {
  const kpis = KPI_KEYS.map((k) => reportKpis.find((x) => x.key === k)!);
  const [tab, setTab] = useState<Tab>('daily');
  const [wipeRef, wipe] = useEnter<HTMLDivElement>(0.25);

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const next = TABS[(n + TABS.length) % TABS.length].id;
    setTab(next);
    requestAnimationFrame(() => document.getElementById(`ov-tab-${next}`)?.focus());
  };

  return (
    <section id="overview" aria-labelledby="overview-title" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} py-20 md:py-28`}>
          <Head
            id="overview"
            n="05"
            label="Overview"
            title="The pipeline, on one screen."
            intro={
              <>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-oxide">● Verified report · {REPORT_PERIOD}</span>
                <br />
                Period results from daily end-of-day reports, not lifetime totals. What is not documented yet stays a placeholder.
              </>
            }
          />

          <div className="mt-12 border border-st-line bg-st-paper">
            {/* Sheet header */}
            <div className="grid grid-cols-2 border-b border-st-line font-mono text-[10px] uppercase tracking-[0.14em] md:grid-cols-4">
              {[
                ['Sheet', '05'],
                ['Source', 'Performance report (EOD-based)'],
                ['Period', REPORT_PERIOD],
                ['Status', '● Verified'],
              ].map(([k, v], i) => (
                <div key={k} className={`px-4 py-3 md:px-5 ${i ? 'border-l border-st-line' : ''} ${i === 2 ? 'max-md:border-l-0 max-md:border-t' : ''} ${i === 3 ? 'max-md:border-t' : ''}`}>
                  <p className="text-st-mute">{k}</p>
                  <p className={`mt-1 ${k === 'Status' ? 'text-st-oxide' : 'text-st-ink'}`}>{v}</p>
                </div>
              ))}
            </div>

            {/* Figures */}
            <ul className="grid grid-cols-2 gap-px border-b border-st-line bg-st-line md:grid-cols-4 xl:grid-cols-7">
              {[
                { label: 'Professional experience', value: careerLabel, note: 'CV · since Jan 2023', count: false },
                { label: 'Upwork business development', value: upworkLabel, note: 'CV · EurosHub, since Sep 2024', count: false },
                ...kpis.map((k) => ({ label: k.label, value: k.value, note: REPORT_PERIOD, count: true })),
              ].map((t, i) => (
                <Reveal as="li" key={t.label} delay={i * 50} className={`bg-st-paper p-4 md:p-5 ${i === 6 ? 'col-span-2 xl:col-span-1' : ''}`}>
                  <p className="min-h-[2.5em] text-xs leading-snug text-st-mute">{t.label}</p>
                  <p className="mt-2 font-name text-2xl font-extrabold tracking-tight md:text-[1.75rem]">{t.count ? <Count value={t.value} /> : t.value}</p>
                  <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-st-mute">
                    <span className="text-st-oxide">●</span> {t.note}
                  </p>
                </Reveal>
              ))}
            </ul>

            <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div className="min-w-0 p-4 md:p-6">
                <div role="tablist" aria-label="Chart" onKeyDown={onTabKey} className="mb-5 flex flex-wrap gap-1 border-b border-st-line">
                  {TABS.map((t) => (
                    <button
                      key={t.id}
                      id={`ov-tab-${t.id}`}
                      role="tab"
                      type="button"
                      aria-selected={tab === t.id}
                      aria-controls="ov-panel"
                      tabIndex={tab === t.id ? 0 : -1}
                      onClick={() => setTab(t.id)}
                      className={`-mb-px border-b-2 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${tab === t.id ? 'border-st-oxide text-st-ink' : 'border-transparent text-st-mute hover:text-st-ink'}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div ref={wipeRef} id="ov-panel" role="tabpanel" aria-labelledby={`ov-tab-${tab}`}>
                  {/* The clip sits inside the observed box: a fully clipped target never reports an intersection. */}
                  <div key={tab} className="ov-swap" style={wipe === 'idle' ? undefined : { clipPath: wipe === 'wait' ? 'inset(100% 0 0 0)' : 'inset(0 0 0 0)', transition: 'clip-path 1.1s cubic-bezier(.2,.8,.2,1) .15s' }}>
                    {tab === 'daily' && (
                      <ChartFrame title="Bids and follow-ups per working day" subtitle={`${REPORT_PERIOD} · verified daily log`} series={SERIES} table={{ head: ['Date', 'Bids', 'Follow-ups'], rows: dailyLog.map((d) => [d.date, d.bids, d.followUps]) }}>
                        <BarChart data={dailyLog} xKey="date" series={SERIES} height={240} />
                      </ChartFrame>
                    )}
                    {tab === 'trend' && (
                      <ChartFrame title="Follow-ups per working day" subtitle={`${REPORT_PERIOD} · verified daily log`} series={[SERIES[1]]} table={{ head: ['Date', 'Follow-ups'], rows: dailyLog.map((d) => [d.date, d.followUps]) }}>
                        <LineChart data={dailyLog} xKey="date" series={[SERIES[1]]} height={240} />
                      </ChartFrame>
                    )}
                    {tab === 'focus' && (
                      <ChartFrame title="Focus areas, rated out of 10" subtitle={`Self-assessment in the report · ${REPORT_PERIOD}`} series={[]} table={{ head: ['Area', 'Rating'], rows: focusAreas.map((f) => [f.area, f.rating]) }}>
                        <HBars rows={focusAreas.map((f) => ({ label: f.area, value: f.rating, hint: f.evidence }))} max={10} color="#1F5A43" suffix="/10" />
                      </ChartFrame>
                    )}
                  </div>
                </div>
              </div>
              <ul className="grid border-t border-st-line lg:border-l lg:border-t-0">
                {placeholders.map((p) => (
                  <li key={p.label} className="border-b border-dashed border-st-line p-5 last:border-b-0 md:px-6">
                    <p className="text-xs text-st-mute">{p.label}</p>
                    <p className="mt-1 font-mono text-sm text-st-mute">◌ Placeholder</p>
                    <p className="mt-1 text-[11px] text-st-mute">{p.note}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
