'use client';

import { useEffect, useState } from 'react';
import { cases } from '@/data/cases';
import { DataTag, ModuleHeader } from './ui';

const FILTERS = ['All', 'verified', 'cv', 'simulated'] as const;
const LABEL = { All: 'All', verified: 'Verified', cv: 'From CV', simulated: 'Simulated' };

export function Cases({ focus }: { focus?: string }) {
  const [f, setF] = useState<(typeof FILTERS)[number]>('All');
  const [open, setOpen] = useState<string>(focus ?? cases[0].id);
  useEffect(() => {
    if (focus) setOpen(focus);
  }, [focus]);
  const list = cases.filter((c) => f === 'All' || c.basis === f);
  const c = cases.find((x) => x.id === open) ?? list[0];

  return (
    <div>
      <ModuleHeader n="11" title="Portfolio & case studies" desc="Each case states its evidence basis. Figures appear only where the source documents contain them." tag="mixed" />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map((x) => (
          <button key={x} type="button" aria-pressed={f === x} onClick={() => setF(x)} className={`btn-sm border ${f === x ? 'border-ink bg-ink text-paper' : 'border-[var(--line)] text-muted'}`}>
            {LABEL[x]}
          </button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <ul className="space-y-2 lg:col-span-2">
          {list.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => setOpen(x.id)}
                aria-pressed={c?.id === x.id}
                className={`w-full rounded-xl border p-4 text-left transition ${c?.id === x.id ? 'border-gold bg-white shadow-md' : 'border-[var(--line)] bg-white/50 hover:bg-white'}`}
              >
                <p className="eyebrow text-gold-deep">
                  {x.org} · {x.period}
                </p>
                <p className="mt-1 font-display text-lg text-ink">{x.title}</p>
                <p className="mt-1 text-xs text-muted">{x.summary}</p>
              </button>
            </li>
          ))}
        </ul>
        {c && (
          <article className="rounded-2xl border border-[var(--line)] bg-white/70 p-6 lg:col-span-3" aria-live="polite">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="eyebrow text-muted">
                  {c.org} · {c.period}
                </p>
                <h4 className="mt-1 font-display text-3xl text-ink">{c.title}</h4>
              </div>
              <DataTag tag={c.basis} />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-ink/80">{c.summary}</p>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <div>
                <p className="eyebrow text-olive">Challenge</p>
                <p className="mt-2 text-sm leading-relaxed text-ink/80">{c.challenge}</p>
                <p className="eyebrow mt-5 text-olive">Approach</p>
                <ol className="mt-2 space-y-2">
                  {c.approach.map((a, i) => (
                    <li key={i} className="flex gap-2 text-sm text-ink/80">
                      <span className="font-mono text-xs text-gold-deep">{String(i + 1).padStart(2, '0')}</span>
                      {a}
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <p className="eyebrow text-olive">Outcome</p>
                <ul className="mt-2 space-y-2">
                  {c.outcome.map((o) => (
                    <li key={o} className="rounded-lg bg-ivory px-3 py-2 text-sm text-ink">{o}</li>
                  ))}
                </ul>
                <p className="eyebrow mt-5 text-olive">Tools</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {c.tools.map((t) => (
                    <li key={t} className="chip text-ink/70">{t}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-6 text-[11px] text-muted">Client and employee names are withheld for confidentiality.</p>
          </article>
        )}
      </div>
    </div>
  );
}
