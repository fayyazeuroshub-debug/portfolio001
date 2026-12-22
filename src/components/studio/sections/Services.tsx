'use client';

import { useRef, useState } from 'react';
import { services } from '@/data/studio';
import { FRAME, Head, Marks, PAD, Reveal, ramp, smooth, usePinnable, useRunProgress } from '../kit';
import { IsoIcon } from './IsoIcons';

const INTRO = 'Everything between an Upwork job post and a client conversation, done the same careful way every working day.';

/**
 * 03 Services. On large screens the section pins: a file folder rises in, its cover opens on an index of
 * the six disciplines, then the folder steps back and the service cards come in. Each card opens in place.
 * Elsewhere (and with reduced motion) it is the heading and the card grid.
 */
export function Services() {
  const ref = useRef<HTMLElement>(null);
  const pin = usePinnable();
  const p = useRunProgress(ref, pin);

  const rise = smooth(p, 0, 0.1);
  const open = smooth(p, 0.12, 0.36);
  const away = smooth(p, 0.44, 0.58);
  const cardsK = (i: number) => smooth(p, 0.5 + i * 0.03, 0.62 + i * 0.03);
  const hint = 1 - smooth(p, 0.05, 0.14);

  if (!pin) {
    return (
      <section id="services" aria-labelledby="services-title" className="relative">
        <div className={`${FRAME} border-t border-st-line`}>
          <Marks />
          <div className={`${PAD} py-20 md:py-28`}>
            <Head id="services" n="03" label="Services" title="Six disciplines, one pipeline." intro={INTRO} />
            <Grid className="mt-12" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="services" ref={ref} aria-labelledby="services-title" className="relative h-[calc(320svh-56px)]">
      <div className={`${FRAME} sticky top-[56px] h-[calc(100svh-56px)] overflow-hidden border-t border-st-line`}>
        <Marks />
        <div className={`flex h-full flex-col ${PAD} pb-8 pt-10 [@media(max-height:800px)]:pt-6`}>
          <Head id="services" n="03" label="Services" title="Six disciplines, one pipeline." intro={INTRO} />

          <div className="relative mt-8 min-h-0 flex-1 [perspective:1600px]">
            {/* The folder */}
            <div
              aria-hidden
              className="absolute inset-0 grid place-items-center"
              style={{
                opacity: rise * (1 - away),
                transform: `translateY(${((1 - rise) * 60).toFixed(1)}px) scale(${(1 - away * 0.12).toFixed(3)})`,
                visibility: away >= 1 ? 'hidden' : undefined,
              }}
            >
              <Folder open={open} p={p} />
            </div>
            <p aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-st-mute" style={{ opacity: hint * rise }}>
              Scroll to open the file ↓
            </p>

            {/* The cards */}
            <div className="absolute inset-0 flex items-center" style={{ visibility: away > 0.2 ? undefined : 'hidden' }}>
              <Grid className="w-full" k={cardsK} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The folder: a back with a tab, an index sheet on the left, a scope sheet on the right, and a cover hinged on the left. */
function Folder({ open, p }: { open: number; p: number }) {
  const lit = Math.floor(ramp(p, 0.3, 0.44) * services.length + 0.0001);
  return (
    <div className="relative h-[min(46vh,380px)] w-[min(78vw,720px)] [transform-style:preserve-3d]">
      {/* tab */}
      <div className="absolute -top-6 left-[52%] h-6 w-36 border border-b-0 border-st-line bg-st-stone px-3 pt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">File 03</div>
      {/* back */}
      <div className="absolute inset-0 grid grid-cols-2 border border-st-line bg-st-stone p-4 shadow-[0_30px_60px_-30px_rgba(27,29,26,0.35)]">
        <div className="border-r border-dashed border-st-ink/15 pr-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">Index</p>
          <ol className="mt-3 space-y-2">
            {services.map((s, i) => (
              <li key={s.title} className={`flex items-baseline gap-3 border-b border-st-ink/10 pb-1.5 text-[13px] transition-colors duration-300 ${i < lit ? 'text-st-ink' : 'text-st-ink/40'}`}>
                <span className={`font-mono text-[10px] ${i < lit ? 'text-st-oxide' : ''}`}>{String(i + 1).padStart(2, '0')}</span>
                {s.title}
              </li>
            ))}
          </ol>
        </div>
        <div className="pl-4">
          <div className="h-full rotate-[1.2deg] border border-st-line bg-st-paper p-4 shadow-sm">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">Scope</p>
            <p className="mt-3 font-name text-lg font-extrabold leading-tight tracking-tight">From job post to client conversation</p>
            <div className="mt-4 space-y-2">
              {[92, 70, 84, 58, 76].map((w, i) => (
                <div key={i} className="h-[3px] bg-st-ink/10" style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* cover */}
      <div
        className="absolute inset-0 origin-left border border-st-line bg-[#E9E4DA] [backface-visibility:hidden] [transform-style:preserve-3d]"
        style={{ transform: `rotateY(${(-170 * open).toFixed(2)}deg)`, boxShadow: `${(-30 * open).toFixed(0)}px 20px 40px -20px rgba(27,29,26,${(0.25 * open).toFixed(2)})` }}
      >
        <div className="absolute left-8 top-10 w-[58%] border border-st-line bg-st-paper px-5 py-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">File 03 · Business development</p>
          <p className="mt-2 font-name text-3xl font-extrabold tracking-tight">Services</p>
        </div>
        <p className="absolute bottom-8 right-8 -rotate-6 border-2 border-st-oxide px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-st-oxide">Six disciplines</p>
      </div>
    </div>
  );
}

/** The six service cards. `k(i)` (0–1) drives each card's entrance when the section is pinned. */
function Grid({ className = '', k }: { className?: string; k?: (i: number) => number }) {
  const [openI, setOpenI] = useState<number | null>(null);
  return (
    <ul className={`grid gap-px border border-st-line bg-st-line sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {services.map((s, i) => {
        const v = k ? k(i) : 1;
        const on = openI === i;
        const body = (
          <div className="relative h-full overflow-hidden bg-st-paper">
            <button
              type="button"
              aria-expanded={on}
              aria-controls={`svc-${i}`}
              onClick={() => setOpenI(on ? null : i)}
              data-cursor={on ? 'Close' : 'Open'}
              className="group flex h-full w-full flex-col p-5 text-left transition-colors duration-300 hover:bg-st-bg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide md:p-6 [@media(max-height:800px)]:p-4"
            >
              <span className="flex w-full items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">
                <span className="text-st-oxide">[{String(i + 1).padStart(2, '0')}]</span>
                <span className="transition-colors group-hover:text-st-ink">{on ? 'Close −' : 'Open +'}</span>
              </span>
              <span className="mt-4 flex items-start justify-between gap-4">
                <span>
                  <span className="block font-name text-xl font-extrabold leading-tight tracking-tight md:text-[1.4rem]">{s.title}</span>
                  <span className="mt-2 block text-sm leading-relaxed text-st-mute">{s.text}</span>
                </span>
                <IsoIcon i={i} className="h-16 w-20 flex-none transition-transform duration-500 group-hover:-translate-y-1 md:h-20 md:w-24 [@media(max-height:800px)]:h-12 [@media(max-height:800px)]:w-16" />
              </span>
            </button>
            {/* The opened sheet slides up over the card, so nothing around it moves. */}
            <div
              id={`svc-${i}`}
              role="region"
              aria-label={`${s.title}: what it covers`}
              hidden={!on}
              className="absolute inset-0 flex-col [&:not([hidden])]:flex bg-st-ink p-5 text-st-paper md:p-6 [@media(max-height:800px)]:p-4"
              style={{ animation: on ? 'svc-up .45s cubic-bezier(.2,.8,.2,1)' : undefined }}
            >
              <p className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-st-paper/60">
                <span className="text-st-oxide-light">[{String(i + 1).padStart(2, '0')}] {s.title}</span>
                <button type="button" onClick={() => setOpenI(null)} className="text-st-paper/80 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-paper">
                  Close −
                </button>
              </p>
              <ul className="mt-4 space-y-2.5">
                {s.points.map((pt) => (
                  <li key={pt} className="flex gap-3 text-[15px] leading-snug">
                    <span aria-hidden className="mt-2 h-1.5 w-1.5 flex-none bg-st-oxide-light" />
                    {pt}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
        return k ? (
          <li key={s.title} className="min-h-[180px] bg-st-paper [@media(max-height:800px)]:min-h-[150px]" style={{ opacity: v, transform: `translateY(${((1 - v) * 40).toFixed(1)}px)` }}>
            {body}
          </li>
        ) : (
          <Reveal as="li" key={s.title} delay={i * 70} className="min-h-[180px] bg-st-paper">
            {body}
          </Reveal>
        );
      })}
    </ul>
  );
}

/** A statement between Services and Process: one line from the hero, filling word by word with the scroll. */
export function Statement() {
  const ref = useRef<HTMLElement>(null);
  const pin = usePinnable();
  const p = useRunProgress(ref, pin);
  const text = 'From job post to client conversation: lead research, qualification, tailored proposals and steady follow-up, run as one pipeline.';
  const words = text.split(' ');
  const lit = pin ? Math.round(ramp(p, 0.08, 0.8) * words.length) : words.length;
  return (
    <section ref={ref} aria-label="Statement" className={pin ? 'relative h-[calc(200svh-56px)]' : 'relative'}>
      <div className={`${FRAME} ${pin ? 'sticky top-[56px] h-[calc(100svh-56px)]' : ''} overflow-hidden border-t border-st-line`}>
        {/* drafting grid */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="border-r border-st-line/60 last:border-r-0" />
          ))}
        </div>
        <div className={`relative flex h-full items-center ${PAD} py-24`}>
          <p className="max-w-[18ch] font-name text-[clamp(2.2rem,5.4vw,5.2rem)] font-extrabold leading-[1] tracking-[-0.04em] md:max-w-[22ch]">
            {words.map((w, i) => (
              <span key={i} className="transition-colors duration-300" style={{ color: i < lit ? undefined : 'rgb(27 29 26 / 0.16)' }}>
                {w}
                {i < words.length - 1 ? ' ' : ''}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
