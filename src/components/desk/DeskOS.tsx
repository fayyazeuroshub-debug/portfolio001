'use client';

import { useEffect, useRef, useState } from 'react';
import { DESK_HOTSPOTS, type DeskApp } from '@/data/desk';
import { REPORT_PERIOD, reportKpis } from '@/data/report';
import { usePersisted } from '@/lib/store';
import { isModuleId, MODULES, ModuleView } from '../ops/modules';
import { OnScreenKeyboard } from './OnScreenKeyboard';

export type DeskView = { app: DeskApp | 'home'; focus?: string };

const APPS: { id: DeskApp; n: string; label: string; glyph: string }[] = [
  ...MODULES.map((m) => ({ id: m.id as DeskApp, n: m.n, label: m.label, glyph: m.glyph })),
  { id: 'notes', n: '13', label: 'Notes', glyph: '✐' },
];

const openedBy = (id: DeskApp) =>
  DESK_HOTSPOTS.filter((h) => h.target === id)
    .map((h) => h.name)
    .join(', ');

/** The desk computer: one window where every module can be operated and reviewed.
 *  Every object on the hero desk deep-links into an app here. */
export function DeskOS({ view, onNavigate, onClose }: { view: DeskView; onNavigate: (v: DeskView) => void; onClose: () => void }) {
  const winRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const current = view.app === 'home' ? null : APPS.find((a) => a.id === view.app)!;
  const [keyboard, setKeyboard] = usePersisted('desk-keyboard', false);

  // Lock page scroll, trap focus, close on Escape (unless a module drawer is open on top).
  useEffect(() => {
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    winRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const nested = document.querySelectorAll('[aria-modal="true"]').length > 1;
      if (e.key === 'Escape' && !nested) {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Tab' && !nested && winRef.current) {
        const f = [...winRef.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === winRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      html.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // New app: start at the top.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [view.app]);

  const open = (app: DeskApp | 'home', focus?: string) => onNavigate({ app, focus });

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-graphite/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={winRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="desk-os-title"
        className="os-in relative flex h-[min(94svh,920px)] w-full max-w-[1280px] flex-col overflow-hidden rounded-[22px] border border-white/10 bg-graphite text-ivory shadow-[0_60px_140px_-40px_rgba(0,0,0,0.7)] outline-none"
      >
        {/* Title bar */}
        <header className="flex flex-none items-center gap-3 border-b border-white/10 px-4 py-2.5">
          <span aria-hidden className="grid h-7 w-7 flex-none place-items-center rounded-md bg-gold font-name text-[11px] font-extrabold text-walnut-deep">
            MF
          </span>
          <h2 id="desk-os-title" className="font-name text-sm font-bold tracking-tight">
            Fayyaz Ops OS
          </h2>
          <span className="truncate font-mono text-[11px] text-ivory/50">/ {current ? current.label : 'Desktop'}</span>
          <span className="ml-auto hidden items-center gap-3 font-mono text-[10px] uppercase tracking-wider lg:flex">
            <span className="text-olive-light">● Verified</span>
            <span className="text-gold-light">◌ Simulated</span>
          </span>
          <Clock />
          <button type="button" onClick={onClose} className="btn-sm ml-auto flex-none border border-white/15 text-ivory/80 hover:bg-white/10 hover:text-ivory lg:ml-0">
            Close <kbd className="ml-1 hidden font-mono text-[10px] text-ivory/40 sm:inline">Esc</kbd>
          </button>
        </header>

        {/* Body */}
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto scroll-thin">
          {current ? (
            <div className="min-h-full bg-paper text-ink">
              <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-black/5 bg-ivory/95 px-4 py-2.5 backdrop-blur md:px-6">
                <button type="button" onClick={() => open('home')} className="btn-sm border border-black/10 text-ink hover:bg-white">
                  ← Desktop
                </button>
                <p className="font-mono text-[11px] text-muted">
                  {current.n} · {current.label}
                  {openedBy(current.id) && <span className="hidden sm:inline"> · opened from the desk by: {openedBy(current.id)}</span>}
                </p>
                {isModuleId(current.id) && (
                  <a
                    href={`#command/${current.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onClose();
                      // After the window closes (scroll unlocked): switch the module, then scroll to it.
                      setTimeout(() => {
                        location.hash = `command/${current.id}`;
                        document.getElementById('command')?.scrollIntoView({ behavior: 'smooth' });
                      }, 60);
                    }}
                    className="ml-auto text-xs text-walnut underline decoration-walnut/30 underline-offset-4 hover:decoration-walnut">
                    Open in the Command Center ↓
                  </a>
                )}
              </div>
              <div className="p-5 md:p-8">
                {current.id === 'notes' ? <NotesApp /> : isModuleId(current.id) && <ModuleView mod={current.id} focus={view.focus} go={(m, id) => open(m as DeskApp, id)} />}
              </div>
            </div>
          ) : (
            <Desktop open={open} />
          )}
        </div>

        {keyboard && <OnScreenKeyboard scope={bodyRef} />}

        {/* Dock */}
        <nav aria-label="Apps" className="flex flex-none items-center gap-1 overflow-x-auto border-t border-white/10 bg-black/30 px-3 py-2 scroll-thin">
          <button
            type="button"
            onClick={() => open('home')}
            aria-current={view.app === 'home' ? 'page' : undefined}
            className={`flex-none rounded-lg px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition ${view.app === 'home' ? 'bg-ivory text-ink' : 'text-ivory/70 hover:bg-white/10'}`}
          >
            Desktop
          </button>
          <span aria-hidden className="mx-1 h-5 w-px flex-none bg-white/15" />
          {APPS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => open(a.id)}
              title={a.label}
              aria-label={a.label}
              aria-current={view.app === a.id ? 'page' : undefined}
              className={`grid h-9 w-9 flex-none place-items-center rounded-lg text-base transition ${view.app === a.id ? 'bg-gold text-walnut-deep' : 'text-ivory/75 hover:bg-white/10 hover:text-ivory'}`}
            >
              <span aria-hidden>{a.glyph}</span>
            </button>
          ))}
          <span aria-hidden className="mx-1 ml-auto h-5 w-px flex-none bg-white/15" />
          <button
            type="button"
            onClick={() => setKeyboard((v) => !v)}
            aria-pressed={keyboard}
            title="On-screen keyboard"
            className={`flex-none rounded-lg px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition ${keyboard ? 'bg-gold text-walnut-deep' : 'text-ivory/70 hover:bg-white/10'}`}
          >
            <span aria-hidden>⌨</span> Keyboard
          </button>
        </nav>
      </div>
    </div>
  );
}

function Desktop({ open }: { open: (app: DeskApp) => void }) {
  return (
    <div className="min-h-full bg-[radial-gradient(ellipse_at_85%_0%,rgba(94,106,55,0.45),transparent_55%),linear-gradient(160deg,#222427,#18191b)] p-5 md:p-8">
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <p className="eyebrow text-gold-light/80">Desktop · 13 apps</p>
          <p className="mt-2 max-w-xl text-sm text-ivory/60">Every object on the desk opens one of these apps. Operate them here, review the results here, and close with Esc to return to the desk.</p>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {APPS.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => open(a.id)} className="group flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition hover:border-gold/50 hover:bg-white/[0.08] focus-visible:border-gold">
                  <span aria-hidden className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-black/30 text-lg text-gold-light transition group-hover:bg-gold group-hover:text-walnut-deep">
                    {a.glyph}
                  </span>
                  <span>
                    <span className="block font-mono text-[10px] text-ivory/40">{a.n}</span>
                    <span className="block text-sm font-medium text-ivory">{a.label}</span>
                    {openedBy(a.id) && <span className="mt-1 block text-[11px] leading-snug text-ivory/45">Desk: {openedBy(a.id)}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-white/10 bg-black/25 p-4" aria-labelledby="os-snapshot">
            <h3 id="os-snapshot" className="eyebrow text-olive-light">
              ● Verified snapshot
            </h3>
            <p className="mt-1 text-[11px] text-ivory/45">{REPORT_PERIOD} · period results, not lifetime totals</p>
            <dl className="mt-3 divide-y divide-white/5">
              {reportKpis.map((k) => (
                <div key={k.key} className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-xs text-ivory/65">{k.label}</dt>
                  <dd className="font-mono text-sm text-ivory">{k.value}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={() => open('analytics')} className="mt-3 text-xs text-gold-light underline decoration-gold/30 underline-offset-4 hover:decoration-gold">
              Open the analytics app →
            </button>
          </section>
          <section className="rounded-2xl border border-white/10 bg-black/25 p-4" aria-labelledby="os-map">
            <h3 id="os-map" className="eyebrow text-gold-light">
              Desk map
            </h3>
            <ul className="mt-3 space-y-1.5 text-xs">
              {DESK_HOTSPOTS.filter((h) => h.marker).map((h) => (
                <li key={h.id} className="flex items-center gap-2 text-ivory/65">
                  <span aria-hidden className="w-4 text-center text-gold-light">
                    {h.glyph}
                  </span>
                  <span className="text-ivory/85">{h.name}</span>
                  <span className="ml-auto text-right text-ivory/45">{h.action}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function NotesApp() {
  const [text, setText] = usePersisted('desk-notes', '');
  return (
    <div className="mx-auto max-w-3xl">
      <p className="eyebrow text-olive">13 · Notes</p>
      <h3 className="mt-2 font-display text-3xl text-ink">A scratch pad on the desk</h3>
      <p className="mt-2 text-sm text-muted">Saved only in this browser. Nothing is sent anywhere.</p>
      <textarea
        className="field mt-6 min-h-[45vh] resize-y font-mono text-sm leading-relaxed"
        value={text}
        maxLength={4000}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write anything: a proposal angle, a follow-up to send, a research idea…"
        aria-label="Notes"
      />
      <div className="mt-2 flex items-center justify-between text-xs text-muted">
        <span>{text.length} / 4000</span>
        <button type="button" className="btn-sm border border-black/10 text-ink disabled:opacity-40" disabled={!text} onClick={() => setText('')}>
          Clear
        </button>
      </div>
    </div>
  );
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return (
    <time className="hidden flex-none font-mono text-[11px] text-ivory/55 sm:block" dateTime={now.toISOString()}>
      {now.toLocaleString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
    </time>
  );
}
