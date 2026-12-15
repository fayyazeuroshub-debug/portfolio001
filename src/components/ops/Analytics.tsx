'use client';

import { useMemo, useState } from 'react';
import { careerLabel, careerMonths, upworkLabel } from '@/data/profile';
import { dailyLog, dailyTotals, focusAreas, REPORT_PERIOD } from '@/data/report';
import type { CareerRecord } from '@/data/seed';
import { uid } from '@/lib/store';
import { BarChart, ChartFrame, HBars, LineChart, S } from '../charts/Charts';
import { useCareer } from './state';
import { DataTag, Field, Kpi, ModuleHeader, Pill } from './ui';

const blank = (): CareerRecord => ({ id: uid(), period: '', start: '', end: '', workingDays: 0, bids: 0, followUps: 0, leads: 0, source: '', status: 'unverified' });

export function Analytics() {
  const [records, setRecords] = useCareer();
  const [draft, setDraft] = useState<CareerRecord>(blank());
  const [err, setErr] = useState('');

  const verified = records.filter((r) => r.status === 'verified');
  const cum = useMemo(
    () => verified.reduce((a, r) => ({ days: a.days + r.workingDays, bids: a.bids + r.bids, followUps: a.followUps + r.followUps, leads: a.leads + r.leads }), { days: 0, bids: 0, followUps: 0, leads: 0 }),
    [verified],
  );
  // Approximate working days in the documented career (Jan 2023 – present), 22 per month.
  const careerDays = careerMonths * 22;
  const coverage = Math.min(100, (cum.days / careerDays) * 100);
  const perDay = (v: number) => (cum.days ? (v / cum.days).toFixed(1) : '—');

  const ratio = dailyLog.map((d) => ({ date: d.date, ratio: d.bids ? +(d.followUps / d.bids).toFixed(1) : null }));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.period.trim() || !draft.start || !draft.end) return setErr('Period label, start and end dates are required.');
    if (draft.end < draft.start) return setErr('End date must be after start date.');
    if (!draft.source.trim()) return setErr('Name the source document for this record.');
    setRecords((a) => [...a, { ...draft }].sort((x, y) => x.start.localeCompare(y.start)));
    setDraft(blank());
    setErr('');
  };

  return (
    <div>
      <ModuleHeader n="09" title="Performance analytics" desc="Snapshot analytics from the verified report, plus a career-wide dashboard that only aggregates records marked verified." tag="mixed" />

      <section aria-label="Report snapshot">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">Historical snapshot · {REPORT_PERIOD}</p>
          <DataTag tag="verified" />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-5">
            <ChartFrame
              title="Daily activity"
              subtitle="Invites and bids per logged day"
              series={[S.invites, S.bids]}
              table={{ head: ['Date', 'Invites', 'Bids', 'Follow-ups'], rows: dailyLog.map((d) => [d.date, d.invites ?? 'not logged', d.bids, d.followUps]) }}
            >
              <BarChart data={dailyLog} xKey="date" series={[S.invites, S.bids]} />
            </ChartFrame>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-5">
            <ChartFrame title="Follow-ups per bid" subtitle="Derived from the daily log: follow-ups ÷ bids" series={[{ key: 'ratio', label: 'Follow-ups per bid', color: 'var(--s3)' }]} table={{ head: ['Date', 'Ratio'], rows: ratio.map((r) => [r.date, r.ratio ?? '—']) }}>
              <LineChart data={ratio} xKey="date" series={[{ key: 'ratio', label: 'Follow-ups per bid', color: 'var(--s3)' }]} />
            </ChartFrame>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-5 lg:col-span-2">
            <p className="text-sm font-semibold text-ink">Focus-area ratings (self-assessed, out of 10)</p>
            <p className="mb-4 text-xs text-muted">Hover a bar for the evidence cited in the report. Overall self-rating: 8.3/10.</p>
            <HBars rows={focusAreas.map((f) => ({ label: f.area, value: f.rating, hint: f.evidence }))} max={10} suffix="/10" />
          </div>
        </div>
        <p className="mt-3 text-[11px] text-muted">
          Daily-log sums: {dailyTotals.bids} bids, {dailyTotals.followUps} follow-ups across 10 logged working days. Rates and ratios here describe this period only; they are not general conversion rates.
        </p>
      </section>

      <section aria-label="Career-wide dashboard" className="mt-10 rounded-2xl border border-olive/25 bg-olive/[0.04] p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-display text-2xl text-ink">Career-wide performance</p>
            <p className="mt-1 max-w-2xl text-xs text-muted">
              Cumulative statistics are calculated only from records marked <b>verified</b>. Add further periods as verified reports become available; unverified entries are shown but never counted.
            </p>
          </div>
          <Pill tone="good">{verified.length} verified period{verified.length === 1 ? '' : 's'}</Pill>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi label="Documented career" value={careerLabel} sub="Jan 2023 – present" />
          <Kpi label="Verified bids" value={cum.bids} sub={`${perDay(cum.bids)} per logged day`} accent />
          <Kpi label="Invitation management" value={upworkLabel} sub="Since Sep 2024 at EurosHub" accent />
          <Kpi label="Verified follow-ups" value={cum.followUps} sub={`${perDay(cum.followUps)} per logged day`} accent />
          <Kpi label="Record coverage" value={`${coverage.toFixed(1)}%`} sub={`${cum.days} of ≈${careerDays} working days`} />
        </div>
        {coverage < 50 && (
          <p className="mt-3 rounded-lg bg-gold/10 p-3 text-xs text-gold-deep">
            Coverage is low: cumulative figures describe only the verified periods below and must not be read as lifetime totals.
          </p>
        )}

        <div className="mt-6 overflow-x-auto rounded-xl border border-[var(--line)] scroll-thin">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-ivory/80 text-left text-xs text-muted">
              <tr>
                {['Period', 'Days', 'Bids', 'Follow-ups', 'Leads', 'Source', 'Status', ''].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-t border-[var(--line)] bg-white/50">
                  <td className="px-3 py-2 text-ink">{r.period}</td>
                  <td className="px-3 tabular-nums">{r.workingDays}</td>
                  <td className="px-3 tabular-nums">{r.bids}</td>
                  <td className="px-3 tabular-nums">{r.followUps}</td>
                  <td className="px-3 tabular-nums">{r.leads}</td>
                  <td className="max-w-[220px] truncate px-3 text-xs text-muted" title={r.source}>{r.source}</td>
                  <td className="px-3">
                    {r.locked ? (
                      <Pill tone="good">Verified · locked</Pill>
                    ) : (
                      <select
                        className="rounded-full border border-[var(--line)] bg-transparent px-2 py-0.5 text-xs"
                        value={r.status}
                        aria-label={`Status of ${r.period}`}
                        onChange={(e) => setRecords((a) => a.map((x) => (x.id === r.id ? { ...x, status: e.target.value as CareerRecord['status'] } : x)))}
                      >
                        <option value="unverified">Unverified</option>
                        <option value="verified">Verified</option>
                      </select>
                    )}
                  </td>
                  <td className="px-3">
                    {!r.locked && (
                      <button type="button" className="btn-sm text-muted hover:text-[#8a3a20]" onClick={() => setRecords((a) => a.filter((x) => x.id !== r.id))} aria-label={`Remove ${r.period}`}>
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={add} className="mt-5 rounded-xl border border-dashed border-[var(--line)] bg-white/40 p-4">
          <p className="mb-3 text-sm font-semibold text-ink">Add a historical record</p>
          <div className="grid gap-x-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Period label *">
              <input className="field" value={draft.period} onChange={(e) => setDraft({ ...draft, period: e.target.value })} placeholder="e.g. 1–14 Sep 2026" />
            </Field>
            <Field label="Start *">
              <input type="date" className="field" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
            </Field>
            <Field label="End *">
              <input type="date" className="field" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
            </Field>
            <Field label="Working days">
              <input type="number" min={0} className="field" value={draft.workingDays} onChange={(e) => setDraft({ ...draft, workingDays: Math.max(0, +e.target.value) })} />
            </Field>
            {(['bids', 'followUps', 'leads'] as const).map((k) => (
              <Field key={k} label={k === 'followUps' ? 'Follow-ups' : k[0].toUpperCase() + k.slice(1)}>
                <input type="number" min={0} className="field" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: Math.max(0, +e.target.value) })} />
              </Field>
            ))}
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Source document *">
                <input className="field" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} placeholder="e.g. EOD reports, 1–14 Sep" />
              </Field>
            </div>
            <Field label="Status">
              <select className="field" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as CareerRecord['status'] })}>
                <option value="unverified">Unverified</option>
                <option value="verified">Verified</option>
              </select>
            </Field>
          </div>
          {err && <p className="mb-2 text-xs text-[#8a3a20]" role="alert">{err}</p>}
          <button type="submit" className="btn-dark py-2">
            Add record
          </button>
          <p className="mt-2 text-[11px] text-muted">Records you add are stored only in this browser. Only the August 2026 report is bundled as verified.</p>
        </form>
      </section>
    </div>
  );
}
