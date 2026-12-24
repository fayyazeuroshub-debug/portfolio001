'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { DESK_KEYS, type DeskPanelId } from '@/data/studioDesk';
import { education, languages, cvSkills, cvTools } from '@/data/profile';
import { REPORT_PERIOD, reportKpis } from '@/data/report';
import { bidCategories, bidLog, inviteLog, PIPELINE_SOURCE } from '@/data/pipelineLog';
import { prefersReduced } from './motion';

/**
 * A card that opens over the desk drawing for the book stack, the pipeline papers and the
 * keyboard. Non-modal: Esc or Close returns focus to the object that opened it.
 */
export function DeskPanel({
  id,
  onClose,
  onRun,
  onOpenReport,
}: {
  id: DeskPanelId;
  onClose: () => void;
  onRun: (objectId: string) => void;
  onOpenReport: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const title = id === 'books' ? 'Skills books' : id === 'papers' ? 'Pipeline papers' : 'Desk keys';

  useEffect(() => {
    const el = ref.current;
    el?.querySelector<HTMLElement>('h2')?.focus();
    if (el && !prefersReduced() && typeof el.animate === 'function') {
      el.animate(
        [
          { opacity: 0, transform: 'translateY(10px) scale(0.985)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    }
  }, [id]);

  // Slide out before unmounting, so closing feels like putting the book or papers back.
  const closing = useRef(false);
  const close = useCallback(() => {
    const el = ref.current;
    if (closing.current) return;
    if (!el || prefersReduced() || typeof el.animate !== 'function') return onClose();
    closing.current = true;
    const a = el.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(10px) scale(0.985)' },
      ],
      { duration: 180, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' },
    );
    a.onfinish = () => onClose();
  }, [onClose]);
  useEffect(() => {
    closing.current = false;
  }, [id]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby="desk-panel-title"
      onKeyDown={onKey}
      className="absolute inset-2 z-20 flex flex-col border border-st-ink bg-st-paper text-st-ink shadow-[8px_8px_0_rgba(22,24,27,0.12)] md:inset-auto md:bottom-5 md:right-5 md:top-12 md:w-[min(460px,62%)]"
    >
      <div className="flex flex-none items-center justify-between gap-3 border-b border-st-line px-4 py-2.5">
        <h2 id="desk-panel-title" tabIndex={-1} className="font-mono text-[11px] uppercase tracking-[0.16em] outline-none">
          <span className="text-st-oxide">●</span> {title}
        </h2>
        <button type="button" onClick={close} className="border border-st-ink/20 px-2.5 py-1 text-xs transition hover:border-st-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide">
          Close <kbd className="ml-1 hidden font-mono text-[10px] text-st-mute sm:inline">Esc</kbd>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 scroll-thin">
        {id === 'books' && <Books />}
        {id === 'papers' && <Papers onOpenReport={onOpenReport} />}
        {id === 'keys' && <Keys onRun={onRun} />}
      </div>
    </div>
  );
}

const BOOKS = ['Skills & tools', 'Education', 'Languages'] as const;

function Books() {
  const [tab, setTab] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = (tab + (e.key === 'ArrowRight' ? 1 : BOOKS.length - 1)) % BOOKS.length;
    setTab(next);
    tabs.current[next]?.focus();
  };
  return (
    <>
      <p className="text-xs text-st-mute">Three books, from the CV. Use ← → to change book.</p>
      <div role="tablist" aria-label="Books" className="mt-3 flex gap-1 border-b border-st-line" onKeyDown={onKey}>
        {BOOKS.map((b, i) => (
          <button
            key={b}
            ref={(el) => void (tabs.current[i] = el)}
            type="button"
            role="tab"
            id={`book-tab-${i}`}
            aria-selected={tab === i}
            aria-controls={`book-panel-${i}`}
            tabIndex={tab === i ? 0 : -1}
            onClick={() => setTab(i)}
            className={`-mb-px border px-3 py-1.5 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide ${tab === i ? 'border-st-line border-b-st-paper bg-st-paper text-st-ink' : 'border-transparent text-st-mute hover:text-st-ink'}`}
          >
            {b}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`book-panel-${tab}`} aria-labelledby={`book-tab-${tab}`} className="pt-4">
        {tab === 0 && (
          <dl className="space-y-3">
            {[...cvSkills, ...cvTools].map((g) => (
              <div key={g.title}>
                <dt className="font-mono text-[10px] uppercase tracking-wider text-st-oxide">{g.title}</dt>
                <dd className="mt-1 text-[13px] leading-relaxed text-st-ink/85">{g.items.join(' · ')}</dd>
              </div>
            ))}
          </dl>
        )}
        {tab === 1 && (
          <div>
            <p className="font-display text-xl">{education.degree}</p>
            <p className="mt-1 text-sm text-st-mute">{education.schoolShort}</p>
            <p className="mt-1 font-mono text-xs text-st-mute">{education.period}</p>
            <p className="mt-4 border-t border-st-line pt-3 text-xs text-st-mute">Certifications: Add verified details</p>
          </div>
        )}
        {tab === 2 && (
          <ul className="divide-y divide-st-line">
            {languages.map((l) => (
              <li key={l.name} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span>{l.name}</span>
                <span className="font-mono text-[11px] text-st-mute">{[l.read && 'read', l.write && 'write', l.speak && 'speak'].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-xs text-st-ink/75">{label}</dt>
      <dd className="font-display text-lg font-light">{value}</dd>
    </div>
  );
}

function Papers({ onOpenReport }: { onOpenReport: () => void }) {
  const peak = Math.max(...bidLog.months.map((m) => m.n));
  const report = reportKpis.filter((k) => ['bids', 'followups', 'leads', 'eod'].includes(k.key));
  return (
    <div className="space-y-5">
      <section aria-labelledby="pp-bids">
        <h3 id="pp-bids" className="font-mono text-[10px] uppercase tracking-wider text-st-oxide">
          Bids logged · {bidLog.period}
        </h3>
        <dl className="mt-1 divide-y divide-st-line">
          <Stat label="Upwork bids he submitted" value={bidLog.logged} />
          <Stat label="of which training bids" value={bidLog.training} />
          {bidLog.status.map((s) => (
            <Stat key={s.label} label={s.label} value={s.value} />
          ))}
        </dl>
        <figure className="mt-3">
          <div className="flex h-16 items-end gap-1" aria-hidden>
            {bidLog.months.map((m) => (
              <div key={m.m} className="flex-1 bg-st-ink/80" style={{ height: `${(m.n / peak) * 100}%` }} />
            ))}
          </div>
          <div className="mt-1 flex gap-1 font-mono text-[9px] text-st-mute" aria-hidden>
            {bidLog.months.map((m) => (
              <span key={m.m} className="flex-1 text-center">
                {m.m}
              </span>
            ))}
          </div>
          <figcaption className="sr-only">Bids per month, January to September 2026: {bidLog.months.map((m) => `${m.m} ${m.n}`).join(', ')}.</figcaption>
        </figure>
      </section>

      <section aria-labelledby="pp-inv">
        <h3 id="pp-inv" className="font-mono text-[10px] uppercase tracking-wider text-st-oxide">
          Invites handled · {inviteLog.period}
        </h3>
        <dl className="mt-1 divide-y divide-st-line">
          <Stat label="Upwork invites he worked" value={inviteLog.handled} />
          {inviteLog.status.map((s) => (
            <Stat key={s.label} label={s.label} value={s.value} />
          ))}
          <Stat label="Rows naming him under “Client closed by”" value={inviteLog.closedByHim} />
        </dl>
      </section>

      <section aria-labelledby="pp-cat">
        <h3 id="pp-cat" className="font-mono text-[10px] uppercase tracking-wider text-st-oxide">
          Job categories bid in
        </h3>
        <p className="mt-1 text-[13px] leading-relaxed">{bidCategories.join(' · ')}</p>
      </section>

      <p className="border-t border-st-line pt-3 text-[11px] leading-relaxed text-st-mute">
        Source: {PIPELINE_SOURCE}. Counts of rows he submitted, with the status recorded in the log; not lifetime totals,
        not earnings. Client names, profiles and proposals stay private.
      </p>

      <section aria-labelledby="pp-rep" className="border border-st-line p-3">
        <h3 id="pp-rep" className="font-mono text-[10px] uppercase tracking-wider text-st-oxide">
          Performance report · {REPORT_PERIOD}
        </h3>
        <dl className="mt-1 divide-y divide-st-line">
          {report.map((k) => (
            <Stat key={k.key} label={k.label} value={k.value} />
          ))}
        </dl>
        <button type="button" onClick={onOpenReport} className="mt-2 text-xs text-st-oxide underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide">
          Open the full report on the monitor →
        </button>
      </section>
    </div>
  );
}

function Keys({ onRun }: { onRun: (objectId: string) => void }) {
  return (
    <>
      <p className="text-xs leading-relaxed text-st-mute">
        These keys work anywhere in this desk section (not while typing). Select a row to run it now.
      </p>
      <ul className="mt-3 divide-y divide-st-line border-y border-st-line">
        {DESK_KEYS.map((k) => (
          <li key={k.key}>
            <button
              type="button"
              onClick={() => onRun(k.object)}
              className="flex w-full items-center gap-3 py-2.5 text-left text-sm transition hover:bg-st-ink/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide"
            >
              <kbd className="grid h-7 min-w-[2.6rem] place-items-center border border-st-ink/30 bg-white px-1.5 font-mono text-[11px] shadow-[0_2px_0_rgba(22,24,27,0.25)]">{k.key}</kbd>
              {k.label}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
