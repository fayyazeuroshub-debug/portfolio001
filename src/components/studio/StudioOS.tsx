'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { appById, DESK_OBJECTS, OS_APPS, openedFrom, type OsApp } from '@/data/studioDesk';
import { cases, processSteps, services, type Basis } from '@/data/studio';
import { achievements, careerLabel, cvSkills, cvTools, education, languages, profile, roles } from '@/data/profile';
import { dailyLog, focusAreas, REPORT_PERIOD, reportKpis } from '@/data/report';
import { bidLog, inviteLog, PIPELINE_SOURCE } from '@/data/pipelineLog';
import { usePersisted } from '@/lib/store';
import { BarChart } from '../charts/Charts';
import { OnScreenKeyboard } from '../desk/OnScreenKeyboard';
import { prefersReduced } from './motion';

export type OsView = OsApp | 'home';

const SERIES = [
  { key: 'bids', label: 'Bids', color: '#2a2d31' },
  { key: 'followUps', label: 'Follow-ups', color: '#5e9479' },
];
const BASIS: Record<Basis, string> = { verified: '● Verified report', cv: '● From CV', placeholder: '◌ Placeholder' };

/** Dealflow OS: the one window every desk object opens. Operate and review the whole portfolio here. */
export function StudioOS({ view, onNavigate, onClose }: { view: OsView; onNavigate: (v: OsView) => void; onClose: (thenGoTo?: string) => void }) {
  const winRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [keyboard, setKeyboard] = usePersisted('studio-os-keyboard', false);
  const current = view === 'home' ? null : appById(view);

  // Close with a short exit animation (the screen powering down), then hand back to the desk.
  const closing = useRef(false);
  const close = useCallback(
    (thenGoTo?: string) => {
      const el = winRef.current;
      if (closing.current) return;
      if (!el || prefersReduced() || typeof el.animate !== 'function') return onClose(thenGoTo);
      closing.current = true;
      el.previousElementSibling?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
      const a = el.animate(
        [
          { opacity: 1, transform: 'none', filter: 'brightness(1)' },
          { opacity: 0, transform: 'scale(0.965) translateY(8px)', filter: 'brightness(1.6)' },
        ],
        { duration: 220, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' },
      );
      a.onfinish = () => onClose(thenGoTo);
    },
    [onClose],
  );

  // Lock page scroll, keep focus inside, close on Escape.
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    winRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'Tab' && winRef.current) {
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
      html.style.overflow = prev;
    };
  }, [close]);

  // Each view change slides the new app in; the first view rides on the window's own entrance.
  const firstView = useRef(true);
  useEffect(() => {
    const el = bodyRef.current;
    el?.scrollTo({ top: 0 });
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    if (el && !prefersReduced() && typeof el.animate === 'function') {
      el.animate(
        [
          { opacity: 0, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    }
  }, [view]);

  return (
    <div className="keep-day fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-5">
      <div className="absolute inset-0 bg-st-ink/55 backdrop-blur-[3px]" onClick={() => close()} aria-hidden />
      <div
        ref={winRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="os-title"
        className="os-in relative flex h-[min(94svh,900px)] w-full max-w-[1240px] flex-col overflow-hidden border border-white/10 bg-st-ink text-st-paper shadow-[0_50px_120px_-30px_rgba(0,0,0,0.6)] outline-none"
      >
        <header className="flex flex-none items-center gap-3 border-b border-white/10 px-4 py-2.5">
          <span aria-hidden className="grid h-7 w-7 flex-none place-items-center bg-st-paper font-name text-[11px] font-extrabold text-st-ink">
            MF
          </span>
          <h2 id="os-title" className="text-sm font-medium tracking-tight">
            Dealflow OS
          </h2>
          <span className="truncate font-mono text-[11px] text-st-paper/55">/ {current ? current.label : 'Desktop'}</span>
          <span className="ml-auto hidden items-center gap-4 font-mono text-[10px] uppercase tracking-wider text-st-paper/60 lg:flex">
            <span>
              <span className="text-st-oxide-light">●</span> Verified
            </span>
            <span>◌ Placeholder</span>
          </span>
          <Clock />
          <button type="button" onClick={() => close()} className="ml-auto flex-none border border-white/20 px-3 py-1.5 text-xs text-st-paper/85 transition hover:bg-white/10 hover:text-st-paper lg:ml-0">
            Close <kbd className="ml-1 hidden font-mono text-[10px] text-st-paper/45 sm:inline">Esc</kbd>
          </button>
        </header>

        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto scroll-thin">
          {current ? (
            <div className="min-h-full bg-st-paper text-st-ink">
              <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-st-line bg-st-paper/95 px-4 py-2.5 backdrop-blur md:px-8">
                <button type="button" onClick={() => onNavigate('home')} className="border border-st-ink/15 px-3 py-1.5 text-xs transition hover:bg-st-bg">
                  ← Desktop
                </button>
                <p className="font-mono text-[11px] uppercase tracking-wider text-st-mute">
                  {current.n} · {current.label}
                  {openedFrom(current.id) && <span className="hidden normal-case tracking-normal sm:inline"> · on the desk: {openedFrom(current.id)}</span>}
                </p>
              </div>
              <div className="px-5 py-8 md:px-10 md:py-10">
                <AppView app={current.id} go={onNavigate} close={close} />
              </div>
            </div>
          ) : (
            <Desktop open={onNavigate} />
          )}
        </div>

        {keyboard && <OnScreenKeyboard scope={bodyRef} />}

        <nav aria-label="Apps" className="flex flex-none items-center gap-1 overflow-x-auto border-t border-white/10 bg-black/25 px-3 py-2 scroll-thin">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-current={view === 'home' ? 'page' : undefined}
            className={`flex-none px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition ${view === 'home' ? 'bg-st-paper text-st-ink' : 'text-st-paper/70 hover:bg-white/10'}`}
          >
            Desktop
          </button>
          <span aria-hidden className="mx-1 h-5 w-px flex-none bg-white/15" />
          {OS_APPS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onNavigate(a.id)}
              aria-current={view === a.id ? 'page' : undefined}
              className={`flex flex-none items-center gap-1.5 px-2.5 py-1.5 text-xs transition ${view === a.id ? 'bg-st-paper text-st-ink' : 'text-st-paper/75 hover:bg-white/10 hover:text-st-paper'}`}
            >
              <span aria-hidden className={view === a.id ? 'text-st-oxide' : 'text-st-oxide-light'}>
                {a.glyph}
              </span>
              {a.label}
            </button>
          ))}
          <span aria-hidden className="mx-1 ml-auto h-5 w-px flex-none bg-white/15" />
          <button
            type="button"
            onClick={() => setKeyboard((v) => !v)}
            aria-pressed={keyboard}
            className={`flex-none px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition ${keyboard ? 'bg-st-paper text-st-ink' : 'text-st-paper/70 hover:bg-white/10'}`}
          >
            <span aria-hidden>⌨</span> Keyboard
          </button>
        </nav>
      </div>
    </div>
  );
}

