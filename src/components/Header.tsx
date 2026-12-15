'use client';

import { useEffect, useState } from 'react';
import { profile } from '@/data/profile';
import { NAV } from '@/data/nav';


function useKarachiTime() {
  const [t, setT] = useState('');
  useEffect(() => {
    const f = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: profile.timezone });
    const tick = () => setT(f.format(new Date()));
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);
  return t;
}

export function Header() {
  const [active, setActive] = useState('workspace');
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const time = useKarachiTime();

  useEffect(() => {
    const secs = NAV.map((n) => document.getElementById(n.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            setActive(e.target.id);
            setDark((e.target as HTMLElement).dataset.tone === 'dark');
          }
        });
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    secs.forEach((s) => io.observe(s));
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tone = dark ? 'text-[#efe9dd]' : 'text-ink';
  const bar = scrolled ? (dark ? 'bg-graphite/70 border-white/10' : 'bg-ivory/75 border-black/5') : 'bg-transparent border-transparent';

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-md transition-colors duration-500 ${bar} ${tone}`}>
      <div className="mx-auto flex h-16 max-w-site items-center justify-between gap-4 px-5 md:px-8">
        <a href="#workspace" className="flex items-baseline gap-2" aria-label="Muhammad Fayyaz — back to top">
          <span className="font-name text-lg font-extrabold tracking-[-0.03em]">M. Fayyaz</span>
          <span className="eyebrow hidden opacity-60 sm:inline">Ops Portfolio ’26</span>
        </a>
        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => (
              <li key={n.id}>
                <a
                  href={`#${n.id}`}
                  aria-current={active === n.id ? 'location' : undefined}
                  className={`group flex items-baseline gap-1.5 rounded-full px-3 py-1.5 text-[13px] transition ${active === n.id ? (dark ? 'bg-white/10' : 'bg-black/[0.06]') : 'opacity-70 hover:opacity-100'}`}
                >
                  <span className="font-mono text-[10px] text-gold-deep group-aria-[current]:text-gold">{n.n}</span>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-3">
          <span className="eyebrow hidden opacity-60 md:inline" title="Local time in Rawalpindi">
            RWP {time}
          </span>
          <a href="#contact" className={`btn hidden sm:inline-flex ${dark ? 'bg-gold text-ink hover:bg-gold-light' : 'bg-ink text-paper hover:bg-walnut'}`}>
            Let’s talk
          </a>
          <button type="button" className="btn-sm border border-current lg:hidden" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((v) => !v)}>
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className={`border-t lg:hidden ${dark ? 'border-white/10 bg-graphite' : 'border-black/5 bg-ivory'}`}>
          <ul className="mx-auto grid max-w-site gap-1 px-5 py-4">
            {NAV.map((n) => (
              <li key={n.id}>
                <a href={`#${n.id}`} onClick={() => setOpen(false)} className="flex items-baseline gap-3 py-2 font-display text-2xl">
                  <span className="font-mono text-xs text-gold-deep">{n.n}</span>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
