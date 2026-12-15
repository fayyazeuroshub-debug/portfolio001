'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cases } from '@/data/cases';
import { resetAll, STORE_KEYS } from '@/lib/store';
import { SectionHead } from '../ui/Reveal';
import { isModuleId, MODULES, ModuleView, type ModuleId } from './modules';
import { useClients, useFollowUps, useInvites, useProfiles, useProposals, useTasks } from './state';

export { MODULES };

type Hit = { id: string; module: ModuleId; title: string; kind: string };

export function CommandCenter() {
  const [mod, setMod] = useState<ModuleId>('overview');
  const [focus, setFocus] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const [openSearch, setOpenSearch] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [proposals] = useProposals();
  const [invites] = useInvites();
  const [clients] = useClients();
  const [tasks] = useTasks();
  const [fus] = useFollowUps();
  const [profiles] = useProfiles();

  const go = useCallback((m: string, id?: string) => {
    setMod(m as ModuleId);
    setFocus(id);
    history.replaceState(null, '', `#command/${m}`);
    const r = panelRef.current?.getBoundingClientRect();
    if (!id && r && (r.top < 0 || r.top > window.innerHeight * 0.6)) window.scrollBy({ top: r.top - 90, behavior: 'smooth' });
  }, []);

  // Deep links: #command/<module>
  useEffect(() => {
    const apply = () => {
      const m = location.hash.match(/^#command\/(\w+)/)?.[1];
      if (isModuleId(m)) setMod(m);
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, []);

  // ⌘K / Ctrl+K and "/" focus search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName);
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        document.getElementById('command')?.scrollIntoView({ behavior: 'smooth' });
        searchRef.current?.focus();
        setOpenSearch(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hits = useMemo<Hit[]>(() => {
    const n = q.trim().toLowerCase();
    if (!n) return [];
    const all: Hit[] = [
      ...MODULES.map((m) => ({ id: '', module: m.id, title: m.label, kind: 'Module' })),
      ...proposals.map((p) => ({ id: p.id, module: 'bidding' as const, title: p.job, kind: 'Proposal' })),
      ...invites.map((p) => ({ id: p.id, module: 'invites' as const, title: p.job, kind: 'Invite' })),
      ...clients.map((p) => ({ id: p.id, module: 'crm' as const, title: `${p.name} · ${p.industry}`, kind: 'Client' })),
      ...tasks.map((p) => ({ id: p.id, module: 'projects' as const, title: p.title, kind: 'Task' })),
      ...fus.map((p) => ({ id: p.id, module: 'followups' as const, title: `${p.client}: ${p.message}`, kind: 'Follow-up' })),
      ...profiles.map((p) => ({ id: p.id, module: 'profiles' as const, title: p.name, kind: 'Profile' })),
      ...cases.map((c) => ({ id: c.id, module: 'cases' as const, title: c.title, kind: 'Case study' })),
    ];
    return all.filter((h) => h.title.toLowerCase().includes(n) || h.kind.toLowerCase().includes(n)).slice(0, 12);
  }, [q, proposals, invites, clients, tasks, fus, profiles]);

  const pick = (h: Hit) => {
    go(h.module, h.id || undefined);
    setQ('');
    setOpenSearch(false);
  };

  const current = MODULES.find((m) => m.id === mod)!;

  return (
    <section id="command" data-tone="light" className="relative bg-gradient-to-b from-beige via-[#e3d8c3] to-[#cfc3ad] py-28 md:py-36">
      <div className="mx-auto max-w-site px-5 md:px-8">
        <p className="eyebrow mb-6 text-walnut/70">Stage 02 — Upwork Operations</p>
        <SectionHead
          index="04"
          eyebrow="Command Center"
          title={
            <>
              An operations workspace <span className="italic text-olive">you can actually use.</span>
            </>
          }
          intro={
            <>
              Twelve working modules: bidding, invitations, CRM, profiles, Kanban, follow-ups, AI workflows, analytics and more. Verified figures come from the 15–27 August 2026 report. Everything marked <span className="sim-badge align-middle">◌ Simulated</span> is fictional demo data stored only in your browser; there is no live Upwork connection.
            </>
          }
        />

        <div className="overflow-hidden rounded-[28px] border border-black/10 bg-paper shadow-[0_60px_120px_-50px_rgba(58,40,27,0.55)]">
          {/* Window chrome */}
          <div className="flex flex-wrap items-center gap-3 border-b border-black/5 bg-ivory/90 px-4 py-3">
            <div className="flex gap-1.5" aria-hidden>
              <span className="h-3 w-3 rounded-full bg-[#d7826a]" />
              <span className="h-3 w-3 rounded-full bg-gold" />
              <span className="h-3 w-3 rounded-full bg-olive-light" />
            </div>
            <p className="font-mono text-[11px] text-muted">fayyaz-ops / {current.label.toLowerCase()}</p>
            <div className="relative ml-auto w-full sm:w-80">
              <input
                ref={searchRef}
                className="field py-1.5 pr-14"
                placeholder="Search everything…"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setOpenSearch(true);
                  setCursor(0);
                }}
                onFocus={() => setOpenSearch(true)}
                onBlur={() => setTimeout(() => setOpenSearch(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setCursor((c) => Math.min(hits.length - 1, c + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setCursor((c) => Math.max(0, c - 1));
                  } else if (e.key === 'Enter' && hits[cursor]) pick(hits[cursor]);
                  else if (e.key === 'Escape') {
                    setQ('');
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                role="combobox"
                aria-expanded={openSearch && hits.length > 0}
                aria-controls="cc-search-list"
                aria-label="Search the command center"
              />
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-black/10 bg-white px-1.5 font-mono text-[10px] text-muted">Ctrl K</kbd>
              {openSearch && q && (
                <ul id="cc-search-list" role="listbox" className="absolute right-0 top-full z-30 mt-2 max-h-80 w-full overflow-auto rounded-xl border border-black/10 bg-paper p-1 shadow-xl scroll-thin">
                  {hits.length === 0 && <li className="px-3 py-2 text-xs text-muted">No results for “{q}”.</li>}
                  {hits.map((h, i) => (
                    <li key={`${h.kind}-${h.id}-${h.title}`} role="option" aria-selected={i === cursor}>
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${i === cursor ? 'bg-ivory' : 'hover:bg-ivory'}`}>
                        <span className="truncate text-ink">{h.title}</span>
                        <span className="flex-none font-mono text-[10px] uppercase text-muted">{h.kind}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {confirmReset ? (
              <span className="flex items-center gap-1 text-xs">
                Reset demo data?
                <button
                  type="button"
                  className="btn-sm bg-ink text-paper"
                  onClick={() => {
                    resetAll(STORE_KEYS.filter((k) => k !== 'messages'));
                    setConfirmReset(false);
                  }}
                >
                  Yes
                </button>
                <button type="button" className="btn-sm border border-black/10" onClick={() => setConfirmReset(false)}>
                  No
                </button>
              </span>
            ) : (
              <button type="button" className="btn-sm border border-black/10 text-muted hover:text-ink" onClick={() => setConfirmReset(true)}>
                Reset demo data
              </button>
            )}
          </div>

          <div className="grid lg:grid-cols-[230px_1fr]">
            {/* Sidebar */}
            <nav aria-label="Command center modules" className="border-b border-black/5 bg-walnut-deep text-ivory lg:border-b-0">
              <ul className="flex gap-1 overflow-x-auto p-2 scroll-thin lg:flex-col lg:overflow-visible lg:p-3">
                {MODULES.map((m) => (
                  <li key={m.id} className="flex-none">
                    <button
                      type="button"
                      onClick={() => go(m.id)}
                      aria-current={mod === m.id ? 'page' : undefined}
                      className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-left text-[13px] transition ${mod === m.id ? 'bg-ivory text-ink shadow' : 'text-ivory/70 hover:bg-white/10 hover:text-ivory'}`}
                    >
                      <span className={`font-mono text-[10px] ${mod === m.id ? 'text-gold-deep' : 'text-gold/70'}`}>{m.n}</span>
                      <span aria-hidden className="w-4 text-center">{m.glyph}</span>
                      {m.label}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="hidden p-4 lg:block">
                <div className="rounded-xl border border-white/10 p-3 text-[11px] leading-relaxed text-ivory/60">
                  <span className="mb-1 block font-mono uppercase tracking-wider text-gold">Data legend</span>
                  <span className="text-olive-light">● Verified</span>: report or CV.
                  <br />
                  <span className="text-gold-light">◌ Simulated</span>: fictional demo, saved locally.
                </div>
              </div>
            </nav>

            {/* Module panel */}
            <div ref={panelRef} className="min-h-[640px] p-5 md:p-8" role="region" aria-label={current.label} aria-live="polite">
              <ModuleView mod={mod} focus={focus} go={go} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