/* ---------- desktop ---------- */

function Desktop({ open }: { open: (v: OsView) => void }) {
  const show = reportKpis.filter((k) => ['bids', 'followups', 'leads', 'profiles'].includes(k.key));
  return (
    <div className="min-h-full bg-[radial-gradient(ellipse_at_90%_-10%,rgba(154,58,32,0.28),transparent_55%),linear-gradient(165deg,#24272b,#1b1d1a)] p-5 md:p-8">
      <Overview open={open} />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_330px]">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-st-oxide-light">Desktop · {OS_APPS.length} apps</p>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-st-paper/70">
            Every object on the desk opens one of these apps. Read and use them here, then close with Esc to go back to the desk.
          </p>
          <ul className="mt-6 grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-3 xl:grid-cols-4">
            {OS_APPS.map((a) => (
              <li key={a.id} className="bg-st-ink">
                <button type="button" onClick={() => open(a.id)} className="group flex h-full w-full flex-col items-start gap-4 p-4 text-left transition hover:bg-white/[0.06] md:p-5">
                  <span aria-hidden className="grid h-9 w-9 place-items-center border border-white/15 text-base text-st-oxide-light transition group-hover:border-st-paper group-hover:bg-st-paper group-hover:text-st-ink">
                    {a.glyph}
                  </span>
                  <span>
                    <span className="block font-mono text-[10px] text-st-paper/45">{a.n}</span>
                    <span className="block text-sm font-medium">{a.label}</span>
                    <span className="mt-1 block text-[11px] leading-snug text-st-paper/55">{a.blurb}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <aside className="space-y-5">
          <section aria-labelledby="os-snap" className="border border-white/10 bg-black/20 p-4">
            <h3 id="os-snap" className="font-mono text-[11px] uppercase tracking-wider">
              <span className="text-st-oxide-light">●</span> Verified snapshot
            </h3>
            <p className="mt-1 text-[11px] text-st-paper/55">{REPORT_PERIOD} · period results, not lifetime totals</p>
            <dl className="mt-3 divide-y divide-white/10">
              {show.map((k) => (
                <div key={k.key} className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-xs text-st-paper/70">{k.label}</dt>
                  <dd className="font-display text-lg font-light">{k.value}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={() => open('overview')} className="mt-3 text-xs text-st-oxide-light underline underline-offset-4">
              Open the full report →
            </button>
          </section>
          <section aria-labelledby="os-desk" className="border border-white/10 bg-black/20 p-4">
            <h3 id="os-desk" className="font-mono text-[11px] uppercase tracking-wider">
              Desk map
            </h3>
            <ul className="mt-3 space-y-1.5 text-xs">
              {DESK_OBJECTS.map((o) => (
                <li key={o.id} className="flex gap-2 text-st-paper/70">
                  <span className="w-5 flex-none font-mono text-[10px] text-st-oxide-light">{o.key}</span>
                  <span className="text-st-paper/90">{o.name}</span>
                  <span className="ml-auto text-right text-st-paper/55">{o.action}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** Portfolio overview: who, where, what, all verified. Career facts first, dated results kept apart. */
function Overview({ open }: { open: (v: OsView) => void }) {
  const [now, before] = roles;
  return (
    <section aria-labelledby="os-overview" className="border border-white/10 bg-black/20 p-5 md:p-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-st-oxide-light">Portfolio overview · from the CV</p>
      <h3 id="os-overview" className="mt-2 font-display text-3xl font-light tracking-tight md:text-4xl">
        {profile.name}
      </h3>
      <p className="mt-1 text-sm text-st-paper/70">
        {now.alt} at {now.org} · business development and Upwork operations · {careerLabel} of experience since Jan 2023
      </p>
      <div className="mt-5 grid gap-px bg-white/10 md:grid-cols-2">
        {[now, before].map((r) => (
          <div key={r.id} className="bg-st-ink p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-st-paper/50">{r.label}</p>
            <p className="mt-1 text-sm font-medium">
              {r.org} · {r.role}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-st-paper/65">{r.summary}</p>
          </div>
        ))}
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-st-paper/50">Education</dt>
          <dd className="mt-0.5 text-st-paper/85">BS Computer Science, FURC ({education.period})</dd>
        </div>
        <div>
          <dt className="text-st-paper/50">Languages</dt>
          <dd className="mt-0.5 text-st-paper/85">{languages.map((l) => l.name).join(', ')}</dd>
        </div>
        <div>
          <dt className="text-st-paper/50">Based in</dt>
          <dd className="mt-0.5 text-st-paper/85">{profile.region} · PKT (UTC+5)</dd>
        </div>
      </dl>
      <div className="mt-5 grid gap-px bg-white/10 sm:grid-cols-2">
        <div className="bg-st-ink p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-st-oxide-light">● Bidding log · {bidLog.period}</p>
          <p className="mt-2 text-sm text-st-paper/85">
            {bidLog.logged} Upwork bids submitted ({bidLog.training} of them training bids) · {inviteLog.handled} invites worked, {inviteLog.period}
          </p>
          <p className="mt-2 text-[11px] text-st-paper/45">{PIPELINE_SOURCE}. Dated counts, not lifetime totals.</p>
        </div>
        <div className="bg-st-ink p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-st-oxide-light">● Performance report · {REPORT_PERIOD}</p>
          <p className="mt-2 text-sm text-st-paper/85">
            {reportKpis.filter((k) => ['bids', 'followups', 'leads'].includes(k.key)).map((k) => `${k.value} ${k.label.toLowerCase()}`).join(' · ')}
          </p>
          <button type="button" onClick={() => open('overview')} className="mt-2 text-xs text-st-oxide-light underline underline-offset-4">
            Open the full report →
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------- apps ---------- */

function AppTitle({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <div className="max-w-3xl">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-st-oxide">{eyebrow}</p>
      <h3 className="mt-3 font-display text-3xl font-light tracking-tight md:text-4xl">{title}</h3>
      {intro && <p className="mt-3 text-[15px] leading-relaxed text-st-mute">{intro}</p>}
    </div>
  );
}

function AppView({ app, go, close }: { app: OsApp; go: (v: OsView) => void; close: (thenGoTo?: string) => void }) {
  switch (app) {
    case 'overview':
      return <ReportApp />;
    case 'services':
      return (
        <>
          <AppTitle eyebrow="02 · Services" title="What I do in the pipeline" intro="Six parts of Upwork business development, run every working day." />
          <ul className="mt-8 grid gap-px bg-st-line md:grid-cols-2 xl:grid-cols-3">
            {services.map((s, i) => (
              <li key={s.title} className="bg-st-paper p-5">
                <p className="font-mono text-[11px] text-st-mute">{String(i + 1).padStart(2, '0')}</p>
                <h4 className="mt-2 font-display text-xl">{s.title}</h4>
                <p className="mt-2 text-sm leading-relaxed text-st-ink/80">{s.text}</p>
                <ul className="mt-3 space-y-1 text-xs text-st-mute">
                  {s.points.map((p) => (
                    <li key={p}>— {p}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      );
    case 'cases':
      return <CasesApp />;
    case 'process':
      return (
        <>
          <AppTitle eyebrow="04 · Process" title="From job post to client conversation" intro="Five steps, in order. The fit check app runs step 02 on a job post you have in mind." />
          <ol className="mt-8 border-t border-st-line">
            {processSteps.map((s) => (
              <li key={s.n} className="grid grid-cols-[3rem_1fr] gap-4 border-b border-st-line py-5 md:grid-cols-[4rem_12rem_1fr]">
                <span className="font-mono text-sm text-st-oxide">{s.n}</span>
                <h4 className="font-display text-xl">{s.title}</h4>
                <p className="col-start-2 text-sm leading-relaxed text-st-ink/80 md:col-start-3">{s.text}</p>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => go('fit')} className="mt-6 bg-st-ink px-4 py-2.5 text-sm text-st-paper transition hover:bg-st-ink2">
            Try the fit check →
          </button>
        </>
      );
    case 'fit':
      return <FitApp />;
    case 'cv':
      return <CvApp />;
    case 'contact':
      return <ContactApp close={close} />;
    case 'notes':
      return <NotesApp />;
  }
}

function ReportApp() {
  const [day, setDay] = useState<number | null>(null);
  const d = day === null ? null : dailyLog[day];
  return (
    <>
      <AppTitle eyebrow={`01 · Report · ${REPORT_PERIOD}`} title="Verified results" intro="From a performance report compiled from daily end-of-day reports. These are results for this period only, not lifetime totals." />
      <ul className="mt-8 grid grid-cols-2 gap-px bg-st-line md:grid-cols-4">
        {reportKpis.map((k) => (
          <li key={k.key} className="bg-st-paper p-4 md:p-5">
            <p className="text-xs text-st-mute">{k.label}</p>
            <p className="mt-2 font-display text-3xl font-light">{k.value}</p>
            <p className="mt-2 text-[11px] leading-snug text-st-mute">{k.note}</p>
          </li>
        ))}
      </ul>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="rep-daily" className="min-w-0">
          <h4 id="rep-daily" className="font-mono text-[11px] uppercase tracking-wider text-st-mute">
            Bids and follow-ups per working day
          </h4>
          <div className="mt-3">
            <BarChart data={dailyLog} xKey="date" series={SERIES} height={220} />
          </div>
          <p className="mt-4 text-xs text-st-mute">Select a day for its numbers:</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {dailyLog.map((r, i) => (
              <button
                key={r.date}
                type="button"
                aria-pressed={day === i}
                aria-label={`${r.date}: ${r.bids} bids, ${r.followUps} follow-ups`}
                onClick={() => setDay(day === i ? null : i)}
                className={`border px-2.5 py-1 font-mono text-[11px] transition ${day === i ? 'border-st-ink bg-st-ink text-st-paper' : 'border-st-line hover:border-st-ink'}`}
              >
                {r.date}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mt-3 min-h-[1.5rem] text-sm">
            {d && (
              <>
                <span className="font-medium">{d.date}:</span> {d.bids} bids · {d.followUps} follow-ups
              </>
            )}
          </p>
        </section>
        <section aria-labelledby="rep-focus">
          <h4 id="rep-focus" className="font-mono text-[11px] uppercase tracking-wider text-st-mute">
            Focus areas · self-rated in the report
          </h4>
          <ul className="mt-3 divide-y divide-st-line border-y border-st-line">
            {focusAreas.map((f) => (
              <li key={f.area} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium">{f.area}</p>
                  <p className="font-mono text-sm">{f.rating}/10</p>
                </div>
                <div aria-hidden className="mt-2 h-1 bg-st-line">
                  <div className="h-1 bg-st-oxide" style={{ width: `${f.rating * 10}%` }} />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-st-mute">{f.evidence}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function CasesApp() {
  const [i, setI] = useState(0);
  const c = cases[i];
  const ph = c.basis === 'placeholder';
  return (
    <>
      <AppTitle eyebrow="03 · Case files" title="Challenge, action, outcome" intro="Each file says where its facts come from. Client names stay private; missing results stay placeholders." />
      <div role="tablist" aria-label="Case files" className="mt-8 flex flex-wrap gap-1.5">
        {cases.map((x, j) => (
          <button
            key={x.id}
            role="tab"
            id={`os-case-tab-${x.id}`}
            aria-selected={i === j}
            aria-controls="os-case-panel"
            onClick={() => setI(j)}
            className={`border px-3 py-1.5 text-xs transition ${i === j ? 'border-st-ink bg-st-ink text-st-paper' : 'border-st-line hover:border-st-ink'}`}
          >
            {String(j + 1).padStart(2, '0')} · {x.title.replace('[Placeholder] ', '')}
          </button>
        ))}
      </div>
      <article id="os-case-panel" role="tabpanel" aria-labelledby={`os-case-tab-${c.id}`} className={`mt-5 border p-5 md:p-8 ${ph ? 'border-dashed border-st-ink/25' : 'border-st-line bg-st-bg/50'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-st-mute">{c.context}</p>
            <h4 className={`mt-2 font-display text-2xl ${ph ? 'text-st-mute' : ''}`}>{c.title}</h4>
          </div>
          <span className="border border-st-ink/20 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider">{BASIS[c.basis]}</span>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {(
            [
              ['Challenge', [c.challenge]],
              ['Action', c.action],
              ['Outcome', c.outcome],
            ] as const
          ).map(([k, items]) => (
            <div key={k}>
              <p className="font-mono text-[11px] uppercase tracking-wider text-st-oxide">{k}</p>
              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-st-ink/85">
                {items.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </article>
    </>
  );
}

const FIT_QUESTIONS = [
  { id: 'scope', q: 'Is the scope written clearly enough to plan from?' },
  { id: 'budget', q: 'Does the budget match the size of the work?' },
  { id: 'history', q: 'Does the client have a hiring history or a verified payment method?' },
  { id: 'profile', q: 'Is there a profile that matches the skills asked for?' },
  { id: 'timeline', q: 'Is the timeline realistic?' },
  { id: 'competition', q: 'Is there still room: few proposals, no hire yet?' },
] as const;

/** A small working version of step 02. Illustrative: it holds no client data and sends nothing. */
function FitApp() {
  const [title, setTitle] = useState('');
  const [ans, setAns] = useState<Record<string, boolean | undefined>>({});
  const answered = FIT_QUESTIONS.filter((f) => ans[f.id] !== undefined).length;
  const yes = FIT_QUESTIONS.filter((f) => ans[f.id]).length;
  const verdict =
    answered < FIT_QUESTIONS.length
      ? null
      : ans.profile === false
        ? { k: 'Pass', t: 'No profile fits the skills asked for. A proposal would not be credible.' }
        : yes >= 5
          ? { k: 'Propose', t: 'Strong fit. Write a tailored proposal around the client’s problem today.' }
          : yes >= 3
            ? { k: 'Research', t: 'Possible fit. Ask a question or check the client further before bidding.' }
            : { k: 'Pass', t: 'Too many gaps. Better to spend the time on a job that fits.' };
  return (
    <>
      <AppTitle eyebrow="05 · Fit check" title="Qualify a job post in six questions" intro="The same checks I run before every bid. Illustrative tool: nothing you enter is saved or sent." />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <label htmlFor="fit-title" className="text-xs text-st-mute">
            Job post title (optional)
          </label>
          <input
            id="fit-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Shopify store redesign"
            className="mt-1 w-full border border-st-line bg-white px-3 py-2.5 text-sm outline-none focus:border-st-ink"
          />
          <ol className="mt-5 divide-y divide-st-line border-y border-st-line">
            {FIT_QUESTIONS.map((f, i) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <p id={`fit-q-${f.id}`} className="text-sm">
                  <span className="mr-2 font-mono text-[11px] text-st-mute">{String(i + 1).padStart(2, '0')}</span>
                  {f.q}
                </p>
                <div role="group" aria-labelledby={`fit-q-${f.id}`} className="flex gap-1">
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      aria-pressed={ans[f.id] === v}
                      onClick={() => setAns((a) => ({ ...a, [f.id]: v }))}
                      className={`w-14 border py-1 text-xs transition ${ans[f.id] === v ? 'border-st-ink bg-st-ink text-st-paper' : 'border-st-line hover:border-st-ink'}`}
                    >
                      {v ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => setAns({})} disabled={!answered} className="mt-3 text-xs text-st-mute underline underline-offset-4 disabled:opacity-40">
            Reset answers
          </button>
        </div>
        <div aria-live="polite" className="h-fit border border-st-line bg-st-bg/60 p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-st-mute">Verdict{title ? ` · ${title}` : ''}</p>
          {verdict ? (
            <>
              <p className="mt-3 font-display text-4xl font-light">{verdict.k}</p>
              <p className="mt-2 text-sm leading-relaxed text-st-ink/80">{verdict.t}</p>
              <p className="mt-4 font-mono text-[11px] text-st-mute">{yes} of 6 checks passed</p>
            </>
          ) : (
            <p className="mt-3 text-sm text-st-mute">
              Answer all six questions. {answered}/6 answered.
            </p>
          )}
        </div>
      </div>
    </>
  );
}

function CvApp() {
  return (
    <>
      <AppTitle eyebrow="06 · CV" title={profile.name} intro={`Business Development Executive · ${careerLabel.replace('yrs', 'years').replace('mos', 'months')} of experience since January 2023.`} />
      <div className="mt-6 flex flex-wrap gap-3">
        <a href="/Muhammad-Fayyaz-CV.pdf" download className="bg-st-ink px-4 py-2.5 text-sm text-st-paper transition hover:bg-st-ink2">
          Download CV (PDF)
        </a>
        <a href="/cv" target="_blank" rel="noopener noreferrer" className="border border-st-ink/20 px-4 py-2.5 text-sm transition hover:bg-st-bg">
          Printable version<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
      <section aria-labelledby="cv-ach" className="mt-10">
        <h4 id="cv-ach" className="border-b border-st-ink pb-1.5 font-mono text-[11px] uppercase tracking-[0.16em]">
          Selected achievements
        </h4>
        <dl className="mt-4 grid gap-5 md:grid-cols-3">
          {achievements.map((a) => (
            <div key={a.title}>
              <dt className="font-medium">{a.title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-st-ink/80">{a.text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="cv-exp" className="mt-10">
        <h4 id="cv-exp" className="border-b border-st-ink pb-1.5 font-mono text-[11px] uppercase tracking-[0.16em]">
          Experience
        </h4>
        {roles.map((r) => (
          <div key={r.id} className="mt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium">
                {r.role} <span className="font-normal text-st-mute">· {r.org}</span>
              </p>
              <p className="font-mono text-xs text-st-mute">{r.label}</p>
            </div>
            <ul className="mt-2 space-y-1 text-sm text-st-ink/80">
              {r.responsibilities.map((x) => (
                <li key={x}>— {x}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <section aria-labelledby="cv-edu">
          <h4 id="cv-edu" className="border-b border-st-ink pb-1.5 font-mono text-[11px] uppercase tracking-[0.16em]">
            Education
          </h4>
          <p className="mt-4 font-medium">{education.degree}</p>
          <p className="text-sm text-st-mute">
            {education.schoolShort} · {education.period}
          </p>
        </section>
        <section aria-labelledby="cv-lang">
          <h4 id="cv-lang" className="border-b border-st-ink pb-1.5 font-mono text-[11px] uppercase tracking-[0.16em]">
            Languages
          </h4>
          <ul className="mt-4 space-y-1 text-sm">
            {languages.map((l) => (
              <li key={l.name} className="flex justify-between">
                <span>{l.name}</span>
                <span className="text-st-mute">{[l.read && 'read', l.write && 'write', l.speak && 'speak'].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section aria-labelledby="cv-skills" className="mt-10">
        <h4 id="cv-skills" className="border-b border-st-ink pb-1.5 font-mono text-[11px] uppercase tracking-[0.16em]">
          Skills & tools
        </h4>
        <dl className="mt-4 space-y-3 text-sm">
          {[...cvSkills, ...cvTools].map((g) => (
            <div key={g.title} className="grid gap-1 md:grid-cols-[14rem_1fr]">
              <dt className="font-medium">{g.title}</dt>
              <dd className="text-st-ink/80">{g.items.join(', ')}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

function ContactApp({ close }: { close: (thenGoTo?: string) => void }) {
  const links = [
    { k: 'Email', v: profile.email, href: `mailto:${profile.email}` },
    { k: 'Phone', v: profile.phone, href: `tel:${profile.phone.replace(/\s/g, '')}` },
    { k: 'LinkedIn', v: 'muhammad-ffayyaz', href: profile.linkedin, ext: true },
  ];
  return (
    <>
      <AppTitle eyebrow="07 · Contact" title="Let’s look at your pipeline" intro={`${profile.availability}. Based in Pakistan (PKT, UTC+5).`} />
      <ul className="mt-8 max-w-2xl border-t border-st-line">
        {links.map((l) => (
          <li key={l.k} className="border-b border-st-line">
            <a href={l.href} {...(l.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="group flex items-baseline justify-between gap-4 py-4">
              <span className="font-mono text-[11px] uppercase tracking-wider text-st-mute">{l.k}</span>
              <span className="font-display text-lg font-light transition group-hover:text-st-oxide md:text-xl">
                {l.v}
                {l.ext && <span className="sr-only"> (opens in a new tab)</span>}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => close('contact')} className="mt-6 bg-st-ink px-4 py-2.5 text-sm text-st-paper transition hover:bg-st-ink2">
        Write a message on the page ↓
      </button>
    </>
  );
}

function NotesApp() {
  const [text, setText] = usePersisted('studio-os-notes', '');
  return (
    <>
      <AppTitle eyebrow="08 · Notes" title="A scratch pad on the desk" intro="Saved only in this browser. Nothing is sent anywhere." />
      <textarea
        className="mt-6 min-h-[42vh] w-full max-w-3xl resize-y border border-st-line bg-white p-4 font-mono text-sm leading-relaxed outline-none focus:border-st-ink"
        value={text}
        maxLength={4000}
        onChange={(e) => setText(e.target.value)}
        placeholder="A proposal angle, a follow-up to send, a question for a client…"
        aria-label="Notes"
      />
      <div className="mt-2 flex max-w-3xl items-center justify-between text-xs text-st-mute">
        <span>{text.length} / 4000</span>
        <button type="button" className="border border-st-ink/15 px-3 py-1 disabled:opacity-40" disabled={!text} onClick={() => setText('')}>
          Clear
        </button>
      </div>
    </>
  );
}

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  return (
    <time className="hidden flex-none font-mono text-[11px] text-st-paper/55 sm:block" dateTime={now.toISOString()}>
      {now.toLocaleString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
    </time>
  );
}
