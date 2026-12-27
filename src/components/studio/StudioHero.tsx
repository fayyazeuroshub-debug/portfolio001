'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { careerLabel, profile } from '@/data/profile';
import { REPORT_PERIOD } from '@/data/report';
import { CAR_DRIVE_END, CAR_MAX, CAR_MIN, CAR_START, DESK_OBJECTS, deskObject, type DeskObject, type DeskPanelId } from '@/data/studioDesk';
import { CAR_3D_CREDIT, CAR_CREDIT } from '@/data/carModel';
import { DeskPanel } from './DeskPanel';
import { CarPanel, type CarApi } from './CarPanel';
import { ownerEnabled } from './phoneOwner';

const PhonePanel = dynamic(() => import('./PhonePanel').then((m) => m.PhonePanel), { ssr: false });
import { IsoDesk } from './IsoDesk';
import { useDamped, useOnce, useTween } from './motion';
import { Cross, FineGrid, StatusDot } from './kit';
import type { OsView } from './StudioOS';
import { scrollPageTo } from './scroll';

const loadOS = () => import('./StudioOS');
const StudioOS = dynamic(() => loadOS().then((m) => m.StudioOS), { ssr: false });

/** Names on the desk keyboard for the browser's key names. */
const KEY_NAMES: Record<string, string> = { ' ': 'Space', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', Escape: 'Esc', Shift: 'Shift', Control: 'Ctrl', Alt: 'Alt', CapsLock: 'Caps', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down' };
const LAMP_KEY = 'studio:lamp';
const PIN_QUERY = '(min-width: 1024px) and (min-height: 560px)';
const STAGES = [
  { n: '01', label: 'Line', at: 0 },
  { n: '02', label: 'Shade', at: 0.36 },
  { n: '03', label: 'Render', at: 0.5 },
] as const;
// Scroll thresholds for the stages (share of the pinned scroll). Crossing one plays a timed transition.
const stageOf = (p: number) => (p < 0.3 ? 0 : p < 0.45 ? 1 : 2);
/** One tap moves the car about a fifth of its lane. */
const CAR_STEP = 14;
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
type DrawerId = 'drawer-top' | 'drawer-bottom' | 'drawer-low';
const INSIDE: Record<DrawerId, string> = {
  'drawer-top': 'CV, proposal',
  'drawer-bottom': 'case files, cards',
  'drawer-low': 'books, notebook',
};

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function goToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  scrollPageTo(el);
  history.replaceState(null, '', `#${id}`);
  el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
}

