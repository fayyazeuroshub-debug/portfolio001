'use client';

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { SECTIONS, type SectionId } from '@/data/studio';
import { Monogram } from './Monogram';
import { StatusDot } from './kit';
import { prefersReduced } from './motion';

/** Tracks which section is under the reading line, and keeps the address bar on that section's URL (#services, …)
 *  so the current place can be copied and shared. replaceState: no extra history entries while scrolling. */
function useCurrentSection() {
  const [current, setCurrent] = useState<SectionId | null>(null);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    let last: SectionId | null = null;
    let raf = 0;

    const measure = () => {
      raf = 0;
      // A section becomes current once its top passes 45% of the screen (just below the header on short screens).
      const line = Math.max(120, window.innerHeight * 0.45);
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let next: SectionId | null = null;
      if (atBottom) next = els[els.length - 1].id as SectionId;
      else for (const el of els) if (el.getBoundingClientRect().top <= line) next = el.id as SectionId;
      if (next === last) return;
      last = next;
      setCurrent(next);
      history.replaceState(null, '', next ? `#${next}` : window.location.pathname + window.location.search);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return current;
}

/** Day or night colours, remembered on this device. The change opens as a circle from the switch where the browser can. */
function NightSwitch({ className = '' }: { className?: string }) {
  const [night, setNight] = useState(false);
  useEffect(() => {
    const sync = () => setNight('night' in document.documentElement.dataset);
    sync();
    window.addEventListener('mf:night', sync);
    return () => window.removeEventListener('mf:night', sync);
  }, []);
  const flip = (e: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    const next = !('night' in root.dataset);
    const apply = () => {
      if (next) root.dataset.night = '';
      else delete root.dataset.night;
      try {
        localStorage.setItem('mf:night', next ? '1' : '0');
      } catch {}
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next ? '#141714' : '#f2efe8');
      window.dispatchEvent(new Event('mf:night'));
    };
    const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || prefersReduced()) return apply();
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    doc
      .startViewTransition(apply)
      .ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }))
      .catch(() => {});
  };
  return (
    <button
      type="button"
      aria-pressed={night}
      aria-label="Night colours"
      onClick={flip}
      className={`flex-none items-center gap-2 border-l border-st-line px-3.5 font-mono text-[11.5px] uppercase tracking-[0.08em] transition-colors duration-300 hover:bg-st-paper focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide ${className}`}
    >
      {/* A square sun whose shade slides across it. */}
      <span aria-hidden className="relative block h-3.5 w-3.5 overflow-hidden border border-current">
        <span className="absolute inset-0 bg-st-oxide transition-transform duration-500 ease-out" style={{ transform: `translateX(${night ? 0 : -50}%)` }} />
      </span>
      <span aria-hidden className="hidden min-w-[5ch] text-left 2xl:inline">{night ? 'Night' : 'Day'}</span>
    </button>
  );
}

const NAV = SECTIONS.filter((s) => s.id !== 'contact');
/** The reference header's underline motion: 500ms, expo out. */
const EXPO = 'cubic-bezier(.16,1,.3,1)';

