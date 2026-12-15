'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DESK_HOTSPOTS, hotspotById, type DeskApp } from '@/data/desk';
import { profile, careerLabel } from '@/data/profile';
import { REPORT_PERIOD } from '@/data/report';
import { usePersisted } from '@/lib/store';
import type { DeskView } from '../desk/DeskOS';
import type { DeskAnchor } from '../three/heroScene';
import { SceneCanvas } from '../three/SceneCanvas';

const DeskOS = dynamic(() => import('../desk/DeskOS').then((m) => m.DeskOS), { ssr: false });

type HeroCtl = {
  setProgress: (v: number) => void;
  setLamp: (on: boolean) => void;
  setHighlight: (id: string | null) => void;
  dispose: () => void;
};

const MARKERS = DESK_HOTSPOTS.filter((h) => h.marker);

/** Scroll render stages: the pinned hero moves the desk through the portfolio's three stages. */
const STAGES = [
  { n: '01', name: 'Editorial', hint: 'Clean desk, warm daylight' },
  { n: '02', name: 'Operations', hint: 'Dashboards come alive' },
  { n: '03', name: 'Futuristic', hint: 'Holographic layer' },
] as const;
const STAGE_AT = [0, 0.5, 0.95]; // scroll progress each stage button jumps to
const stageOf = (p: number) => (p < 0.33 ? 0 : p < 0.66 ? 1 : 2);
const APP_IDS = new Set<string>(DESK_HOTSPOTS.map((h) => h.target).filter((t) => t !== 'lamp'));

