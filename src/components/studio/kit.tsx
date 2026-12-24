'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject, Fragment } from 'react';
import { DotText } from './DotText';
import { prefersReduced } from './motion';

/**
 * Shared pieces for every section after the desk: one grid, one set of easings, one way to reveal.
 * Content is always present in the HTML; animation only hides what is still below the screen once
 * scripts run, and nothing is hidden with reduced motion.
 */

export const EASE = 'cubic-bezier(.2,.8,.2,1)';
/** Header height in px (55px bar + 1px rule), mirrored by --nav-h in globals.css. */
export const NAV_H = 56;
/** The framed column every section shares: its side rules sit one gutter (--gutter) in from the viewport edges. */
export const FRAME = 'relative mx-[var(--gutter)] border-x border-st-line';
/** Inner padding inside the frame, the same in every section (16 / 24 / 32px). */
export const PAD = 'px-4 sm:px-6 lg:px-8';
/** Undoes PAD, so a card grid or a row runs from frame line to frame line. Its column rules then fall on the
 *  page's twelve columns, and cells that use PAD line their text up with the headings. */
export const BLEED = '-mx-4 sm:-mx-6 lg:-mx-8';

/** 'idle' = leave as rendered, 'wait' = below the screen and hidden, 'in' = revealed. */
export function useEnter<T extends Element>(threshold = 0.2, margin = '0px 0px -8% 0px', replay = false) {
  const ref = useRef<T>(null);
  const [state, setState] = useState<'idle' | 'wait' | 'in'>('idle');
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced() || typeof IntersectionObserver === 'undefined') return;
    if (!replay && el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    if (el.getBoundingClientRect().top >= window.innerHeight * 0.92) setState('wait');
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setState('in');
          if (!replay) io.disconnect();
        } else if (replay && e.boundingClientRect.top > 0) {
          // Scrolled back up past it: hide again so it plays once more on the way down.
          setState('wait');
        }
      },
      { threshold, rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, margin, replay]);
  return [ref, state] as const;
}

/** Progress (0–1) of a tall element's run past the sticky header: 0 when its top reaches the header,
 *  1 when its bottom reaches the bottom of the screen. Updated once per frame while scrolling. */
export function useRunProgress(ref: RefObject<HTMLElement | null>, enabled = true) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const run = r.height - (window.innerHeight - NAV_H);
      setP(run > 0 ? Math.min(1, Math.max(0, (NAV_H - r.top) / run)) : r.top < NAV_H ? 1 : 0);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [ref, enabled]);
  return p;
}

/** Progress (0–1) of an element passing through the screen: 0 as its top enters, 1 as its bottom leaves. */
export function usePassProgress(ref: RefObject<HTMLElement | null>) {
  const [p, setP] = useState(0.5);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      setP(Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height))));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [ref]);
  return p;
}

/** True on screens large enough to pin a scroll sequence (same rule as the desk). */
export function usePinnable() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px) and (min-height: 560px)');
    const sync = () => setOn(mq.matches && !prefersReduced());
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return on;
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const smooth = (v: number, a: number, b: number) => {
  const t = ramp(v, a, b);
  return t * t * (3 - 2 * t);
};

