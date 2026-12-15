'use client';

import { useState } from 'react';
import { useProfiles, today } from './state';
import { Kpi, ModuleHeader, Pill, useHighlight } from './ui';

export function ProfilesOps({ focus }: { focus?: string }) {
  const [items, setItems] = useProfiles();
  const [open, setOpen] = useState<string | null>(null);
  useHighlight(focus);

  const health = (p: (typeof items)[number]) => Math.round(p.completeness * 0.6 + (p.checklist.filter((c) => c.done).length / p.checklist.length) * 40);
  const avg = Math.round(items.reduce((a, p) => a + health(p), 0) / items.length);
  const openItems = items.reduce((a, p) => a + p.checklist.filter((c) => !c.done).length, 0);

  return (
    <div>
      <ModuleHeader
        n="05"
        title="Freelancer profile operations"
        desc="Nine profiles were actively worked during the August 2026 period (verified count). Specialties, scores and checklists here are simulated to show how profile upkeep is managed."
        tag="mixed"
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Profiles worked" value="9" sub="Verified · 15–27 Aug 2026" accent />
        <Kpi label="Avg health (demo)" value={avg} sub="60% completeness + 40% checklist" />
        <Kpi label="Open checklist items" value={openItems} />
        <Kpi label="Updated in last 7 days" value={items.filter((p) => (Date.now() - new Date(p.lastUpdated).getTime()) / 864e5 <= 7).length} />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((p) => {
          const h = health(p);
          const isOpen = open === p.id;
          return (
            <article key={p.id} data-rec={p.id} className="rounded-2xl border border-[var(--line)] bg-white/60 p-4 transition">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">{p.name}</p>
                  <p className="text-xs text-muted">
                    {p.portfolioItems} portfolio items · updated {p.lastUpdated}
                  </p>
                </div>
                <div className="relative h-12 w-12 flex-none" aria-label={`Health ${h} of 100`}>
                  <svg viewBox="0 0 36 36" className="h-12 w-12 -rotate-90">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="var(--grid)" strokeWidth="3" />
                    <circle cx="18" cy="18" r="15" fill="none" stroke={h >= 85 ? 'var(--s1)' : 'var(--s3)'} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(h / 100) * 94.2} 94.2`} />
                  </svg>
                  <span className="absolute inset-0 grid place-items-center text-[11px] font-semibold tabular-nums text-ink">{h}</span>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <Pill tone={h >= 85 ? 'good' : 'warn'}>{h >= 85 ? 'Bid-ready' : 'Needs upkeep'}</Pill>
                <button type="button" className="btn-sm border border-[var(--line)]" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : p.id)}>
                  {isOpen ? 'Hide checklist' : 'Checklist'}
                </button>
              </div>
              {isOpen && (
                <ul className="mt-3 space-y-1.5 border-t border-[var(--line)] pt-3">
                  {p.checklist.map((c, i) => (
                    <li key={c.label}>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-ink/80">
                        <input
                          type="checkbox"
                          className="accent-olive"
                          checked={c.done}
                          onChange={() =>
                            setItems((all) =>
                              all.map((x) => (x.id === p.id ? { ...x, lastUpdated: today(), checklist: x.checklist.map((y, j) => (j === i ? { ...y, done: !y.done } : y)) } : x)),
                            )
                          }
                        />
                        {c.label}
                      </label>
                    </li>
                  ))}
                  <li className="flex items-center gap-2 pt-1 text-xs text-muted">
                    Completeness
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={p.completeness}
                      aria-label={`Completeness of ${p.name}`}
                      className="flex-1 accent-olive"
                      onChange={(e) => setItems((all) => all.map((x) => (x.id === p.id ? { ...x, completeness: +e.target.value, lastUpdated: today() } : x)))}
                    />
                    <span className="w-8 tabular-nums">{p.completeness}%</span>
                  </li>
                </ul>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