export function StudioHeader() {
  const [open, setOpen] = useState(false);
  const current = useCurrentSection();
  const listRef = useRef<HTMLOListElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);

  // Mobile menu: focus the first link on open; Escape closes and returns focus; closes on resize to desktop.
  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>('a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      menuBtn.current?.focus();
    };
    const mq = window.matchMedia('(min-width: 1024px)');
    const onMq = () => mq.matches && setOpen(false);
    window.addEventListener('keydown', onKey);
    mq.addEventListener('change', onMq);
    return () => {
      window.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onMq);
    };
  }, [open]);

  // One 2px underline that slides to the current link, inset by the link's padding.
  useLayoutEffect(() => {
    const place = () => {
      const list = listRef.current;
      const a = list?.querySelector<HTMLElement>(`a[href="#${current}"]`);
      if (!list || !a) return setBar(null);
      const l = list.getBoundingClientRect(), r = a.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(a).paddingLeft) || 0;
      setBar({ x: r.left - l.left + pad, w: r.width - pad * 2 });
    };
    place();
    document.fonts?.ready.then(place);
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [current]);

  const cur = SECTIONS.find((s) => s.id === current);
  const contact = SECTIONS.find((s) => s.id === 'contact')!;

  return (
    <header className="sticky top-0 z-50 border-b border-st-line bg-st-bg/95 text-st-ink backdrop-blur-[2px]">
      <div className="relative mx-[var(--gutter)] flex h-[55px] items-stretch border-x border-st-line">
        <a href="#top" aria-label="Muhammad Fayyaz, back to the top" className="group flex flex-none items-center gap-3 border-r border-st-line px-3 transition-colors hover:bg-st-paper focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide sm:px-4">
          <Monogram className="h-[30px] w-[41.4px] flex-none text-st-ink" />
          <span className="hidden whitespace-nowrap sm:block lg:hidden xl:block">
            <span className="block font-name text-[15.5px] font-extrabold leading-none tracking-[-0.035em]">Muhammad Fayyaz</span>
            <span className="mt-[5px] block font-mono text-[9.5px] uppercase leading-none tracking-[0.115em] text-st-mute">Business development</span>
          </span>
        </a>

        <nav aria-label="Primary" className="hidden min-w-0 flex-1 lg:flex">
          <ol ref={listRef} className="relative flex flex-1 items-stretch justify-center">
            {NAV.map((s) => {
              const on = current === s.id;
              return (
                <li key={s.id} className="flex">
                  <a
                    href={`#${s.id}`}
                    aria-current={on ? 'location' : undefined}
                    className={`group/l relative flex items-center gap-1.5 whitespace-nowrap px-2 font-mono text-[11.5px] uppercase tracking-[0.08em] transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide xl:px-3 2xl:px-4 ${on ? 'text-st-ink' : 'text-st-mute hover:text-st-ink'}`}
                  >
                    <span className={`transition-colors duration-300 ${on ? 'text-st-oxide' : 'text-st-oxide/60'}`}>{s.n}</span>
                    {s.label}
                    {/* hover hint: a faint line that grows from the left */}
                    <span aria-hidden className="pointer-events-none absolute inset-x-2 -bottom-px h-px origin-left scale-x-0 bg-st-ink/30 transition-transform duration-500 group-hover/l:scale-x-100 xl:inset-x-3 2xl:inset-x-4" style={{ transitionTimingFunction: EXPO }} />
                  </a>
                </li>
              );
            })}
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-px left-0 h-[2px] bg-st-oxide motion-reduce:transition-none"
              style={{
                width: bar?.w ?? 0,
                transform: `translateX(${bar?.x ?? 0}px)`,
                opacity: bar ? 1 : 0,
                transition: `transform 500ms ${EXPO}, width 500ms ${EXPO}, opacity 300ms ease`,
              }}
            />
          </ol>
        </nav>

        <NightSwitch className="hidden lg:flex" />
        <a
          href="#contact"
          aria-current={current === 'contact' ? 'location' : undefined}
          className={`hidden flex-none items-center gap-2.5 border-l border-st-line px-5 font-mono text-[11.5px] uppercase tracking-[0.08em] transition-colors duration-300 hover:bg-st-ink hover:text-st-paper focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide lg:flex xl:px-6 ${current === 'contact' ? 'bg-st-ink text-st-paper' : ''}`}
        >
          <StatusDot light={current === 'contact'} />
          Let’s talk
          <span className="sr-only">(section {contact.n}, contact)</span>
        </a>

        <div className="ml-auto flex min-w-0 items-center lg:hidden">
          {cur && (
            <span className="truncate px-3 font-mono text-[11px] uppercase tracking-[0.08em] text-st-mute">
              <span className="text-st-oxide">{cur.n}</span> {cur.label}
            </span>
          )}
          <NightSwitch className="flex h-full" />
          <button
            ref={menuBtn}
            type="button"
            className="flex h-full items-center gap-2 border-l border-st-line px-4 font-mono text-[11px] uppercase tracking-[0.12em] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
          >
            <span aria-hidden className="relative h-2.5 w-3.5">
              <span className={`absolute left-0 h-px w-full bg-current transition-transform duration-300 ${open ? 'top-1/2 rotate-45' : 'top-0'}`} />
              <span className={`absolute left-0 h-px w-full bg-current transition-transform duration-300 ${open ? 'top-1/2 -rotate-45' : 'bottom-0'}`} />
            </span>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
      {open && (
        <nav ref={panelRef} id="mobile-nav" aria-label="Primary" className="border-t border-st-line lg:hidden">
          <ol className="mx-[var(--gutter)] border-x border-st-line px-4 py-2 sm:px-6">
            {SECTIONS.map((s, i) => (
              <li key={s.id} className="border-b border-st-line last:border-0" style={{ animation: `svc-up .5s ${EXPO} ${i * 35}ms both` }}>
                <a href={`#${s.id}`} aria-current={current === s.id ? 'location' : undefined} onClick={() => setOpen(false)} className="flex items-baseline gap-3 py-3 font-name text-2xl font-extrabold tracking-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide">
                  <span className={`font-mono text-xs font-normal ${current === s.id ? 'text-st-oxide' : 'text-st-mute'}`}>{s.n}</span>
                  {s.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </header>
  );
}