export function Hero() {
  const ctl = useRef<HeroCtl | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [stage, setStage] = useState(0);
  const markerRefs = useRef(new Map<string, HTMLButtonElement>());
  const openerRef = useRef<HTMLElement | null>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef<HTMLDListElement>(null);
  const readyRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [view, setView] = useState<DeskView | null>(null);
  const [lampOn, setLampOn] = usePersisted<boolean>('desk-lamp', true);
  const lampRef = useRef(lampOn);
  lampRef.current = lampOn;

  /** Every desk object goes through here: the lamp toggles, everything else opens its app. */
  const activate = useCallback(
    (id: string) => {
      const h = hotspotById(id);
      if (!h) return;
      if (h.target === 'lamp') return setLampOn((v) => !v);
      const active = document.activeElement;
      openerRef.current = active instanceof HTMLElement && active !== document.body ? active : (markerRefs.current.get(id) ?? null);
      setView({ app: h.target });
    },
    [setLampOn],
  );
  const activateRef = useRef(activate);
  activateRef.current = activate;

  const navigate = useCallback((v: DeskView) => {
    setView(v);
    history.replaceState(null, '', `#desk/${v.app}`);
  }, []);
  const close = useCallback(() => {
    setView(null);
    if (location.hash.startsWith('#desk')) history.replaceState(null, '', location.pathname + location.search);
    const el = openerRef.current;
    openerRef.current = null;
    setTimeout(() => el?.focus({ preventScroll: true }), 0);
  }, []);

  // Deep links: #desk/<app> opens the desk computer at that app.
  useEffect(() => {
    const apply = () => {
      const m = location.hash.match(/^#desk(?:\/(\w+))?$/);
      if (m) setView({ app: m[1] && APP_IDS.has(m[1]) ? (m[1] as DeskApp) : 'home' });
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, []);

  useEffect(() => {
    ctl.current?.setLamp(lampOn);
  }, [lampOn]);

  const placeMarkers = useCallback((anchors: readonly DeskAnchor[]) => {
    // Keep markers off the headline and the stats strip.
    const frame = stickyRef.current;
    if (!frame) return;
    const box = frame.getBoundingClientRect();
    // Measure the visible text itself (block elements span the whole column).
    const range = document.createRange();
    const blockers: DOMRect[] = [...(textRef.current?.children ?? [])].map((el) => {
      range.selectNodeContents(el);
      return range.getBoundingClientRect();
    });
    if (statsRef.current) blockers.push(statsRef.current.getBoundingClientRect());
    anchors.forEach((a) => {
      const px = box.left + a.x * box.width;
      const py = box.top + a.y * box.height;
      const covered = blockers.some((r) => px > r.left - 16 && px < r.right + 16 && py > r.top - 16 && py < r.bottom + 16);
      const el = markerRefs.current.get(a.id);
      if (!el) return;
      el.style.left = `${a.x * 100}%`;
      el.style.top = `${a.y * 100}%`;
      el.style.visibility = a.on && !covered ? 'visible' : 'hidden';
    });
    if (!readyRef.current) {
      readyRef.current = true;
      setReady(true);
    }
  }, []);

  const highlight = (id: string | null) => {
    setHovered(id);
    ctl.current?.setHighlight(id);
  };

  /** Scroll distance that drives the stages: the pin length when pinned, else most of the hero. */
  const travel = (el: HTMLElement) => (el.offsetHeight > window.innerHeight * 1.5 ? el.offsetHeight - window.innerHeight : el.offsetHeight * 0.8);

  useEffect(() => {
    const onScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / travel(el)));
      progressRef.current = p;
      ctl.current?.setProgress(p);
      setStage(stageOf(p));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const goStage = (i: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + travel(el) * STAGE_AT[i];
    window.scrollTo({ top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <section id="workspace" ref={sectionRef} data-tone="light" className="relative bg-[#e8dfcc] pin:h-[240svh]">
      <div ref={stickyRef} className="relative min-h-[100svh] overflow-hidden pin:sticky pin:top-0 pin:h-[100svh] pin:min-h-0">
      <SceneCanvas
        className="absolute inset-0"
        background="#e8dfcc"
        exposure={1.05}
        label="A cinematic 3D workspace: walnut desk with a computer, keyboard, phone, notebook, calendar, case folders, business cards, a lamp and floating glass dashboards. Each object opens an app on the desk computer; use the buttons labelled with the object names."
        load={() =>
          import('../three/heroScene').then((m) => (stage) => {
            ctl.current = m.buildHeroScene(stage, {
              lampOn: lampRef.current,
              onPick: (id) => activateRef.current(id),
              onHover: (id) => setHovered(id),
              onAnchors: placeMarkers,
            });
            ctl.current.setProgress(progressRef.current);
            return () => {
              ctl.current?.dispose();
              ctl.current = null;
            };
          })
        }
        fallback={<div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_40%,#f4ead6,transparent_60%),linear-gradient(180deg,#e8dfcc,#d8ccb6)]" />}
      />
      {/* Legibility veil */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(246,241,231,0.94)_0%,rgba(246,241,231,0.78)_34%,rgba(246,241,231,0)_62%)] max-md:bg-[linear-gradient(180deg,rgba(246,241,231,0.94)_0%,rgba(246,241,231,0.86)_62%,rgba(246,241,231,0.35)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ivory" />

      <div className="pointer-events-none relative mx-auto flex min-h-[100svh] max-w-site flex-col justify-between px-5 pb-10 pt-28 md:px-8 md:pt-32 pin:pb-8 pin:pt-24">
        <div ref={textRef} className="pointer-events-auto max-w-2xl">
          <p className="eyebrow text-olive">
            [01] Workspace · Stage {STAGES[stage].n} — {STAGES[stage].name}
          </p>
          <h1 className="mt-6 font-name text-[clamp(3rem,8.4vw,7rem)] font-extrabold leading-[0.95] tracking-[-0.045em] text-ink">
            Muhammad
            <br />
            <span className="text-walnut">Fayyaz</span>
          </h1>
          <p className="mt-6 font-display text-xl text-ink/80 md:text-2xl">{profile.title}</p>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Positioning">
            {profile.positioning.map((p) => (
              <li key={p} className="chip border-walnut/20 bg-paper/60 text-walnut">
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="#command" className="btn-dark">
              Enter the command center <span aria-hidden>→</span>
            </a>
            <a href="#career" className="btn-ghost bg-paper/50 text-ink">
              View career
            </a>
          </div>

          {/* Keyboard / touch / no-WebGL route to every desk object. Hidden on desktop once the markers are placed. */}
          <div className={`mt-8 ${ready ? 'md:hidden' : ''}`}>
            <p className="eyebrow text-muted">Operate from the desk</p>
            <ul className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-2 scroll-thin md:mx-0 md:flex-wrap md:px-0" aria-label="Desk objects">
              {MARKERS.map((h) => (
                <li key={h.id} className="flex-none">
                  <button
                    type="button"
                    onClick={() => activate(h.id)}
                    aria-pressed={h.target === 'lamp' ? lampOn : undefined}
                    className="chip whitespace-nowrap border-walnut/20 bg-paper/70 text-walnut transition hover:bg-paper"
                  >
                    <span aria-hidden className="mr-1">{h.glyph}</span>
                    {h.name}
                    <span className="sr-only">: {h.action}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <dl ref={statsRef} className="pointer-events-auto mt-16 pin:mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-black/5 bg-black/5 md:max-w-3xl md:grid-cols-4">
          {[
            ['Experience', careerLabel, 'Jan 2023 – present'],
            ['Current role', 'EurosHub', 'Since Sep 2024'],
            ['Education', 'BS CS', 'FURC, 2012–2016'],
            ['Report snapshot', '59 bids', REPORT_PERIOD],
          ].map(([k, v, s]) => (
            <div key={k} className="bg-paper/80 p-4 backdrop-blur">
              <dt className="eyebrow text-muted">{k}</dt>
              <dd className="mt-2 font-display text-2xl text-ink">{v}</dd>
              <dd className="mt-0.5 text-xs text-muted">{s}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Marker buttons pinned over each 3D object (desktop). */}
      <div className="pointer-events-none absolute inset-0 max-md:hidden" aria-label="Desk objects" role="group">
        {MARKERS.map((h) => {
          const active = hovered === h.id;
          const lampState = h.target === 'lamp' ? (lampOn ? ' (on)' : ' (off)') : '';
          return (
            <button
              key={h.id}
              ref={(el) => {
                if (el) markerRefs.current.set(h.id, el);
                else markerRefs.current.delete(h.id);
              }}
              type="button"
              onClick={() => activate(h.id)}
              onMouseEnter={() => highlight(h.id)}
              onMouseLeave={() => highlight(null)}
              onFocus={() => highlight(h.id)}
              onBlur={() => highlight(null)}
              aria-label={`${h.name}${lampState}: ${h.action}`}
              aria-pressed={h.target === 'lamp' ? lampOn : undefined}
              style={{ visibility: 'hidden' }}
              className="group pointer-events-auto absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none"
            >
              <span
                aria-hidden
                className={`grid h-7 w-7 place-items-center rounded-full border text-[12px] shadow-[0_6px_18px_-6px_rgba(58,40,27,0.6)] backdrop-blur transition group-focus-visible:ring-2 group-focus-visible:ring-gold ${active ? 'scale-110 border-gold bg-walnut-deep text-gold-light' : 'border-walnut/25 bg-paper/85 text-walnut'}`}
              >
                {h.glyph}
              </span>
              <span
                aria-hidden
                className={`pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-walnut/15 bg-paper/95 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-ink shadow transition ${active ? 'opacity-100' : 'opacity-0'}`}
              >
                {h.name}
                {lampState} <span className="text-olive">· {h.action}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Render stages: follow the scroll, and jump to a stage on click. */}
      <div className="absolute bottom-6 right-6 hidden flex-col items-end gap-2 md:flex">
        <ol aria-label="Render stages" className="flex gap-1 rounded-full border border-walnut/15 bg-paper/70 p-1 backdrop-blur">
          {STAGES.map((st, i) => (
            <li key={st.n}>
              <button
                type="button"
                onClick={() => goStage(i)}
                aria-current={stage === i ? 'step' : undefined}
                title={st.hint}
                className={`rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition ${stage === i ? 'bg-walnut-deep text-gold-light' : i < stage ? 'text-walnut' : 'text-ink/45 hover:text-ink'}`}
              >
                {st.n} {st.name}
              </button>
            </li>
          ))}
        </ol>
        <p className="eyebrow pointer-events-none text-ink/50">{stage < 2 ? 'Scroll to render · ' : ''}Click the screen, the phone, the folders or the lamp</p>
      </div>
      </div>

      {view && <DeskOS view={view} onNavigate={navigate} onClose={close} />}
    </section>
  );
}
