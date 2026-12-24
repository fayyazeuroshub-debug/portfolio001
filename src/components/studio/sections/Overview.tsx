'use client';

import { careerLabel, upworkLabel } from '@/data/profile';
import { placeholders } from '@/data/studio';
import { dailyLog, dailyTotals, focusAreas, REPORT_PERIOD, reportKpis } from '@/data/report';
import { BarChart, HBars, Legend, LineChart } from '../../charts/Charts';
import { BLEED, Count, FRAME, Head, Marks, PAD, Reveal, useEnter } from '../kit';
import { LogReading } from './Details';

const KPI_KEYS = ['bids', 'followups', 'leads', 'profiles', 'eod'] as const;
const SERIES = [
  { key: 'bids', label: 'Bids', color: 'rgb(var(--st-ink))' },
  { key: 'followUps', label: 'Follow-ups', color: '#5E9479' },
];
/** The daily log without the fields this page does not publish. */
const LOG = dailyLog.map(({ date, bids, followUps }) => ({ date, bids, followUps }));

/** 05 Overview: the verified figures as a dashboard. Career-wide figures and the report's period stay in separate blocks. */
export function Overview() {
  const kpis = KPI_KEYS.map((k) => reportKpis.find((x) => x.key === k)!);
  const [chartRef, chart] = useEnter<HTMLDivElement>(0.3);
  const [tableRef, table] = useEnter<HTMLDivElement>(0.12);
  const played = chart !== 'wait', shown = table !== 'wait';
  const cap = 'font-mono text-[10px] uppercase tracking-[0.14em]';

  return (
    <section id="overview" aria-labelledby="overview-title" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} py-20 md:py-28`}>
          <Head id="overview" n="05" label="Overview" title="The pipeline, on one screen." intro="Figures from the CV and from daily end-of-day reports. The report covers ten working days, so its results are never shown as lifetime totals." />

          <div className={`mt-12 border-y border-st-line bg-st-paper ${BLEED}`}>
            {/* Sheet header */}
            <dl className="cells grid grid-cols-2 border-b border-st-line lg:grid-cols-4">
              {[
                ['Sheet', '05 · Pipeline'],
                ['Source', 'CV and daily EOD reports'],
                ['Logged', `${dailyLog.length} working days`],
                ['Status', 'Verified'],
              ].map(([k, v], i) => (
                <Reveal key={k} delay={i * 70} className={`py-3 ${PAD}`}>
                  <dt className={`text-st-mute ${cap}`}>{k}</dt>
                  <dd className="mt-1 font-mono text-[12px]">{v}</dd>
                </Reveal>
              ))}
            </dl>
            {/* Figures: career-wide on the left, the report's period on the right. */}
            <div className="grid border-b border-st-line lg:grid-cols-12">
              <div className="flex flex-col lg:col-span-4 lg:border-r lg:border-st-line">
                <p className={`${PAD} border-b border-st-line py-3 text-st-mute ${cap}`}>
                  Career-wide · <span className="text-st-ink">from the CV</span>
                </p>
                <ul className="grid flex-1 grid-cols-2 cells lg:grid-cols-1">
                  {[
                    { label: 'Professional experience', value: careerLabel, note: 'Since January 2023' },
                    { label: 'Upwork business development', value: upworkLabel, note: 'EurosHub, since September 2024' },
                  ].map((t, i) => (
                    <Reveal as="li" key={t.label} delay={i * 60} className={`flex flex-col justify-between gap-3 bg-st-paper py-5 ${PAD}`}>
                      <p className="text-[13px] leading-snug text-st-mute">{t.label}</p>
                      <div>
                        <p className="font-name text-[clamp(1.35rem,2.6vw,2.1rem)] font-extrabold tracking-[-0.03em]">{t.value}</p>
                        <p className={`mt-1 text-st-mute ${cap}`}>{t.note}</p>
                      </div>
                    </Reveal>
                  ))}
                </ul>
              </div>
              <div className="border-t border-st-line lg:col-span-8 lg:border-t-0">
                <p className={`${PAD} flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-st-line py-3 text-st-mute ${cap}`}>
                  <span>
                    Reporting period · <span className="text-st-ink">{REPORT_PERIOD}</span>
                  </span>
                  <span className="text-st-oxide">● Verified report</span>
                </p>
                <ul className="grid grid-cols-2 cells md:grid-cols-6">
                  {kpis.map((k, i) => (
                    <Reveal as="li" key={k.key} delay={i * 60} className={`flex flex-col justify-between gap-6 py-5 transition-colors duration-300 ${PAD} ${i === 0 ? 'col-span-2 md:col-span-3' : i === 1 ? 'md:col-span-3' : 'md:col-span-2'} ${i === 1 ? 'bg-st-sand' : 'bg-st-paper'}`}>
                      <p className="text-[13px] leading-snug text-st-mute">{k.label}</p>
                      <div>
                        <p>
                          <Count value={k.value} dots={i < 2 ? 'h-[clamp(34px,4vw,54px)]' : 'h-[clamp(24px,2.7vw,36px)]'} />
                        </p>
                        <p className={`mt-2 text-st-mute ${cap}`}>{REPORT_PERIOD}</p>
                      </div>
                    </Reveal>
                  ))}
                </ul>
              </div>
            </div>

            {/* Charts: the bars rise, then the line draws. */}
            <div ref={chartRef} className="grid border-b border-st-line lg:grid-cols-12">
              <figure className={`min-w-0 py-6 lg:col-span-8 lg:border-r lg:border-st-line ${PAD}`}>
                <figcaption className="mb-5 flex flex-wrap items-start justify-between gap-3">
                  <span>
                    <span className="block font-name text-lg font-extrabold tracking-tight">Bids and follow-ups per working day</span>
                    <span className={`mt-1 block text-st-mute ${cap}`}>{REPORT_PERIOD}</span>
                  </span>
                  <Legend series={SERIES} />
                </figcaption>
                <BarChart data={LOG} xKey="date" series={SERIES} height={280} play={played} />
              </figure>
              <figure className={`min-w-0 border-t border-st-line py-6 lg:col-span-4 lg:border-t-0 ${PAD}`}>
                <figcaption className="mb-5">
                  <span className="block font-name text-lg font-extrabold tracking-tight">Follow-up trend</span>
                  <span className={`mt-1 block text-st-mute ${cap}`}>{REPORT_PERIOD}</span>
                </figcaption>
                <LineChart data={LOG} xKey="date" series={[SERIES[1]]} height={280} play={played} />
              </figure>
            </div>

            {/* The daily log, row by row, beside the report's self-assessment. */}
            <div ref={tableRef} className="grid lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-8 lg:border-r lg:border-st-line">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Daily log, {REPORT_PERIOD}</caption>
                  <thead>
                    <tr className={`border-b border-st-line text-st-mute ${cap}`}>
                      {['Date', 'Bids', 'Follow-ups'].map((h, i) => (
                        <th key={h} scope="col" className={`py-3 font-normal ${PAD} ${i ? 'text-right' : ''}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {LOG.map((d, i) => (
                      <tr key={d.date} className="border-b border-st-line tabular-nums hover:bg-st-bg" style={table === 'idle' ? undefined : { opacity: shown ? 1 : 0, transform: shown ? 'none' : 'translateY(8px)', transition: `opacity .45s ease ${shown ? i * 60 : 0}ms, transform .6s cubic-bezier(.2,.8,.2,1) ${shown ? i * 60 : 0}ms` }}>
                        <th scope="row" className={`py-2.5 font-mono text-[12px] font-normal text-st-mute ${PAD}`}>
                          {d.date}
                        </th>
                        <td className={`py-2.5 text-right ${PAD}`}>{d.bids}</td>
                        <td className={`py-2.5 text-right ${PAD}`}>{d.followUps}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="tabular-nums">
                      <th scope="row" className={`py-3.5 font-semibold ${PAD}`}>
                        Period total
                      </th>
                      <td className={`py-3.5 text-right font-semibold ${PAD}`}>{dailyTotals.bids}</td>
                      <td className={`py-3.5 text-right font-semibold ${PAD}`}>{dailyTotals.followUps}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className={`border-t border-st-line py-6 lg:col-span-4 lg:border-t-0 ${PAD}`}>
                <p className="font-name text-lg font-extrabold tracking-tight">Focus areas</p>
                <p className={`mb-6 mt-1 text-st-mute ${cap}`}>Self-assessment in the report, out of 10</p>
                <HBars rows={focusAreas.map((f) => ({ label: f.area, value: f.rating, hint: f.evidence }))} max={10} color="rgb(var(--st-oxide))" suffix="/10" play={shown} />
              </div>
            </div>

            {/* What is not documented yet, said plainly. */}
            <ul className="grid grid-cols-2 cells border-t border-st-line lg:grid-cols-4">
              {placeholders.map((p) => (
                <li key={p.label} className={`bg-st-bg py-4 ${PAD}`}>
                  <p className="text-[13px]">{p.label}</p>
                  <p className={`mt-1 text-st-mute ${cap}`}>◌ {p.note}</p>
                </li>
              ))}
            </ul>
          </div>
          <LogReading />
        </div>
      </div>
    </section>
  );
}
