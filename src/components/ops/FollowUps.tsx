'use client';

import { useState } from 'react';
import { dailyLog, REPORT_PERIOD } from '@/data/report';
import type { FollowUp } from '@/data/seed';
import { uid } from '@/lib/store';
import { BarChart, ChartFrame, S } from '../charts/Charts';
import { useClients, useFollowUps, today } from './state';
import { DataTag, Empty, ModuleHeader, Pill, useHighlight } from './ui';

const addDays = (d: string, n: number) => {
  const x = new Date(d + 'T00:00:00');
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

export function FollowUps({ focus }: { focus?: string }) {
  const [items, setItems] = useFollowUps();
  const [clients] = useClients();
  const [tab, setTab] = useState<'Due' | 'Upcoming' | 'Done'>('Due');
  const [draft, setDraft] = useState({ client: clients[0]?.name ?? '', channel: 'Upwork' as FollowUp['channel'], due: today(), message: '' });
  useHighlight(focus);

  const t = today();
  const groups = {
    Due: items.filter((f) => !f.done && f.due <= t),
    Upcoming: items.filter((f) => !f.done && f.due > t),
    Done: items.filter((f) => f.done),
  };
  const update = (id: string, patch: Partial<FollowUp>) => setItems((a) => a.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  return (
    <div>
      <ModuleHeader n="07" title="Follow-up management" desc="A disciplined follow-up queue: due today, upcoming and completed, with snooze and next-attempt scheduling." tag="mixed" />

      <div className="mb-6 rounded-2xl border border-[var(--line)] bg-white/60 p-5">
        <ChartFrame
          title="Client follow-ups per day"
          subtitle={`${REPORT_PERIOD} · 160+ logged in total (daily log sums to 163), mostly personalised`}
          series={[S.followUps]}
          badge={<DataTag tag="verified" />}
          table={{ head: ['Date', 'Follow-ups'], rows: dailyLog.map((d) => [d.date, d.followUps]) }}
        >
          <BarChart data={dailyLog} xKey="date" series={[S.followUps]} height={180} />
        </ChartFrame>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex rounded-full border border-[var(--line)] p-0.5" role="tablist">
              {(['Due', 'Upcoming', 'Done'] as const).map((k) => (
                <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`btn-sm ${tab === k ? 'bg-ink text-paper' : 'text-muted'}`}>
                  {k} <span className="ml-1 opacity-60">{groups[k].length}</span>
                </button>
              ))}
            </div>
            <DataTag tag="simulated" />
          </div>
          {groups[tab].length === 0 ? (
            <Empty>{tab === 'Due' ? 'Inbox zero: nothing due today.' : 'Nothing here yet.'}</Empty>
          ) : (
            <ul className="space-y-2" role="tabpanel">
              {groups[tab].map((f) => (
                <li key={f.id} data-rec={f.id} className="rounded-xl border border-[var(--line)] bg-white/70 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-ink">{f.client}</p>
                      <p className="mt-0.5 text-xs text-ink/70">{f.message}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Pill tone="info">{f.channel}</Pill>
                      <Pill tone={!f.done && f.due < t ? 'bad' : 'neutral'}>{f.due}</Pill>
                      <Pill>#{f.attempt}</Pill>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {!f.done ? (
                      <>
                        <button type="button" className="btn-sm bg-olive text-white hover:bg-olive-deep" onClick={() => update(f.id, { done: true })}>
                          Mark sent
                        </button>
                        <button type="button" className="btn-sm border border-[var(--line)]" onClick={() => update(f.id, { due: addDays(f.due > t ? f.due : t, 1) })}>
                          Snooze 1 day
                        </button>
                        <button type="button" className="btn-sm border border-[var(--line)]" onClick={() => update(f.id, { due: addDays(f.due > t ? f.due : t, 3) })}>
                          Snooze 3 days
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn-sm border border-[var(--line)]"
                        onClick={() => setItems((a) => [...a, { ...f, id: uid(), done: false, attempt: f.attempt + 1, due: addDays(t, 2), message: `Follow-up #${f.attempt + 1}: ` }])}
                      >
                        Schedule next attempt (+2 days)
                      </button>
                    )}
                    <button type="button" className="btn-sm text-muted hover:text-[#8a3a20]" onClick={() => setItems((a) => a.filter((x) => x.id !== f.id))}>
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <form
          className="h-fit rounded-2xl border border-[var(--line)] bg-ivory/80 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.message.trim() || !draft.client) return;
            setItems((a) => [...a, { id: uid(), client: draft.client, channel: draft.channel, due: draft.due, message: draft.message.trim(), done: false, attempt: 1 }]);
            setDraft({ ...draft, message: '' });
          }}
        >
          <p className="font-display text-xl text-ink">Schedule a follow-up</p>
          <label className="mt-3 block text-xs text-muted">
            Client
            <select className="field mt-1" value={draft.client} onChange={(e) => setDraft({ ...draft, client: e.target.value })}>
              {clients.map((c) => (
                <option key={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">
              Channel
              <select className="field mt-1" value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value as FollowUp['channel'] })}>
                {['Upwork', 'Email', 'LinkedIn'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-muted">
              Due
              <input type="date" className="field mt-1" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
            </label>
          </div>
          <label className="mt-2 block text-xs text-muted">
            Personalised message angle
            <textarea className="field mt-1 min-h-[80px]" value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} placeholder="Reference something specific to their project…" />
          </label>
          <button type="submit" className="btn-dark mt-3 w-full" disabled={!draft.message.trim()}>
            Add to queue
          </button>
        </form>
      </div>
    </div>
  );
}
