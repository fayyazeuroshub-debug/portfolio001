'use client';

import { useMemo, useState } from 'react';
import type { Client, Stage } from '@/data/seed';
import { uid } from '@/lib/store';
import { HBars } from '../charts/Charts';
import { useClients, today } from './state';
import { Drawer, Empty, Field, ModuleHeader, Pill, Search, Select, Toolbar, useHighlight } from './ui';

export const STAGES: Stage[] = ['Prospect', 'Contacted', 'In discussion', 'Test task', 'Won', 'Lost'];
const SOURCES: Client['source'][] = ['Upwork invite', 'Upwork proposal', 'LinkedIn', 'Referral'];
const tone = (s: Stage) => (({ Prospect: 'neutral', Contacted: 'info', 'In discussion': 'gold', 'Test task': 'warn', Won: 'good', Lost: 'bad' }) as const)[s];

const blank = (): Client => ({ id: uid(), name: '', industry: '', region: '', stage: 'Prospect', source: 'Upwork invite', value: '', nextStep: '', notes: '', updated: today() });

export function CRM({ focus }: { focus?: string }) {
  const [items, setItems] = useClients();
  const [q, setQ] = useState('');
  const [stage, setStage] = useState<'All' | Stage>('All');
  const [source, setSource] = useState<'All' | Client['source']>('All');
  const [view, setView] = useState<'Table' | 'Pipeline'>('Table');
  const [edit, setEdit] = useState<Client | null>(null);
  useHighlight(focus);

  const list = useMemo(() => {
    const n = q.toLowerCase();
    return items.filter(
      (c) => (stage === 'All' || c.stage === stage) && (source === 'All' || c.source === source) && (!n || `${c.name} ${c.industry} ${c.region} ${c.notes} ${c.nextStep}`.toLowerCase().includes(n)),
    );
  }, [items, q, stage, source]);

  const save = (c: Client) => {
    if (!c.name.trim()) return;
    const rec = { ...c, updated: today() };
    setItems((a) => (a.some((x) => x.id === c.id) ? a.map((x) => (x.id === c.id ? rec : x)) : [rec, ...a]));
    setEdit(null);
  };
  const move = (c: Client, dir: 1 | -1) => {
    const i = STAGES.indexOf(c.stage) + dir;
    if (i < 0 || i >= STAGES.length) return;
    setItems((a) => a.map((x) => (x.id === c.id ? { ...x, stage: STAGES[i], updated: today() } : x)));
  };

  return (
    <div>
      <ModuleHeader
        n="04"
        title="Client acquisition & CRM"
        desc="Anonymised demo client directory with an editable record for every relationship, a stage pipeline and source filters. Real client names are kept confidential."
        tag="simulated"
        actions={
          <button type="button" className="btn-dark py-2" onClick={() => setEdit(blank())}>
            + Add client
          </button>
        }
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-5 lg:col-span-1">
          <p className="mb-3 text-sm font-semibold text-ink">Pipeline by stage</p>
          <HBars rows={STAGES.map((s) => ({ label: s, value: items.filter((c) => c.stage === s).length }))} />
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-5 lg:col-span-2">
          <p className="mb-3 text-sm font-semibold text-ink">Acquisition sources</p>
          <HBars color="var(--s2)" rows={SOURCES.map((s) => ({ label: s, value: items.filter((c) => c.source === s).length }))} />
        </div>
      </div>

      <Toolbar>
        <Search value={q} onChange={setQ} placeholder="Search clients, industries, notes" />
        <Select label="Stage" value={stage} onChange={setStage} options={['All', ...STAGES] as const} />
        <Select label="Source" value={source} onChange={setSource} options={['All', ...SOURCES] as const} />
        <div className="flex rounded-full border border-[var(--line)] p-0.5" role="group" aria-label="View">
          {(['Table', 'Pipeline'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`btn-sm ${view === v ? 'bg-ink text-paper' : 'text-muted'}`}>
              {v}
            </button>
          ))}
        </div>
      </Toolbar>

      {list.length === 0 ? (
        <Empty>No clients match these filters.</Empty>
      ) : view === 'Table' ? (
        <div className="overflow-x-auto rounded-xl border border-[var(--line)] scroll-thin">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-ivory/80 text-left text-xs text-muted">
              <tr>
                {['Client', 'Industry', 'Region', 'Source', 'Stage', 'Next step', 'Updated', ''].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} data-rec={c.id} className="border-t border-[var(--line)] bg-white/50 hover:bg-white">
                  <td className="px-4 py-2.5 font-medium text-ink">{c.name}</td>
                  <td className="px-4 text-xs text-muted">{c.industry}</td>
                  <td className="px-4 text-xs text-muted">{c.region}</td>
                  <td className="px-4 text-xs text-muted">{c.source}</td>
                  <td className="px-4">
                    <Pill tone={tone(c.stage)}>{c.stage}</Pill>
                  </td>
                  <td className="px-4 text-xs text-ink/80">{c.nextStep}</td>
                  <td className="px-4 text-xs tabular-nums text-muted">{c.updated}</td>
                  <td className="px-4">
                    <button type="button" className="btn-sm border border-[var(--line)]" onClick={() => setEdit(c)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-3 overflow-x-auto pb-2 scroll-thin md:grid-cols-3 xl:grid-cols-6">
          {STAGES.map((s) => (
            <div key={s} className="min-w-[180px] rounded-xl bg-ivory/70 p-2">
              <p className="mb-2 flex justify-between px-1 text-xs font-semibold text-ink">
                {s} <span className="text-muted">{list.filter((c) => c.stage === s).length}</span>
              </p>
              {list
                .filter((c) => c.stage === s)
                .map((c) => (
                  <div key={c.id} data-rec={c.id} className="mb-2 rounded-lg border border-[var(--line)] bg-white p-2.5 text-xs">
                    <button type="button" className="text-left font-medium text-ink hover:underline" onClick={() => setEdit(c)}>
                      {c.name}
                    </button>
                    <p className="text-muted">{c.industry}</p>
                    <div className="mt-2 flex justify-between">
                      <button type="button" aria-label={`Move ${c.name} back`} disabled={s === STAGES[0]} className="btn-sm border border-[var(--line)] px-2 py-0.5 disabled:opacity-30" onClick={() => move(c, -1)}>
                        ←
                      </button>
                      <button type="button" aria-label={`Advance ${c.name}`} disabled={s === STAGES[STAGES.length - 1]} className="btn-sm border border-[var(--line)] px-2 py-0.5 disabled:opacity-30" onClick={() => move(c, 1)}>
                        →
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}

      <Drawer open={!!edit} title={edit && items.some((x) => x.id === edit.id) ? 'Client record' : 'New client'} onClose={() => setEdit(null)}>
        {edit && <ClientForm value={edit} onSave={save} onDelete={() => { setItems((a) => a.filter((x) => x.id !== edit.id)); setEdit(null); }} />}
      </Drawer>
    </div>
  );
}

function ClientForm({ value, onSave, onDelete }: { value: Client; onSave: (c: Client) => void; onDelete: () => void }) {
  const [c, setC] = useState(value);
  const t = (k: keyof Client) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setC({ ...c, [k]: e.target.value });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(c);
      }}
    >
      <p className="mb-4 rounded-lg bg-gold/10 p-3 text-xs text-gold-deep">Demo CRM: please use anonymised names. Records stay in this browser only.</p>
      <Field label="Client name *">
        <input className="field" required value={c.name} onChange={t('name')} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Industry">
          <input className="field" value={c.industry} onChange={t('industry')} />
        </Field>
        <Field label="Region">
          <input className="field" value={c.region} onChange={t('region')} />
        </Field>
        <Field label="Stage">
          <select className="field" value={c.stage} onChange={t('stage')}>
            {STAGES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Source">
          <select className="field" value={c.source} onChange={t('source')}>
            {SOURCES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Engagement type">
        <input className="field" value={c.value} onChange={t('value')} placeholder="Hourly, fixed, retainer…" />
      </Field>
      <Field label="Next step">
        <input className="field" value={c.nextStep} onChange={t('nextStep')} />
      </Field>
      <Field label="Notes">
        <textarea className="field min-h-[90px]" value={c.notes} onChange={t('notes')} />
      </Field>
      <div className="mt-4 flex justify-between">
        <button type="button" className="btn-sm text-[#8a3a20] hover:underline" onClick={onDelete}>
          Delete
        </button>
        <button type="submit" className="btn-dark">
          Save record
        </button>
      </div>
    </form>
  );
}
