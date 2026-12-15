'use client';

import { useMemo, useState } from 'react';
import { PROFILES, type Proposal, type ProposalStatus } from '@/data/seed';
import { uid } from '@/lib/store';
import { useProposals, today } from './state';
import { Drawer, Empty, Field, Kpi, ModuleHeader, Pill, Search, Select, Toolbar, useHighlight } from './ui';

const STATUSES: ProposalStatus[] = ['Draft', 'Submitted', 'Viewed', 'Interview', 'Declined', 'Archived'];
const tone = (s: ProposalStatus) => (({ Draft: 'neutral', Submitted: 'info', Viewed: 'gold', Interview: 'good', Declined: 'bad', Archived: 'neutral' }) as const)[s];

/** Weighted fit score used by the fit checker. Transparent, rules-based. */
export function fitScore(f: { scope: number; budget: number; client: number; match: number; competition: number }) {
  return Math.round(f.scope * 0.25 + f.budget * 0.2 + f.client * 0.2 + f.match * 0.25 + (100 - f.competition) * 0.1);
}

const blank = (): Proposal => ({ id: uid(), job: '', category: 'Web Dev', profile: PROFILES[0], connects: 10, fit: 70, status: 'Draft', date: today(), notes: '' });

export function Bidding({ focus }: { focus?: string }) {
  const [items, setItems] = useProposals();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'All' | ProposalStatus>('All');
  const [sort, setSort] = useState<'Newest' | 'Fit' | 'Connects'>('Newest');
  const [edit, setEdit] = useState<Proposal | null>(null);
  const [fit, setFit] = useState({ scope: 70, budget: 60, client: 70, match: 80, competition: 50 });
  useHighlight(focus);

  const list = useMemo(() => {
    const n = q.toLowerCase();
    return items
      .filter((p) => (status === 'All' || p.status === status) && (!n || `${p.job} ${p.category} ${p.profile} ${p.notes}`.toLowerCase().includes(n)))
      .sort((a, b) => (sort === 'Fit' ? b.fit - a.fit : sort === 'Connects' ? b.connects - a.connects : b.date.localeCompare(a.date)));
  }, [items, q, status, sort]);

  const save = (p: Proposal) => {
    if (!p.job.trim()) return;
    setItems((all) => (all.some((x) => x.id === p.id) ? all.map((x) => (x.id === p.id ? p : x)) : [p, ...all]));
    setEdit(null);
  };
  const score = fitScore(fit);
  const sent = items.filter((p) => p.status !== 'Draft');

  return (
    <div>
      <ModuleHeader
        n="02"
        title="Upwork bidding & proposals"
        desc="Proposal pipeline with a rules-based fit check before any Connects are spent. Mirrors the scope/timeline checks recorded in the August 2026 report."
        tag="simulated"
        actions={
          <button type="button" className="btn-dark py-2" onClick={() => setEdit(blank())}>
            + New proposal
          </button>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Proposals (demo)" value={items.length} />
        <Kpi label="Sent" value={sent.length} />
        <Kpi label="Interviews" value={items.filter((p) => p.status === 'Interview').length} />
        <Kpi label="Avg fit score" value={items.length ? Math.round(items.reduce((a, p) => a + p.fit, 0) / items.length) : '—'} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Toolbar>
            <Search value={q} onChange={setQ} placeholder="Search jobs, profiles, notes" />
            <Select label="Status" value={status} onChange={setStatus} options={['All', ...STATUSES] as const} />
            <Select label="Sort" value={sort} onChange={setSort} options={['Newest', 'Fit', 'Connects'] as const} />
          </Toolbar>
          {list.length === 0 ? (
            <Empty>No proposals match these filters.</Empty>
          ) : (
            <ul className="space-y-2">
              {list.map((p) => (
                <li key={p.id} data-rec={p.id} className="rounded-xl border border-[var(--line)] bg-white/70 p-4 transition hover:shadow-md">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button type="button" className="text-left" onClick={() => setEdit(p)}>
                      <p className="font-medium text-ink hover:underline">{p.job}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {p.profile} · {p.connects} Connects · {p.date}
                      </p>
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted" title="Fit score">
                        fit {p.fit}
                      </span>
                      <select
                        aria-label={`Status of ${p.job}`}
                        className="rounded-full border border-[var(--line)] bg-transparent px-2 py-1 text-xs"
                        value={p.status}
                        onChange={(e) => setItems((all) => all.map((x) => (x.id === p.id ? { ...x, status: e.target.value as ProposalStatus } : x)))}
                      >
                        {STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                      <Pill tone={tone(p.status)}>{p.status}</Pill>
                    </div>
                  </div>
                  {p.notes && <p className="mt-2 text-xs text-ink/70">{p.notes}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="rounded-2xl border border-[var(--line)] bg-ivory/80 p-5" aria-label="Fit check">
          <p className="font-display text-xl text-ink">Pre-bid fit check</p>
          <p className="mt-1 text-xs text-muted">Weighted: scope 25%, profile match 25%, budget 20%, client history 20%, competition 10% (inverted).</p>
          {(
            [
              ['scope', 'Scope clarity'],
              ['budget', 'Budget realism'],
              ['client', 'Client history'],
              ['match', 'Profile match'],
              ['competition', 'Competition level'],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="mt-3 block">
              <span className="flex justify-between text-xs text-ink/80">
                {l} <span className="tabular-nums text-muted">{fit[k]}</span>
              </span>
              <input type="range" min={0} max={100} value={fit[k]} onChange={(e) => setFit({ ...fit, [k]: +e.target.value })} className="w-full accent-olive" />
            </label>
          ))}
          <div className="mt-4 flex items-center justify-between rounded-xl bg-white/70 p-4">
            <div>
              <p className="text-xs text-muted">Fit score</p>
              <p className="font-display text-4xl tabular-nums text-ink">{score}</p>
            </div>
            <Pill tone={score >= 75 ? 'good' : score >= 60 ? 'warn' : 'bad'}>{score >= 75 ? 'Bid' : score >= 60 ? 'Bid with care' : 'Skip'}</Pill>
          </div>
          <button type="button" className="btn-ghost mt-3 w-full" onClick={() => setEdit({ ...blank(), fit: score })}>
            Start a proposal with this score
          </button>
        </aside>
      </div>

      <Drawer open={!!edit} title={edit && items.some((x) => x.id === edit.id) ? 'Edit proposal' : 'New proposal'} onClose={() => setEdit(null)}>
        {edit && <ProposalForm value={edit} onSave={save} onDelete={() => { setItems((a) => a.filter((x) => x.id !== edit.id)); setEdit(null); }} />}
      </Drawer>
    </div>
  );
}

function ProposalForm({ value, onSave, onDelete }: { value: Proposal; onSave: (p: Proposal) => void; onDelete: () => void }) {
  const [p, setP] = useState(value);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(p);
      }}
    >
      <Field label="Job title *">
        <input className="field" required value={p.job} onChange={(e) => setP({ ...p, job: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <input className="field" value={p.category} onChange={(e) => setP({ ...p, category: e.target.value })} />
        </Field>
        <Field label="Status">
          <select className="field" value={p.status} onChange={(e) => setP({ ...p, status: e.target.value as ProposalStatus })}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Freelancer profile">
        <select className="field" value={p.profile} onChange={(e) => setP({ ...p, profile: e.target.value })}>
          {PROFILES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Connects">
          <input className="field" type="number" min={0} value={p.connects} onChange={(e) => setP({ ...p, connects: +e.target.value })} />
        </Field>
        <Field label="Fit (0–100)">
          <input className="field" type="number" min={0} max={100} value={p.fit} onChange={(e) => setP({ ...p, fit: Math.min(100, Math.max(0, +e.target.value)) })} />
        </Field>
        <Field label="Date">
          <input className="field" type="date" value={p.date} onChange={(e) => setP({ ...p, date: e.target.value })} />
        </Field>
      </div>
      <Field label="Notes">
        <textarea className="field min-h-[90px]" value={p.notes} onChange={(e) => setP({ ...p, notes: e.target.value })} />
      </Field>
      <div className="mt-4 flex justify-between">
        <button type="button" className="btn-sm text-[#8a3a20] hover:underline" onClick={onDelete}>
          Delete
        </button>
        <button type="submit" className="btn-dark">
          Save proposal
        </button>
      </div>
    </form>
  );
}
