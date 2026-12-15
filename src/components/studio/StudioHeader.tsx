'use client';

import { useEffect, useState } from 'react';
import { SECTIONS, type SectionId } from '@/data/studio';

/** Tracks which section is under the header, and keeps the address bar on that section's URL (#services, …)
 *  so the current place can be copied and shared. replaceState: no extra history entries while scrolling. */
function useCurrentSection() {
  const [current, setCurrent] = useState<SectionId | null>(null);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const LINE = 120; // reading line, just below the 64 px sticky header (scroll-padding is 84 px)
    let last: SectionId | null = null;
    let raf = 0;

    const measure = () => {
      raf = 0;
      // The last section whose top has passed the reading line; at the very bottom, the last section.
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let next: SectionId | null = null;
      if (atBottom) next = els[els.length - 1].id as SectionId;
      else for (const el of els) if (el.getBoundingClientRect().top <= LINE) next = el.id as SectionId;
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

export function StudioHeader() {
  const [open, setOpen] = useState(false);
  const current = useCurrentSection();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const currentLabel = SECTIONS.find((s) => s.id === current)?.label;

  return (
    <header className="sticky top-0 z-50 border-b border-st-line bg-st-bg/90 text-st-ink backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-6 px-5 md:px-10">
        <a href="#top" className="font-name text-[15px] font-extrabold tracking-tight">
          Muhammad Fayyaz
        </a>
        <nav aria-label="Primary" className="hidden md:block">
          <ol className="flex items-center gap-6 lg:gap-8">
            {SECTIONS.map((s, i) => {
              const on = current === s.id;
              return (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    aria-current={on ? 'location' : undefined}
                    className={`group relative flex items-baseline gap-1.5 text-sm transition ${
                      s.id === 'contact' ? 'border-b border-st-ink pb-0.5' : on ? 'text-st-ink' : 'text-st-ink/75 hover:text-st-ink'
                    }`}
                  >
                    <span className={`font-mono text-[10px] ${on ? 'text-st-oxide' : 'text-st-mute'}`}>0{i + 1}</span>
                    {s.label}
                    {s.id !== 'contact' && (
                      <span
                        aria-hidden
                        className={`absolute -bottom-[23px] left-0 right-0 h-[2px] origin-left bg-st-oxide transition-transform duration-300 motion-reduce:transition-none ${on ? 'scale-x-100' : 'scale-x-0'}`}
                      />
                    )}
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="flex items-center gap-4 md:hidden">
          {currentLabel && (
            <span className="font-mono text-[11px] uppercase tracking-wider text-st-mute">
              0{SECTIONS.findIndex((s) => s.id === current) + 1} {currentLabel}
            </span>
          )}
          <button type="button" className="border-b border-st-ink pb-0.5 text-sm" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((v) => !v)}>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Primary" className="border-t border-st-line md:hidden">
          <ol className="mx-auto max-w-[1440px] px-5 py-3">
            {SECTIONS.map((s, i) => (
              <li key={s.id} className="border-b border-st-line last:border-0">
                <a
                  href={`#${s.id}`}
                  aria-current={current === s.id ? 'location' : undefined}
                  onClick={() => setOpen(false)}
                  className="flex items-baseline gap-3 py-3 font-display text-2xl font-light"
                >
                  <span className={`font-mono text-xs ${current === s.id ? 'text-st-oxide' : 'text-st-mute'}`}>0{i + 1}</span>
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
