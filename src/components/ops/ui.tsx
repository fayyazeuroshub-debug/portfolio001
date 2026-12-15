'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export function ModuleHeader({ n, title, desc, tag, actions }: { n: string; title: string; desc: string; tag: 'verified' | 'simulated' | 'mixed' | 'cv'; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
      <div className="max-w-2xl">
        <p className="eyebrow text-gold-deep">Module {n}</p>
        <h3 className="mt-1 font-display text-3xl text-ink">{title}</h3>
        <p className="mt-1.5 text-sm text-muted">{desc}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <DataTag tag={tag} />
        {actions}
      </div>
    </div>
  );
}

export function DataTag({ tag }: { tag: 'verified' | 'simulated' | 'mixed' | 'cv' }) {
  if (tag === 'verified') return <span className="ver-badge" title="Figures from the 15–27 Aug 2026 performance report">● Verified snapshot</span>;
  if (tag === 'cv') return <span className="ver-badge" title="Source: CV">● From CV</span>;
  if (tag === 'mixed')
    return (
      <span className="flex gap-1.5">
        <span className="ver-badge">● Verified</span>
        <span className="sim-badge">◌ Simulated</span>
      </span>
    );
  return <span className="sim-badge" title="Fictional demonstration data stored only in your browser">◌ Simulated demo</span>;
}

export function Kpi({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${accent ? 'border-olive/30 bg-olive/[0.07]' : 'border-[var(--line)] bg-white/60'}`}>
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1.5 font-display text-3xl tabular-nums text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-[11px] leading-snug text-muted">{sub}</p>}
    </div>
  );
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'info' | 'gold' }) {
  const map = {
    neutral: 'bg-black/[0.05] text-ink/70',
    good: 'bg-olive/15 text-olive-deep',
    warn: 'bg-gold/20 text-gold-deep',
    bad: 'bg-[#a4482a]/12 text-[#8a3a20]',
    info: 'bg-[#2f6db0]/12 text-[#245a92]',
    gold: 'bg-gold/25 text-walnut',
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${map[tone]}`}>{children}</span>;
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-2">{children}</div>;
}

export function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative min-w-[200px] flex-1">
      <span className="sr-only">{placeholder}</span>
      <input className="field pl-8" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted">⌕</span>
    </label>
  );
}

export function Select<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: readonly T[]; label: string }) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted">
      <span className="sr-only md:not-sr-only">{label}</span>
      <select className="field w-auto py-1.5" value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Drawer({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} className="relative flex h-full w-full max-w-md flex-col overflow-y-auto bg-paper p-6 shadow-2xl scroll-thin">
        <div className="mb-5 flex items-center justify-between">
          <h4 className="font-display text-2xl text-ink">{title}</h4>
          <button type="button" className="btn-sm border border-black/10" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-black/15 p-8 text-center text-sm text-muted">{children}</div>;
}

export function useHighlight(id: string | null | undefined) {
  useEffect(() => {
    if (!id) return;
    const el = document.querySelector(`[data-rec="${id}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('ring-2', 'ring-gold');
    const t = setTimeout(() => el.classList.remove('ring-2', 'ring-gold'), 2200);
    return () => clearTimeout(t);
  }, [id]);
}
