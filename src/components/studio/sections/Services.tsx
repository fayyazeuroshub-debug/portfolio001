'use client';

import { useRef, useState } from 'react';
import { services } from '@/data/studio';
import { BLEED, Cross, FRAME, Label, Marks, PAD, Reveal, ramp, smooth, usePinnable, useRunProgress } from '../kit';
import { PixelHeading } from '../PixelHeading';
import { BidChecks, ProposalAnatomy } from './BidDesk';
import { IsoIcon } from './IsoIcons';
import { ServiceSheet } from './ServiceSheet';

const TITLE = 'From prospect research to client conversation.';
const INTRO = 'Six parts of one job, done the same careful way every working day: find the right client, understand them, write to them and stay in touch.';

/**
 * 03 Services. On large screens the section pins: the heading arrives in pixels, then breaks into streaks as a
 * file folder takes its place; the folder opens on an index and the six cards fill the frame. Everything follows
 * the scroll, both ways. Elsewhere (and with reduced motion) it is the heading and the card grid.
 */
export function Services() {
  const ref = useRef<HTMLElement>(null);
  const pin = usePinnable();
  const p = useRunProgress(ref, pin);
  const [sheet, setSheet] = useState<number | null>(null);
  const from = useRef<HTMLElement | null>(null);
  const openSheet = (i: number, el: HTMLElement) => {
    from.current = el;
    setSheet(i);
  };
  const dialog = sheet !== null && (
    <ServiceSheet
      i={sheet}
      onTurn={setSheet}
      onClose={() => {
        setSheet(null);
        requestAnimationFrame(() => from.current?.focus({ preventScroll: true }));
      }}
    />
  );
  const head = (leave: number) => (
    <div className={`${BLEED} grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-0`}>
      <div className={`${PAD} lg:col-span-8`}>
        <div style={leave > 0 ? { opacity: 1 - ramp(leave, 0, 0.4) } : undefined}>
          <Reveal>
            <Label n="03">Services</Label>
          </Reveal>
        </div>
        <PixelHeading id="services-title" text={TITLE} leave={leave} className="mt-5 font-name text-[clamp(2.3rem,5.2vw,4.8rem)] font-extrabold leading-[0.98] tracking-[-0.035em]" />
      </div>
      <div className={`${PAD} text-[15px] leading-relaxed text-st-mute lg:col-span-4`} style={leave > 0 ? { opacity: 1 - ramp(leave, 0, 0.35) } : undefined}>
        <Reveal delay={150}>{INTRO}</Reveal>
      </div>
    </div>
  );

  if (!pin) {
    return (
      <section id="services" aria-labelledby="services-title" className="relative">
        <div className={`${FRAME} border-t border-st-line`}>
          <Marks />
          <div className={`${PAD} py-20 md:py-28`}>
            {head(0)}
            <Cards className={`mt-12 ${BLEED}`} onOpen={openSheet} />
          </div>
        </div>
        {dialog}
      </section>
    );
  }

  const leave = ramp(p, 0.09, 0.33);
  const rise = smooth(p, 0.1, 0.32);
  const open = smooth(p, 0.33, 0.48);
  const away = smooth(p, 0.7, 0.84);
  const cardsK = (i: number) => smooth(p, 0.51 + i * 0.05, 0.68 + i * 0.05);

  return (
    <section id="services" ref={ref} aria-labelledby="services-title" className="relative h-[calc(450svh-56px)]">
      <div className={`${FRAME} sticky top-[56px] h-[calc(100svh-56px)] overflow-hidden border-t border-st-line`}>
        <Marks />
        <div className={`absolute inset-x-0 top-0 z-[1] ${PAD} pt-16 [@media(max-height:800px)]:pt-10`} style={{ visibility: leave >= 1 ? 'hidden' : undefined }}>
          {head(leave)}
        </div>

        {/* The folder waits low in the frame, then takes the heading's place. */}
        <div
          aria-hidden
          className="absolute inset-0 grid place-items-center [perspective:1600px]"
          style={{ opacity: 1 - away, transform: `translateY(${((1 - rise) * 46).toFixed(2)}%) scale(${(1 - away * 0.12).toFixed(3)})`, visibility: away >= 1 ? 'hidden' : undefined }}
        >
          <Folder open={open} p={p} />
        </div>
        <p aria-hidden className="pointer-events-none absolute inset-x-0 bottom-6 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-st-mute" style={{ opacity: smooth(p, 0.2, 0.28) * (1 - smooth(p, 0.36, 0.42)) }}>
          Scroll to open the file ↓
        </p>

        <div className="absolute inset-0" style={{ visibility: p > 0.5 ? undefined : 'hidden' }}>
          <Cards k={cardsK} onOpen={openSheet} />
        </div>
      </div>
      {dialog}
    </section>
  );
}

