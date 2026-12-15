'use client';

import { useEffect, useRef, type ElementType, type ReactNode } from 'react';

export function Reveal({ children, as: Tag = 'div', className = '', delay = 0 }: { children: ReactNode; as?: ElementType; className?: string; delay?: number }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add('in');
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

export function SectionHead({ index, eyebrow, title, intro, dark }: { index: string; eyebrow: string; title: ReactNode; intro?: ReactNode; dark?: boolean }) {
  return (
    <Reveal className="mb-12 grid gap-6 md:grid-cols-12">
      <div className="md:col-span-3">
        <p className={`eyebrow ${dark ? 'text-gold-light' : 'text-olive'}`}>
          [{index}] {eyebrow}
        </p>
      </div>
      <div className="md:col-span-9">
        <h2 className={`h-display text-4xl leading-[1.05] md:text-6xl ${dark ? 'text-[#efe9dd]' : 'text-ink'}`}>{title}</h2>
        {intro && <p className={`mt-5 max-w-2xl text-base leading-relaxed ${dark ? 'text-[#a49c8e]' : 'text-muted'}`}>{intro}</p>}
      </div>
    </Reveal>
  );
}