/** Words rise out of their own masks, one after another. */
export function MaskWords({ text, className = '', delay = 0, step = 45, replay = false, ease = EASE, dur = 0.9 }: { text: string; className?: string; delay?: number; step?: number; replay?: boolean; ease?: string; dur?: number }) {
  const [ref, state] = useEnter<HTMLSpanElement>(0.4, undefined, replay);
  const words = text.split(' ');
  return (
    <span ref={ref} className={className}>
      {words.map((w, i) => (
        <Fragment key={i}>
        <span className="inline-block overflow-hidden pb-[0.12em] -mb-[0.12em] align-top">
          <span
            className="inline-block"
            style={
              state === 'idle'
                ? undefined
                : {
                    transform: state === 'wait' ? 'translateY(108%)' : 'none',
                    transition: `transform ${dur}s ${ease} ${state === 'wait' ? 0 : delay + i * step}ms`,
                  }
            }
          >
            {w}
          </span>
        </span>
        {i < words.length - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </span>
  );
}

/** A block that fades and rises a little when it enters. */
export function Reveal({ children, className = '', delay = 0, y = 18, as: Tag = 'div', style, replay = false }: { children: ReactNode; className?: string; delay?: number; y?: number; as?: 'div' | 'li' | 'p' | 'span' | 'article' | 'dd'; style?: CSSProperties; replay?: boolean }) {
  const [ref, state] = useEnter<HTMLElement>(0.15, undefined, replay);
  const s: CSSProperties | undefined =
    state === 'idle'
      ? style
      : {
          ...style,
          opacity: state === 'wait' ? 0 : 1,
          transform: state === 'wait' ? `translateY(${y}px)` : 'none',
          transition: `opacity 0.7s ease ${state === 'wait' ? 0 : delay}ms, transform 0.9s ${EASE} ${state === 'wait' ? 0 : delay}ms`,
        };
  const T = Tag as 'div';
  return (
    <T ref={ref as RefObject<HTMLDivElement>} className={className} style={s}>
      {children}
    </T>
  );
}

/** The availability indicator: a steady green dot with a soft halo (static with reduced motion). */
export function StatusDot({ light = false, className = '' }: { light?: boolean; className?: string }) {
  return <span aria-hidden className={`status-dot ${light ? 'status-dot--light' : ''} ${className}`} />;
}

/** A small crosshair centred on a frame intersection; place it with `className` (e.g. "left-[41.666%] top-0"). */
export function Cross({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute z-[1] h-3 w-3 -translate-x-1/2 -translate-y-1/2 text-st-ink/45 before:absolute before:left-1/2 before:top-0 before:h-3 before:w-px before:-translate-x-1/2 before:bg-current after:absolute after:left-0 after:top-1/2 after:h-px after:w-3 after:-translate-y-1/2 after:bg-current ${className}`}
    />
  );
}

/** Fine drafting squares. The frame is 48 squares wide on large screens (four to a column), so they always meet
 *  the column rules; `half` is for the hero's seven-column drawing area. */
export function FineGrid({ half = false }: { half?: boolean }) {
  return (
    <div aria-hidden className={`fine-grid pointer-events-none absolute inset-0 overflow-hidden ${half ? 'fine-grid--7' : ''}`}>
      <i />
    </div>
  );
}

/** A thin rule that draws from left to right on entering. */
export function Rule({ className = '', delay = 0 }: { className?: string; delay?: number }) {
  const [ref, state] = useEnter<HTMLDivElement>(0.5);
  return (
    <div
      ref={ref}
      aria-hidden
      className={`h-px origin-left bg-st-line ${className}`}
      style={state === 'idle' ? undefined : { transform: `scaleX(${state === 'wait' ? 0 : 1})`, transition: `transform 1.1s ${EASE} ${delay}ms` }}
    />
  );
}

/** Small crosshair marks on a frame's corners (drafting detail). */
export function Marks({ top = true, bottom = false }: { top?: boolean; bottom?: boolean }) {
  const plus =
    'pointer-events-none absolute h-3 w-3 text-st-ink/45 before:absolute before:left-1/2 before:top-0 before:h-3 before:w-px before:-translate-x-1/2 before:bg-current after:absolute after:left-0 after:top-1/2 after:h-px after:w-3 after:-translate-y-1/2 after:bg-current';
  return (
    <>
      {top && <span aria-hidden className={`${plus} -left-1.5 -top-1.5`} />}
      {top && <span aria-hidden className={`${plus} -right-1.5 -top-1.5`} />}
      {bottom && <span aria-hidden className={`${plus} -bottom-1.5 -left-1.5`} />}
      {bottom && <span aria-hidden className={`${plus} -bottom-1.5 -right-1.5`} />}
    </>
  );
}

/** Section label: [02] About */
export function Label({ n, children, className = '' }: { n: string; children: ReactNode; className?: string }) {
  return (
    <p className={`font-mono text-[11px] uppercase tracking-[0.16em] ${className}`}>
      <span className="text-st-oxide">[{n}]</span> {children}
    </p>
  );
}

/** Heading block shared by sections: label, a bold headline that rises word by word, optional intro on the right. */
export function Head({ id, n, label, title, intro, className = '' }: { id: string; n: string; label: string; title: string; intro?: ReactNode; className?: string }) {
  return (
    <div className={`${BLEED} grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-0 ${className}`}>
      <div className={`${PAD} lg:col-span-8`}>
        <Reveal>
          <Label n={n}>{label}</Label>
        </Reveal>
        <h2 id={`${id}-title`} tabIndex={-1} className="mt-5 font-name text-[clamp(2.3rem,5.2vw,4.4rem)] font-extrabold leading-[0.98] tracking-[-0.035em] outline-none">
          <MaskWords text={title} />
        </h2>
      </div>
      {intro && (
        <Reveal delay={150} className={`${PAD} text-[15px] leading-relaxed text-st-mute lg:col-span-4`}>
          {intro}
        </Reveal>
      )}
    </div>
  );
}

/** Counts a figure up from zero when it enters (keeps any prefix/suffix such as "+", "%", "/10"). */
export function Count({ value, className = '', dots }: { value: string; className?: string; /** draw it in dot figures at this size, e.g. "h-10" */ dots?: string }) {
  const [ref, state] = useEnter<HTMLSpanElement>(0.6);
  const m = value.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (state !== 'in' || !m) return;
    const target = parseFloat(m[2]);
    const dec = m[2].includes('.') ? 1 : 0;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 1100);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(`${m[1]}${(target * e).toFixed(dec)}${m[3]}`);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span ref={ref} className={className}>
      <span aria-hidden>{dots ? <DotText text={state === 'wait' && m ? `${m[1]}0${m[3]}` : shown} className={dots} /> : state === 'wait' && m ? `${m[1]}0${m[3]}` : shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
