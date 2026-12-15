'use client';

import { useMemo, useState } from 'react';
import { dailyLog, REPORT_PERIOD } from '@/data/report';
import { upworkLabel } from '@/data/profile';
import { PROFILES, type Invite, type InviteStatus } from '@/data/seed';
import { uid } from '@/lib/store';
import { ChartFrame, LineChart, S } from '../charts/Charts';
import { useInvites, today } from './state';
import { DataTag, Empty, ModuleHeader, Pill, Search, Select, Toolbar, useHighlight } from './ui';

const ST: InviteStatus[] = ['New', 'Accepted', 'Replied', 'Declined'];
const tone = (s: InviteStatus) => (({ New: 'gold', Accepted: 'good', Replied: 'info', Declined: 'bad' }) as const)[s];

export function Invites({ focus }: { focus?: string }) {
  const [items, setItems] = useInvites();
  const [q, setQ] = useState('');
  const [f, setF] = useState<'All' | InviteStatus>('All');
  const [draft, setDraft] = useState({ job: '', profile: PROFILES[0], priority: 'Medium' as Invite['priority'] });
  useHighlight(focus);

  const list = useMemo(
    () => items.filter((i) => (f === 'All' || i.status === f) && `${i.job} ${i.profile} ${i.category}`.toLowerCase().includes(q.toLowerCase())),
    [items, q, f],
  );
  const set = (id: string, status: InviteStatus) => setItems((a) => a.map((x) => (x.id === id ? { ...x, status } : x)));
  const responded = items.filter((i) => i.status !== 'New');
  const accepted = items.filter((i) => i.status === 'Accepted' || i.status === 'Replied').length;

  return (
    <div>
      <ModuleHeader n="03" title="Invitation tracking" desc="Triage of incoming job invitations, the same discipline as the invite tracker kept during the report period." tag="mixed" />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-5 lg:col-span-3">
          <ChartFrame
            title="Invites per day"
            subtitle={`Report daily log, ${REPORT_PERIOD} · rising from 3 to 9 per day`}
            series={[S.invites]}
            badge={<DataTag tag="verified" />}
            table={{ head: ['Date', 'Invites'], rows: dailyLog.map((d) => [d.date, d.invites ?? 'not logged']) }}
          >
            <LineChart data={dailyLog} xKey="date" series={[S.invites]} height={190} />
          </ChartFrame>
          <p className="mt-2 text-[11px] text-muted">Managing Upwork invitations for {upworkLabel} (since Sep 2024 at EurosHub). The report records a 90% invite accept rate for this period.</p>
        </div>
        <div className="rounded-2xl border border-dashed border-gold-deep/30 bg-gold/[0.04] p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-ink">Demo inbox response rate</p>
            <DataTag tag="simulated" />
          </div>
          <p className="mt-3 font-display text-5xl tabular-nums text-ink">{responded.length ? Math.round((accepted / responded.length) * 100) : 0}%</p>
          <p className="text-xs text-muted">
            {accepted} accepted or replied of {responded.length} triaged demo invites. Calculated live from the list below.
          </p>
          <form
            className="mt-5 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.job.trim()) return;
              setItems((a) => [{ id: uid(), job: draft.job.trim(), category: draft.profile.split('· ')[1], profile: draft.profile, received: today(), status: 'New', priority: draft.priority }, ...a]);
              setDraft({ ...draft, job: '' });
            }}
          >
            <p className="text-xs font-medium text-muted">Log a demo invite</p>
            <input className="field" placeholder="Job title" value={draft.job} onChange={(e) => setDraft({ ...draft, job: e.target.value })} aria-label="Invite job title" />
            <div className="flex gap-2">
              <select className="field" value={draft.profile} onChange={(e) => setDraft({ ...draft, profile: e.target.value })} aria-label="Profile">
                {PROFILES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
              <select className="field w-28" value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Invite['priority'] })} aria-label="Priority">
                {['High', 'Medium', 'Low'].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </div>
            <button className="btn-dark w-full py-2" type="submit" disabled={!draft.job.trim()}>
              Add invite
            </button>
          </form>
        </div>
      </div>

      <div className="mt-6">
        <Toolbar>
          <Search value={q} onChange={setQ} placeholder="Search invites" />
          <Select label="Status" value={f} onChange={setF} options={['All', ...ST] as const} />
        </Toolbar>
        {list.length === 0 ? (
          <Empty>No invites match.</Empty>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--line)] scroll-thin">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-ivory/80 text-left text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Job</th>
                  <th className="px-4 font-medium">Profile</th>
                  <th className="px-4 font-medium">Received</th>
                  <th className="px-4 font-medium">Priority</th>
                  <th className="px-4 font-medium">Status</th>
                  <th className="px-4 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {list.map((i) => (
                  <tr key={i.id} data-rec={i.id} className="border-t border-[var(--line)] bg-white/50">
                    <td className="px-4 py-2.5 text-ink">{i.job}</td>
                    <td className="px-4 text-xs text-muted">{i.profile}</td>
                    <td className="px-4 text-xs tabular-nums text-muted">{i.received}</td>
                    <td className="px-4">
                      <Pill tone={i.priority === 'High' ? 'gold' : 'neutral'}>{i.priority}</Pill>
                    </td>
                    <td className="px-4">
                      <Pill tone={tone(i.status)}>{i.status}</Pill>
                    </td>
                    <td className="px-4">
                      <div className="flex gap-1">
                        {i.status === 'New' ? (
                          <>
                            <button type="button" className="btn-sm bg-olive text-white hover:bg-olive-deep" onClick={() => set(i.id, 'Accepted')}>
                              Accept
                            </button>
                            <button type="button" className="btn-sm border border-[var(--line)]" onClick={() => set(i.id, 'Declined')}>
                              Decline
                            </button>
                          </>
                        ) : i.status === 'Accepted' ? (
                          <button type="button" className="btn-sm border border-[var(--line)]" onClick={() => set(i.id, 'Replied')}>
                            Mark replied
                          </button>
                        ) : (
                          <button type="button" className="btn-sm text-muted hover:text-ink" onClick={() => set(i.id, 'New')}>
                            Reopen
                          </button>
                        )}
                        <button type="button" aria-label={`Remove ${i.job}`} className="btn-sm text-muted hover:text-[#8a3a20]" onClick={() => setItems((a) => a.filter((x) => x.id !== i.id))}>
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
