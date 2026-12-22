'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SECTIONS, type SectionId } from '@/data/studio';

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

const NAV = SECTIONS.filter((s) => s.id !== 'contact');

export function StudioHeader() {
  const [open, setOpen] = useState(false);
  const current = useCurrentSection();
  const listRef = useRef<HTMLOListElement>(null);
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // One underline that slides to the current link.
  useLayoutEffect(() => {
    const place = () => {
      const list = listRef.current;
      const a = list?.querySelector<HTMLElement>(`a[href="#${current}"]`);
      if (!list || !a) return setBar(null);
      const l = list.getBoundingClientRect(), r = a.getBoundingClientRect();
      setBar({ x: r.left - l.left, w: r.width });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [current]);

  const cur = SECTIONS.find((s) => s.id === current);

  return (
    <header className="sticky top-0 z-50 border-b border-st-line bg-st-bg/90 text-st-ink backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-stretch border-x border-st-line">
        <a href="#top" aria-label="Muhammad Fayyaz, back to the top" className="flex flex-none items-center border-r border-st-line px-5 md:px-6">
          <span aria-hidden className="grid h-8 w-8 place-items-center bg-st-ink font-name text-[12px] font-extrabold tracking-tight text-st-paper">
            MF
          </span>
          <span className="ml-3 font-name text-[14px] font-extrabold tracking-tight xl:hidden 2xl:inline">Muhammad Fayyaz</span>
        </a>

        <nav aria-label="Primary" className="hidden min-w-0 flex-1 lg:flex">
          <ol ref={listRef} className="relative flex flex-1 items-stretch justify-center gap-5 px-6 xl:gap-8">
            {NAV.map((s) => {
              const on = current === s.id;
              return (
                <li key={s.id} className="flex">
                  <a
                    href={`#${s.id}`}
                    aria-current={on ? 'location' : undefined}
                    className={`flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.12em] transition-colors duration-300 ${on ? 'text-st-ink' : 'text-st-ink/55 hover:text-st-ink'}`}
                  >
                    <span className={on ? 'text-st-oxide' : 'text-st-ink/40'}>{s.n}</span>
                    {s.label}
                  </a>
                </li>
              );
            })}
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-[-1px] left-0 h-[2px] bg-st-oxide transition-[transform,width,opacity] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
              style={{ width: bar?.w ?? 0, transform: `translateX(${bar?.x ?? 0}px)`, opacity: bar ? 1 : 0 }}
            />
          </ol>
        </nav>

        <a
          href="#contact"
          aria-current={current === 'contact' ? 'location' : undefined}
          className="ml-auto hidden flex-none items-center gap-2 border-l border-st-line px-6 font-mono text-[11px] uppercase tracking-[0.14em] transition hover:bg-st-ink hover:text-st-paper lg:flex"
        >
          <span aria-hidden className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-st-oxide opacity-50 motion-reduce:hidden" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-st-oxide" />
          </span>
          {SECTIONS.find((s) => s.id === 'contact')!.n} Let’s talk
        </a>

        <div className="ml-auto flex items-center gap-4 px-5 lg:hidden">
          {cur && (
            <span className="font-mono text-[11px] uppercase tracking-wider text-st-mute">
              <span className="text-st-oxide">{cur.n}</span> {cur.label}
            </span>
          )}
          <button type="button" className="border-b border-st-ink pb-0.5 font-mono text-[11px] uppercase tracking-[0.14em]" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((v) => !v)}>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Primary" className="border-t border-st-line lg:hidden">
          <ol className="mx-auto max-w-[1440px] border-x border-st-line px-5 py-3">
            {SECTIONS.map((s) => (
              <li key={s.id} className="border-b border-st-line last:border-0">
                <a href={`#${s.id}`} aria-current={current === s.id ? 'location' : undefined} onClick={() => setOpen(false)} className="flex items-baseline gap-3 py-3 font-name text-2xl font-extrabold tracking-tight">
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
