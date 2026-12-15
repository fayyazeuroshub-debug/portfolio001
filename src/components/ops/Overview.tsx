'use client';

import { dailyLog, REPORT_PERIOD, reportKpis } from '@/data/report';
import { upworkLabel } from '@/data/profile';
import { BarChart, ChartFrame, S } from '../charts/Charts';
import { useClients, useFollowUps, useInvites, useProposals, useTasks, today } from './state';
import { DataTag, Kpi, ModuleHeader } from './ui';

export function Overview({ go }: { go: (m: string, id?: string) => void }) {
  const [proposals] = useProposals();
  const [invites] = useInvites();
  const [clients] = useClients();
  const [tasks] = useTasks();
  const [fus] = useFollowUps();
  const due = fus.filter((f) => !f.done && f.due <= today()).length;
  const active = clients.filter((c) => ['In discussion', 'Test task'].includes(c.stage)).length;

  return (
    <div>
      <ModuleHeader n="01" title="Overview dashboard" desc={`Verified results from the ${REPORT_PERIOD} evaluation period, alongside the live state of the simulated workspace.`} tag="mixed" />

      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">Performance snapshot · {REPORT_PERIOD}</p>
        <DataTag tag="verified" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div title="Upwork bidding and invitation management at EurosHub, Sep 2024 to today">
          <Kpi label="Upwork invitation management" value={upworkLabel} sub="Since Sep 2024 · EurosHub" accent />
        </div>
        {reportKpis.map((k, i) => (
          <div key={k.key} title={k.note}>
            <Kpi label={k.label} value={k.value} sub={k.note.length < 60 ? k.note : undefined} accent={i < 3} />
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted">Period results from a self-prepared report compiled from daily EOD reports. Not lifetime totals. Hover a tile for its definition.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-5 lg:col-span-3">
          <ChartFrame
            title="Daily invites and bids"
            subtitle="EOD log, 15–26 Aug 2026 (invite count for 24 Aug not logged)"
            series={[S.invites, S.bids]}
            table={{ head: ['Date', 'Invites', 'Bids'], rows: dailyLog.map((d) => [d.date, d.invites ?? 'not logged', d.bids]) }}
          >
            <BarChart data={dailyLog} xKey="date" series={[S.invites, S.bids]} />
          </ChartFrame>
        </div>
        <div className="rounded-2xl border border-dashed border-gold-deep/30 bg-gold/[0.04] p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-semibold text-ink">Workspace today</p>
            <DataTag tag="simulated" />
          </div>
          <ul className="space-y-2">
            {[
              ['Open proposals', proposals.filter((p) => ['Submitted', 'Viewed', 'Interview'].includes(p.status)).length, 'bidding'],
              ['New invitations', invites.filter((i) => i.status === 'New').length, 'invites'],
              ['Active conversations', active, 'crm'],
              ['Follow-ups due', due, 'followups'],
              ['Tasks in progress', tasks.filter((t) => t.status === 'In progress').length, 'projects'],
            ].map(([l, v, m]) => (
              <li key={l as string}>
                <button type="button" onClick={() => go(m as string)} className="flex w-full items-center justify-between rounded-lg border border-transparent px-3 py-2 text-left text-sm transition hover:border-[var(--line)] hover:bg-white/70">
                  <span className="text-ink/80">{l}</span>
                  <span className="flex items-center gap-2 font-display text-xl tabular-nums text-ink">
                    {v} <span aria-hidden className="text-xs text-muted">→</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-muted">Fictional records, editable and saved only in this browser. No live Upwork connection.</p>
        </div>
      </div>
    </div>
  );
}