export function StudioHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const drawingRef = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const [scrollP, setProgress] = useState(0);
  const [seen, setSeen] = useState(false);
  const [keyPulse, setKeyPulse] = useState(0);
  const [drawer, setDrawer] = useState<DrawerId | null>(null);
  const [lampOn, setLampOn] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [os, setOs] = useState<OsView | null>(null);
  const [panel, setPanel] = useState<DeskPanelId | null>(null);
  // The desk object whose panel or computer view is open (its cover, sheet or screen stays open meanwhile).
  const [openedBy, setOpenedBy] = useState<string | null>(null);
  // Physical keys, mirrored on the desk keyboard.
  const [keyEvent, setKeyEvent] = useState<{ key: string; down: boolean; n: number } | null>(null);
  // Scroll-linked values trail the scroll position slightly (a fraction of a second to settle), like a scrubbed timeline.
  const progress = useDamped(scrollP, 0.18);
  // The car's own position (from dragging, taps and keys) plus the distance scrolling has driven it, kept on the lane.
  // Scrolling down drives it forward over the first part of the scene; scrolling back up drives it back.
  const [carBase, setCarBase] = useState<number>(CAR_START);
  const drive = Math.min(1, Math.max(0, progress / CAR_DRIVE_END)) * (CAR_MAX - CAR_MIN);
  const driveRef = useRef(drive);
  driveRef.current = drive;
  const carTarget = Math.min(CAR_MAX, Math.max(CAR_MIN, carBase + drive));
  const setCarX = useCallback((x: number) => setCarBase(Math.min(CAR_MAX, Math.max(CAR_MIN, x)) - driveRef.current), []);
  const carX = useDamped(carTarget, 0.3);
  // The 3D car's controls (null without WebGL, where the drawn car keeps its lane and keys).
  const [carApi, setCarApi] = useState<CarApi | null>(null);
  const carPanelRef = useRef<HTMLDivElement>(null);
  // The car's controls stay out of sight (so the desk looks as it always did) until the car is selected.
  const [carOpen, setCarOpen] = useState(false);
  const focusCarPanel = () => {
    setCarOpen(true);
    setTimeout(() => carPanelRef.current?.querySelector<HTMLButtonElement>('#car-panel-body button')?.focus({ preventScroll: true }), 0);
  };
  const closeCarPanel = useCallback(() => {
    setCarOpen(false);
    setTimeout(() => document.querySelector<SVGElement>('[data-desk="car"]')?.focus({ preventScroll: true }), 0);
  }, []);
  // Owner only (this browser): the desk phone opens the Desk link panel instead of going straight to contact.
  const [owner, setOwner] = useState(false);
  useEffect(() => {
    const read = () => setOwner(ownerEnabled());
    read();
    // Typed into the address bar of an open page, the switch arrives as a hash change.
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const closePhone = useCallback(() => {
    setPhoneOpen(false);
    setTimeout(() => document.querySelector<SVGElement>('[data-desk="phone"]')?.focus({ preventScroll: true }), 0);
  }, []);
  const intro = useOnce(seen, 1500);
  const opener = useRef<Element | null>(null);
  const panelOpener = useRef<Element | null>(null);
  const fetching = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(fetching.current), []);
  // Fetch the computer's windows once the desk is up, so the first one opens at once.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const later = () => {
      t = setTimeout(() => void loadOS().catch(() => {}), 1200);
    };
    if (document.documentElement.dataset.desk) later();
    else window.addEventListener('mf:desk', later, { once: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener('mf:desk', later);
    };
  }, []);

  const openTop = useTween(drawer === 'drawer-top' ? 1 : 0, 520);
  const openBottom = useTween(drawer === 'drawer-bottom' ? 1 : 0, 520);
  const openLow = useTween(drawer === 'drawer-low' ? 1 : 0, 520);
  const lamp = useTween(lampOn ? 1 : 0, 650);

  // Start the staggered entrance when the drawing first comes into view.
  useEffect(() => {
    const el = drawingRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(LAMP_KEY) === 'on') setLampOn(true);
    } catch {}
  }, []);

  // Large screens: the hero pins and scroll draws the desk (Line → Shade → Render).
  useEffect(() => {
    const mq = window.matchMedia(PIN_QUERY);
    const sync = () => setPinned(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!pinned) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const run = r.height - (window.innerHeight - 56); // the sticky frame sits below the 56px header
      setProgress(run > 0 ? Math.min(1, Math.max(0, (56 - r.top) / run)) : 1);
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
  }, [pinned]);

  // Small screens (no pinning): the drawing progresses with its own passage through the viewport:
  // 0 as its top enters the bottom of the screen, 1 once it sits in the middle. Scrolling back reverses it.
  useEffect(() => {
    if (pinned) return;
    const el = drawingRef.current;
    if (!el) return;
    if (reduced()) {
      setProgress(1);
      return;
    }
    let raf = 0;
    const measure = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.98;
      const end = vh / 2 - r.height / 2;
      setProgress(start > end ? Math.min(1, Math.max(0, (start - r.top) / (start - end))) : 1);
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
  }, [pinned]);

  const stage = stageOf(progress);

  // Large screens, last part of the pin: the text column and bottom bar step aside and the drawing zooms
  // into the monitor until its screen fills the frame. Skipped with reduced motion.
  const [rm, setRm] = useState(false);
  useEffect(() => setRm(reduced()), []);
  const zoomOn = pinned && !rm;
  // One scroll value drives the whole pin: sketch → mosaic → colour (to 0.45), the view turns into 3D
  // (0.48–0.64), the text and bar step aside while the camera dives into the monitor (0.66–0.86), a short
  // hold, then the desk fades out (0.9–0.98) and the empty frame is what scrolls away into About.
  const zk = zoomOn ? smooth(0.66, 0.86, progress) : 0;
  // These follow the raw scroll when that is further along, so a fast scroll never carries the text or the desk
  // out of the pin: only the empty frame, whose lines run straight on into About.
  const lead = Math.max(progress, scrollP);
  const leftK = zoomOn ? smooth(0.66, 0.8, lead) : 0;
  const barK = zoomOn ? smooth(0.63, 0.7, lead) : 0;
  const fadeK = zoomOn ? smooth(0.9, 0.98, lead) : 0;
  const frameRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<{ cx: number; cy: number; tx: number; ty: number; s: number } | null>(null);
  useEffect(() => {
    if (!zoomOn) return;
    // Measure the monitor screen and the frame with the zoom removed, in the drawing column's own pixels.
    const measure = () => {
      const box = drawingRef.current, frame = frameRef.current;
      const scr = box?.querySelector('[data-screen]');
      if (!box || !frame || !scr) return;
      const prev = box.style.transform;
      box.style.transform = 'none';
      const b = box.getBoundingClientRect(), r = scr.getBoundingClientRect(), f = frame.getBoundingClientRect();
      box.style.transform = prev;
      if (!r.width || !r.height) return;
      setGeo({
        cx: r.left - b.left + r.width / 2,
        cy: r.top - b.top + r.height / 2,
        tx: f.left - b.left + f.width / 2,
        ty: f.top - b.top + f.height / 2,
        s: Math.min(5, (f.width * 0.92) / r.width, (f.height * 0.9) / r.height),
      });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
    // Re-measured when the zoom begins, after the entrance animation has settled.
  }, [zoomOn, zk > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoomStyle: React.CSSProperties | undefined =
    zk > 0 && geo
      ? (() => {
          const sc = 1 + (geo.s - 1) * zk;
          const x = geo.cx + (geo.tx - geo.cx) * zk - sc * geo.cx;
          const y = geo.cy + (geo.ty - geo.cy) * zk - sc * geo.cy;
          return {
            transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sc.toFixed(4)})`,
            transformOrigin: '0 0',
            zIndex: 5,
          };
        })()
      : undefined;
  // A panel would be magnified with the scene, so close it once the zoom starts.
  useEffect(() => {
    if (zk > 0.02) {
      setPanel(null);
      setPhoneOpen(false);
    }
  }, [zk > 0.02]); // eslint-disable-line react-hooks/exhaustive-deps

  const goToStage = (i: number) => {
    const target = STAGES[i].at;
    const el = sectionRef.current;
    if (pinned && el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 56;
      const run = el.offsetHeight - (window.innerHeight - 56);
      scrollPageTo(top + run * target + (i === 2 ? 4 : 0));
    } else setProgress(target);
  };

  const activate = (obj: DeskObject, el: Element | null) => {
    // Something kept in a closed drawer: open the drawer first, then the thing itself.
    if (obj.inside && drawer !== obj.inside) {
      setDrawer(obj.inside);
      clearTimeout(fetching.current);
      fetching.current = setTimeout(() => activateNow(obj, document.querySelector(`[data-desk="${obj.id}"]`) ?? el), reduced() ? 0 : 620);
      return;
    }
    activateNow(obj, el);
  };
  const activateNow = (obj: DeskObject, el: Element | null) => {
    if (obj.target === 'car' && carApi) {
      // The 3D car: its controls take it from here.
      focusCarPanel();
      return;
    }
    if (obj.target === 'car') {
      // A tap or Enter drives it forward one step; at the far end it backs up one step. Taps while it is
      // still moving are ignored.
      if (Math.abs(carX - carTarget) > 0.6) return;
      const next = carTarget >= CAR_MAX - 0.5 ? Math.max(CAR_MIN, carTarget - CAR_STEP) : Math.min(CAR_MAX, carTarget + CAR_STEP);
      setCarX(next);
      setAnnounce(`Toy car ${Math.round(((next - CAR_MIN) / (CAR_MAX - CAR_MIN)) * 100)}% along the desk.`);
      return;
    }
    if (obj.id === 'phone' && owner) {
      setPanel(null);
      setPhoneOpen(true);
      return;
    }
    if (obj.target === 'books' || obj.target === 'papers' || obj.target === 'keys') {
      if (panel !== obj.target) panelOpener.current = el;
      setOpenedBy(obj.id);
      setPanel(obj.target);
      return;
    }
    if (obj.target === 'lamp') {
      const next = !lampOn;
      setLampOn(next);
      setAnnounce(`Desk lamp ${next ? 'on' : 'off'}.`);
      try {
        localStorage.setItem(LAMP_KEY, next ? 'on' : 'off');
      } catch {}
      return;
    }
    if (obj.target === 'drawer-top' || obj.target === 'drawer-bottom' || obj.target === 'drawer-low') {
      const next = drawer === obj.target ? null : obj.target;
      setDrawer(next);
      setAnnounce(next ? `${obj.name} open: ${INSIDE[next]}.` : `${obj.name} closed.`);
      return;
    }
    opener.current = el;
    setPanel(null);
    setOpenedBy(obj.id);
    setOs(obj.target);
  };

  const closePanel = useCallback(() => {
    setPanel(null);
    setTimeout(() => (panelOpener.current as HTMLElement | SVGElement | null)?.focus?.({ preventScroll: true }), 0);
  }, []);

  /** Run a desk object by id, e.g. from the keys panel or a shortcut. */
  const runObject = (id: string, el: Element | null = null) => {
    const obj = deskObject(id);
    if (!obj) return;
    if (obj.target === 'car') {
      if (carApi) focusCarPanel();
      else document.querySelector<SVGElement>('[data-desk="car"]')?.focus();
      return;
    }
    activate(obj, el ?? document.querySelector(`[data-desk="${id}"]`));
  };

  // Desk keys: only while focus is inside this section, never in a text field, and not with the OS open.
  const keyLabel = (k: string) => (k.length === 1 && k !== ' ' ? k.toUpperCase() : KEY_NAMES[k] ?? (/^F\d+$/.test(k) ? k : null));
  const onSectionKeyUp = (e: React.KeyboardEvent<HTMLElement>) => {
    const k = keyLabel(e.key);
    if (k) setKeyEvent((v) => ({ key: k, down: false, n: (v?.n ?? 0) + 1 }));
  };
  const onSectionKey = (e: React.KeyboardEvent<HTMLElement>) => {
    if (os || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement;
    if (t.closest('input,textarea,select,[contenteditable="true"],[role="tablist"]')) return;
    const label = keyLabel(e.key);
    if (label && !e.repeat) setKeyEvent((v) => ({ key: label, down: true, n: (v?.n ?? 0) + 1 }));
    const map: Record<string, string> = { m: 'monitor', b: 'books', p: 'papers', c: 'phone', l: 'lamp', d: 'drawer-top' };
    const id = map[e.key.toLowerCase()];
    if (!id) return;
    e.preventDefault();
    setKeyPulse((n) => n + 1);
    runObject(id);
  };

  const closeOs = useCallback((thenGoTo?: string) => {
    setOs(null);
    setTimeout(() => {
      if (thenGoTo) goToSection(thenGoTo);
      else (opener.current as HTMLElement | SVGElement | null)?.focus?.({ preventScroll: true });
    }, 30);
  }, []);

  const plus = 'pointer-events-none absolute h-3 w-3 text-st-ink/50 before:absolute before:left-1/2 before:top-0 before:h-3 before:w-px before:-translate-x-1/2 before:bg-current after:absolute after:left-0 after:top-1/2 after:h-px after:w-3 after:-translate-y-1/2 after:bg-current';

  return (
    <>
      <section id="top" ref={sectionRef} aria-labelledby="hero-title" onKeyDown={onSectionKey} onKeyUp={onSectionKeyUp} className="hero-pin relative text-st-ink">
        <div ref={frameRef} className="hero-pin-frame">
          <div className="relative mx-[var(--gutter)] flex h-full flex-col border-x border-st-line">
            {/* Drafting marks */}
            <span aria-hidden className={`${plus} -left-1.5 -top-1.5`} />
            <span aria-hidden className={`${plus} -right-1.5 -top-1.5`} />
            <span aria-hidden className={`${plus} -bottom-1.5 -left-1.5`} />
            <span aria-hidden className={`${plus} -bottom-1.5 -right-1.5`} />

            <div className="relative grid min-h-0 flex-1 lg:grid-cols-12">
              {/* Left column: who, what, two actions */}
              <div
                className="flex flex-col justify-between gap-10 border-st-line px-4 pb-8 pt-10 sm:px-6 lg:col-span-5 lg:px-8 lg:border-r lg:py-10 lg:[@media(max-height:760px)]:gap-4 lg:[@media(max-height:760px)]:py-6 [&>*]:[opacity:var(--hk-o,1)] [&>*]:[transform:var(--hk-t,none)] [&>*]:[visibility:var(--hk-v,visible)]"
                style={leftK > 0 ? ({ '--hk-o': 1 - leftK, '--hk-t': `translateY(${(-28 * leftK).toFixed(1)}px)`, '--hk-v': leftK >= 1 ? 'hidden' : 'visible' } as React.CSSProperties) : undefined}
              >
                <div>
                  <p className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-[0.16em]">
                    <span>
                      <span className="text-st-oxide">[01]</span> Workspace
                    </span>
                    <span className="flex items-center gap-2 text-st-mute">
                      <StatusDot />
                      Open to new roles
                    </span>
                  </p>
                  <h1 id="hero-title" className="mt-7 font-name text-[clamp(3rem,6vw,6.2rem)] lg:text-[clamp(3rem,5.6vw,6.2rem)] lg:[@media(max-height:760px)]:mt-4 lg:[@media(max-height:760px)]:text-[clamp(2.75rem,5vw,4.75rem)] font-extrabold leading-[0.9] tracking-[-0.035em]">
                    <span className="block overflow-hidden pb-1">
                      <span className="hero-rise block">Muhammad</span>
                    </span>
                    <span className="block overflow-hidden pb-1">
                      <span className="hero-rise block [animation-delay:120ms]">Fayyaz</span>
                    </span>
                  </h1>
                  <p className="mt-5 font-mono text-xs uppercase tracking-[0.16em] text-st-oxide lg:[@media(max-height:760px)]:mt-3">Business Development Executive · Upwork Operations</p>
                  <p className="mt-6 max-w-md text-[16px] leading-relaxed text-st-mute lg:[@media(max-height:760px)]:mt-3">
                    From job post to <em className="font-display text-st-ink">client conversation</em>: lead research, qualification, tailored proposals and steady follow-up, run as one pipeline.
                  </p>
                  {/* One strip folded across the middle, like the logo; the side you point at opens wider. */}
                  <div className="fold-pair mt-8 lg:[@media(max-height:760px)]:mt-5">
                    <button type="button" onClick={(e) => activate(deskObject('monitor')!, e.currentTarget)} className="fold-a">
                      <span className="fold-text">
                        <span className="fold-lead">Open the </span>
                        <span className="fold-main">computer</span>
                      </span>
                      <svg aria-hidden viewBox="0 0 16 16" className="fold-arrow"><path d="M3 13 13 3M5 3h8v8" /></svg>
                    </button>
                    <a href="#contact" className="fold-b">
                      <span className="fold-text">
                        <span className="fold-lead">Start a </span>
                        <span className="fold-main">conversation</span>
                      </span>
                      <svg aria-hidden viewBox="0 0 16 16" className="fold-arrow"><path d="M1 8h14M9.500 2.500 15 8l-5.500 5.500" /></svg>
                    </a>
                  </div>
                </div>
                <dl className="grid grid-cols-3 gap-4 border-t border-st-line pt-5 font-mono lg:[@media(max-height:760px)]:pt-3 text-[10px] uppercase tracking-wider text-st-mute">
                  {[
                    ['Experience', careerLabel],
                    ['Now', 'EurosHub'],
                    ['Report', '59 bids · 160+ f/u'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd className="mt-1.5 normal-case tracking-normal text-st-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Right column: the drawing */}
              <div ref={drawingRef} style={fadeK > 0 ? { ...zoomStyle, opacity: 1 - fadeK, visibility: fadeK >= 1 ? 'hidden' : undefined } : zoomStyle} className={`relative min-h-0 lg:col-span-7 ${pinned ? '' : 'aspect-[10/9] border-t border-st-line lg:aspect-auto lg:border-t-0'}`}>
                <FineGrid half />
                <p className="absolute left-4 top-4 z-10 font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute md:left-6 md:top-5">
                  Fig. 01 · Desk, isometric · {STAGES[stage].label}
                </p>
                {/* Attribution for the toy car (CC BY 4.0): the 3D model when the scene runs, else the drawing's source. */}
                <p className="absolute bottom-3 right-4 z-10 max-w-[80%] text-right font-mono text-[9px] leading-snug tracking-[0.04em] text-st-mute md:bottom-auto md:right-6 md:top-5 md:max-w-[44%] bg-st-bg px-1 md:bg-transparent md:px-0">
                  {(() => {
                    const c = carApi ? CAR_3D_CREDIT : CAR_CREDIT;
                    return (
                      <>
                        Toy car{carApi ? ':' : ' after'}{' '}
                        <a href={c.source} target="_blank" rel="noopener noreferrer" className="underline decoration-st-line underline-offset-2 hover:text-st-ink">
                          “{c.title}”
                        </a>{' '}
                        by{' '}
                        <a href={c.authorUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-st-line underline-offset-2 hover:text-st-ink">
                          {c.author}
                        </a>
                        ,{' '}
                        <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer license" className="underline decoration-st-line underline-offset-2 hover:text-st-ink">
                          {c.license}
                        </a>
                        {carApi ? ', simplified' : ', simplified and recoloured'}
                      </>
                    );
                  })()}
                </p>
                <div className="absolute inset-0 px-2 pb-2 pt-10 md:px-6">
                  <IsoDesk
                    progress={progress}
                    stage={stage}
                    openTop={openTop}
                    openBottom={openBottom}
                    openLow={openLow}
                    lamp={lamp}
                    lampOn={lampOn}
                    drawer={drawer}
                    active={active}
                    onActive={setActive}
                    onActivate={activate}
                    onAnnounce={setAnnounce}
                    carX={carX}
                    carGoal={carTarget}
                    onCarMove={setCarX}
                    intro={intro}
                    keyPulse={keyPulse}
                    keyEvent={keyEvent}
                    openView={panel || os ? openedBy : null}
                    zoomScale={zk > 0 && geo ? 1 + (geo.s - 1) * zk : 1}
                    onCar={setCarApi}
                  />
                </div>
                {phoneOpen && (
                  <PhonePanel
                    onClose={closePhone}
                    onContact={() => {
                      setPhoneOpen(false);
                      opener.current = document.querySelector('[data-desk="phone"]');
                      setOpenedBy('phone');
                      setOs('contact');
                    }}
                  />
                )}
                {panel && <DeskPanel id={panel} onClose={closePanel} onRun={(id) => { setKeyPulse((n) => n + 1); runObject(id); }} onOpenReport={() => { panelOpener.current = null; setPanel(null); opener.current = document.querySelector('[data-desk="papers"]'); setOs('overview'); }} />}
              </div>

              {/* The toy car's controls, once the car is selected: below the drawing on small screens, along the drawing's foot on large ones.
                  They step aside with the text as the view dives into the monitor. */}
              {carApi && carOpen && (
                <CarPanel
                  ref={carPanelRef}
                  api={carApi}
                  onClose={closeCarPanel}
                  className="mx-4 mt-3 sm:mx-6 lg:absolute lg:bottom-3 lg:left-[calc(41.6667%+1.5rem)] lg:max-w-[calc(58.3333%-3rem)] lg:z-10 lg:m-0"
                  style={leftK > 0 ? { opacity: 1 - leftK, visibility: leftK >= 1 ? 'hidden' : undefined, pointerEvents: 'none' } : undefined}
                />
              )}

              {/* Small screens: the same objects as plain buttons (also the fallback if the drawing cannot be used). */}
              <div className="border-t border-st-line px-4 py-4 sm:px-6 lg:hidden">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute">On the desk</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {DESK_OBJECTS.filter((o) => !o.inside || o.inside === drawer).map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={(e) => activate(o, e.currentTarget)}
                        aria-pressed={o.target === 'lamp' ? lampOn : o.target.startsWith('drawer') ? drawer === o.target : undefined}
                        className="border border-st-ink/20 bg-st-paper px-2.5 py-1.5 text-xs transition hover:border-st-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide aria-pressed:bg-st-ink aria-pressed:text-st-paper"
                      >
                        <span className="mr-1 font-mono text-[10px] text-st-oxide">{o.key}</span>
                        {o.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Bottom bar: render stages, hint, scroll cue */}
            <div
              className="relative z-10 flex flex-none flex-wrap items-center justify-between gap-x-6 gap-y-2 border-y border-st-line px-4 py-3 sm:px-6 lg:px-8 [&>*]:[opacity:var(--hk-o,1)] [&>*]:[visibility:var(--hk-v,visible)] font-mono text-[10px] uppercase tracking-[0.14em]"
              style={barK > 0 ? ({ backgroundColor: `rgb(var(--st-paper) / ${(1 - barK).toFixed(3)})`, '--hk-o': 1 - barK, '--hk-v': barK >= 1 ? 'hidden' : 'visible' } as React.CSSProperties) : { backgroundColor: 'rgb(var(--st-paper))' }}
            >
              {/* Where the column divider meets the bar: the crosshair the About divider picks up from. */}
              <Cross className="left-[41.6667%] top-0 hidden !opacity-100 ![visibility:visible] lg:block" />
              <ol className="-ml-2 flex items-center gap-1" aria-label="Drawing stages">
                {STAGES.map((s, i) => (
                  <li key={s.n}>
                    <button
                      type="button"
                      onClick={() => goToStage(i)}
                      aria-current={stage === i ? 'step' : undefined}
                      className={`flex items-center gap-2 px-2 py-1 transition ${stage === i ? 'text-st-ink' : 'text-st-ink/45 hover:text-st-ink'}`}
                    >
                      <span aria-hidden className={`h-1.5 w-1.5 ${stage >= i ? 'bg-st-oxide' : 'border border-st-ink/40'}`} />
                      {s.n} {s.label}
                    </button>
                  </li>
                ))}
              </ol>
              <p className="hidden text-st-mute md:block">Select the screen, phone or lamp · open a drawer · drive the toy car</p>
              <p aria-live="polite" className="text-st-oxide">
                {announce || (pinned && stage < 2 ? 'Scroll to render ↓' : `Verified report · ${REPORT_PERIOD}`)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <p className="sr-only">{profile.availability}.</p>
      {os && <StudioOS view={os} onNavigate={setOs} onClose={closeOs} />}
    </>
  );
}