/**
 * The folder, bound like a book. Closed it is one half: the cover lies over the scope side, centred in the frame.
 * The cover swings over the spine with the index on its inside, so open it is twice as wide, still centred.
 */
function Folder({ open, p }: { open: number; p: number }) {
  const lit = Math.floor(ramp(p, 0.42, 0.51) * services.length + 0.0001);
  return (
    <div className="relative h-[min(46vh,380px)] w-[min(78vw,720px)] [transform-style:preserve-3d]" style={{ transform: `translateX(${(-25 * (1 - open)).toFixed(2)}%)` }}>
      {/* tab */}
      <div className="absolute -top-6 left-[72%] h-6 w-36 border border-b-0 border-st-line bg-st-stone px-3 pt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">File 03</div>
      {/* back, with the scope sheet */}
      <div className="absolute inset-y-0 left-1/2 right-0 border border-st-line bg-st-stone p-4 shadow-[0_30px_60px_-30px_rgba(27,29,26,0.35)]">
        <div className="h-full rotate-[1.2deg] border border-st-line bg-st-paper p-4 shadow-sm">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">Scope</p>
          <p className="mt-3 font-name text-lg font-extrabold leading-tight tracking-tight">One card for each part of the work</p>
          <div className="mt-4 space-y-2">
            {[92, 70, 84, 58, 76].map((w, i) => (
              <div key={i} className="h-[3px] bg-st-ink/10" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      </div>
      {/* cover, hinged on the spine */}
      <div className="absolute inset-y-0 left-1/2 right-0 origin-left [transform-style:preserve-3d]" style={{ transform: `translateZ(1px) rotateY(${(-180 * open).toFixed(2)}deg)` }}>
        {/* outside */}
        <div className="absolute inset-0 border border-st-line bg-st-sand [backface-visibility:hidden]">
          <span className="absolute inset-y-0 left-3 border-l border-st-ink/10" />
          <div className="absolute left-8 right-6 top-10 border border-st-line bg-st-paper px-5 py-4">
            <p className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.12em] text-st-mute">File 03 · Business development</p>
            <p className="mt-2 font-name text-3xl font-extrabold tracking-tight">Services</p>
          </div>
          <p className="absolute bottom-8 right-6 -rotate-6 border-2 border-st-oxide px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-st-oxide">Six disciplines</p>
        </div>
        {/* inside */}
        <div className="absolute inset-0 border border-st-line bg-st-stone p-4 shadow-[0_30px_60px_-30px_rgba(27,29,26,0.35)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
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
      </div>
    </div>
  );
}

/** The six service cards, on the frame's own thirds. `k(i)` (0–1) drives each card's entrance while the section is pinned. */
function Cards({ className = '', k, onOpen }: { className?: string; k?: (i: number) => number; onOpen: (i: number, el: HTMLElement) => void }) {
  const face = (i: number) => {
    const s = services[i];
    return (
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(e) => onOpen(i, e.currentTarget)}
        data-cursor="Open"
        className={`svc-card group relative flex h-full w-full flex-col justify-between gap-6 bg-st-paper px-4 py-5 text-left transition-colors duration-300 hover:bg-st-sand/60 focus-visible:z-[1] focus-visible:bg-st-sand/60 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-st-oxide sm:px-6 md:py-6 lg:px-8 ${k ? '' : 'min-h-[285px]'}`}
      >
        <span className="flex w-full items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-st-mute">
          <span className="text-st-oxide">[{String(i + 1).padStart(2, '0')}]</span>
          <span className="transition-colors group-hover:text-st-oxide group-focus-visible:text-st-oxide">Open +</span>
        </span>
        <IsoIcon i={i} className={`iso-ic absolute right-4 top-12 w-auto transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5 sm:right-6 lg:right-8 ${k ? 'h-[clamp(56px,15vh,132px)]' : 'h-24'}`} />
        <span className="block">
          <span className="block font-name text-2xl font-extrabold leading-tight tracking-[-0.03em] xl:text-[1.9rem]">{s.title}</span>
          <span className="mt-2 block max-w-[42ch] text-sm leading-relaxed text-st-mute">{s.text}</span>
        </span>
        {/* A rule that draws along the foot of the card on hover and focus. */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-st-oxide transition-transform duration-500 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100" />
      </button>
    );
  };
  return (
    <ul className={`grid cells ${k ? 'h-full grid-cols-3 grid-rows-2' : 'border-y border-st-line sm:grid-cols-2 lg:grid-cols-3'} ${className}`} >
      {services.map((s, i) => {
        if (!k)
          return (
            <Reveal as="li" key={s.title} delay={(i % 3) * 70} className="bg-st-paper">
              {face(i)}
            </Reveal>
          );
        const v = k(i);
        // From the sheet inside the folder to its own cell: small and tilted at first, settling flat.
        const dx = (1.36 - (i % 3)) * (1 - v) * 100, dy = (0.5 - Math.floor(i / 3)) * (1 - v) * 100;
        return (
          <li key={s.title} className="min-h-0 bg-st-paper" style={{ zIndex: v < 1 ? i + 1 : undefined, position: 'relative', visibility: v <= 0 ? 'hidden' : undefined, opacity: ramp(v, 0, 0.12), transform: v < 1 ? `translate(${dx.toFixed(2)}%, ${dy.toFixed(2)}%) scale(${(0.4 + 0.6 * v).toFixed(3)}) rotate(${((1 - v) * (i % 2 ? -7 : 5)).toFixed(2)}deg)` : undefined }}>
            {face(i)}
          </li>
        );
      })}
    </ul>
  );
}

/** 03.1 and 03.2: the detail behind the cards. */
export function ServiceDetail() {
  return (
    <section aria-label="Services in detail" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} py-20 md:py-28`}>
          <BidChecks />
          <ProposalAnatomy />
        </div>
      </div>
    </section>
  );
}

/** A statement between Services and Workflow: its words fill with the scroll over the frame's grid, then a double rule underlines it. */
export function Statement() {
  const ref = useRef<HTMLElement>(null);
  const pin = usePinnable();
  const p = useRunProgress(ref, pin);
  const words = 'Researched first. Tailored every time. Followed up on time.'.split(' ');
  const fill = pin ? ramp(p, 0.06, 0.72) * words.length : words.length;
  const line = pin ? smooth(p, 0.7, 0.92) : 1;
  return (
    <section ref={ref} aria-label="Statement" className={pin ? 'relative h-[calc(200svh-56px)]' : 'relative'}>
      <div className={`${FRAME} ${pin ? 'sticky top-[56px] h-[calc(100svh-56px)]' : ''} overflow-hidden border-t border-st-line`}>
        <Marks />
        {/* The twelve columns, two at a time, with a crosshair where the middle one meets the rule. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="origin-top border-r border-st-line/60 last:border-r-0" style={pin ? { transform: `scaleY(${smooth(p, i * 0.03, 0.2 + i * 0.03).toFixed(3)})` } : undefined} />
          ))}
        </div>
        {/* Ledger lines across, each with the part of the work it stands for. */}
        {['Research', 'Qualify', 'Propose', 'Follow up'].map((t, i) => (
          <div key={t} aria-hidden className="pointer-events-none absolute inset-x-0" style={{ top: `${[9, 21, 79, 91][i]}%` }}>
            <span className={`absolute bottom-1 left-2 font-mono text-[9px] uppercase tracking-[0.14em] text-st-mute`} style={{ opacity: pin ? smooth(p, 0.1 + i * 0.04, 0.24 + i * 0.04) : 1 }}>
              {String(i + 1).padStart(2, '0')} {t}
            </span>
            <span className={`block h-px bg-st-line ${i % 2 ? 'origin-right' : 'origin-left'}`} style={pin ? { transform: `scaleX(${smooth(p, 0.02 + i * 0.05, 0.3 + i * 0.05).toFixed(3)})` } : undefined} />
          </div>
        ))}
        <Cross className="left-1/2 top-0" />
        <div className={`relative flex h-full flex-col items-center justify-center ${PAD} py-24 text-center`}>
          <p className="max-w-[17ch] font-name text-[clamp(2.2rem,6vw,5.8rem)] font-extrabold leading-[1] tracking-[-0.04em]">
            {words.map((w, i) => (
              <span key={i} style={{ color: `rgb(var(--st-ink) / ${(0.16 + 0.84 * Math.min(1, Math.max(0, fill - i))).toFixed(3)})` }}>
                {w}
                {i < words.length - 1 ? ' ' : ''}
              </span>
            ))}
          </p>
          <span aria-hidden className="mt-10 block w-[min(60%,340px)] space-y-1">
            <span className="block h-[2px] origin-left bg-st-oxide" style={{ transform: `scaleX(${line})` }} />
            <span className="block h-px origin-right bg-st-oxide/60" style={{ transform: `scaleX(${line})` }} />
          </span>
        </div>
      </div>
    </section>
  );
}
