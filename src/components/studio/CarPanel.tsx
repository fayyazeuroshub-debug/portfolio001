'use client';

import { forwardRef, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { Desk3D } from './desk3d';
import type { CarStatus } from './deskCar';

export type CarApi = Desk3D['car'];

/**
 * Controls for the toy car on the desk: plain buttons (mouse, touch, keyboard), none of which needs dragging.
 * Only what the model really has is offered. Ignition is a visual state for the demonstration: there is no
 * engine, no sound and no mechanical behaviour behind it.
 */

type Held = { up: boolean; down: boolean; left: boolean; right: boolean };
const held = new WeakMap<CarApi, Held>();
const holdOf = (api: CarApi) => {
  let h = held.get(api);
  if (!h) held.set(api, (h = { up: false, down: false, left: false, right: false }));
  return h;
};
function apply(api: CarApi) {
  const h = holdOf(api);
  api.input({ throttle: ((h.up ? 1 : 0) - (h.down ? 1 : 0)) as -1 | 0 | 1, steer: ((h.left ? 1 : 0) - (h.right ? 1 : 0)) as -1 | 0 | 1 });
}
function hold(api: CarApi, k: keyof Held, on: boolean) {
  const h = holdOf(api);
  if (h[k] === on) return;
  h[k] = on;
  apply(api);
}
function releaseAll(api: CarApi) {
  held.set(api, { up: false, down: false, left: false, right: false });
  api.release();
}

const ARROWS: Record<string, keyof Held> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

/**
 * Car keys, for the car on the desk and its panel: arrows drive and steer while held; G ignition, H headlights,
 * Q / W left and right indicators, X hazard lights, O doors, E drives the lane, R resets. Returns a message for the live region when something was switched.
 */
export function carKey(api: CarApi, e: KeyboardEvent, down: boolean): { handled: boolean; say?: string } {
  if (e.altKey || e.ctrlKey || e.metaKey) return { handled: false };
  const arrow = ARROWS[e.key];
  if (arrow) {
    e.preventDefault();
    const why = down && (arrow === 'up' || arrow === 'down') ? cannotDrive(api.status()) : null;
    if (why) return { handled: true, say: e.repeat ? undefined : why };
    hold(api, arrow, down);
    return { handled: true };
  }
  if (!down || e.repeat) return { handled: false };
  const k = e.key.toLowerCase();
  if (k === 'g') return { handled: true, say: ignitionSay(api.ignition()) };
  if (k === 'h') return { handled: true, say: lightsSay(api.status().parts.headlights ? api.lights() : null) };
  if (k === 'e') return { handled: true, say: driveSay(api.drive()) };
  if (k === 'q' || k === 'w' || k === 'x') return { handled: true, say: indicatorSay(api.indicator(k === 'q' ? 'left' : k === 'w' ? 'right' : 'hazard')) };
  if (k === 'o') return { handled: true, say: doorsSay(api.doors()) };
  if (k === 'r') {
    api.reset();
    return { handled: true, say: 'Put back on the start (A).' };
  }
  return { handled: false };
}

/** Why forward or reverse would do nothing now, or null. */
const cannotDrive = (s: CarStatus) => (!s.ignition ? 'Ignition is off: switch it on first (G).' : s.doors ? 'Close the doors first (O).' : null);
const indicatorSay = (r: ReturnType<CarApi['indicator']>) =>
  r === null ? 'Indicators off.' : r === 'hazard' ? 'Hazard lights on.' : `${r === 'left' ? 'Left' : 'Right'} indicator on (it cancels after the turn).`;
const doorsSay = (r: ReturnType<CarApi['doors']>) =>
  r === null ? 'This model has no separate doors.' : r === 'moving' ? 'Stop the car before opening the doors.' : r === 'no-room' ? 'No room here for the doors to open.' : r === 'open' ? 'Doors open.' : 'Doors closed.';
const ignitionSay = (on: boolean) => (on ? 'Ignition on (a demonstration: there is no engine or sound).' : 'Ignition off.');
const lightsSay = (on: boolean | null) => (on === null ? 'This model has no separate headlights.' : on ? 'Headlights on.' : 'Headlights off.');
const driveSay = (r: ReturnType<CarApi['drive']>) =>
  r === 'ignition' ? 'Ignition is off: switch it on first (G).' : r === 'doors' ? 'Close the doors first (O).' : r === 'stopped' ? 'Lane run stopped.' : r === 'from-start' ? 'Back to the start (A), then along the lane.' : 'Driving the lane.';

function where(s: CarStatus) {
  if (s.model === 'loading') return 'Loading the model…';
  if (s.auto) return s.auto === 'end' ? 'Driving to the far end (B)' : 'Driving back to the start (A)';
  if (s.doors) return s.at === 'start' ? 'Doors open, at the start (A)' : s.at === 'end' ? 'Doors open, at the far end (B)' : 'Doors open';
  if (s.at === 'start') return 'Parked at the start (A)';
  if (s.at === 'end') return 'Parked at the far end (B)';
  if (s.blocked) return s.blocked === 'edge' ? 'Stopped at the desk edge' : `Stopped: the ${s.blocked} is in the way`;
  return `${Math.round(s.along * 100)}% along the desk`;
}

/** The parts this model lacks, in words (indicators, doors, bonnet, dashboard light). */
function missing(p: CarStatus['parts']) {
  const m = [!p.indicators && 'indicators', !p.doors && 'doors', !p.hood && 'bonnet', !p.dash && 'dashboard light'].filter(Boolean) as string[];
  return m.length > 1 ? `${m.slice(0, -1).join(', ')} or ${m[m.length - 1]}` : m[0] ?? '';
}

type Props = { api: CarApi; onClose: () => void; className?: string; style?: React.CSSProperties };

export const CarPanel = forwardRef<HTMLDivElement, Props>(function CarPanel({ api, onClose, className = '', style }, ref) {
  const [s, setS] = useState<CarStatus>(() => api.status());
  const [say, setSay] = useState('');
  const [pressed, setPressed] = useState<Held>({ up: false, down: false, left: false, right: false });
  useEffect(() => api.subscribe(setS), [api]);
  // Let go of everything when the window loses focus or is hidden, and when the panel goes away.
  useEffect(() => {
    const off = () => {
      releaseAll(api);
      setPressed({ up: false, down: false, left: false, right: false });
    };
    const vis = () => document.hidden && off();
    window.addEventListener('blur', off);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('blur', off);
      document.removeEventListener('visibilitychange', vis);
      off();
    };
  }, [api]);
  // Announce arrivals and stops (not every position change).
  const last = useRef('');
  useEffect(() => {
    const k = s.auto ? `auto-${s.auto}` : s.at ? `at-${s.at}` : s.blocked ? `blocked-${s.blocked}` : '';
    if (k && k !== last.current) setSay(where(s) + '.');
    last.current = k;
  }, [s.auto, s.at, s.blocked]); // eslint-disable-line react-hooks/exhaustive-deps

  const press = (k: keyof Held, on: boolean) => {
    const why = on && (k === 'up' || k === 'down') ? cannotDrive(api.status()) : null;
    if (why) {
      setSay(why);
      return;
    }
    hold(api, k, on);
    setPressed((p) => (p[k] === on ? p : { ...p, [k]: on }));
  };
  const holdProps = (k: keyof Held) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      press(k, true);
    },
    onPointerUp: () => press(k, false),
    onPointerCancel: () => press(k, false),
    onLostPointerCapture: () => press(k, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) press(k, true);
      }
    },
    onKeyUp: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === ' ' || e.key === 'Enter') press(k, false);
    },
    onBlur: () => press(k, false),
    'aria-pressed': pressed[k],
  });
  const onKeys = (down: boolean) => (e: KeyboardEvent<HTMLDivElement>) => {
    // Space and Enter on a hold button are handled by the button itself; Esc closes the controls.
    if (down && e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    const r = carKey(api, e, down);
    if (r.say) setSay(r.say);
    if (ARROWS[e.key]) setPressed({ ...holdOf(api) });
  };

  const off = !s.ignition || s.doors;
  const btn =
    'inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap border border-st-ink/25 bg-st-paper px-2.5 text-[11px] font-medium text-st-ink transition select-none hover:border-st-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-st-oxide aria-pressed:border-st-ink aria-pressed:bg-st-ink aria-pressed:text-st-paper aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:hover:border-st-ink/25 lg:min-h-9 lg:px-2';
  const pad = `${btn} h-11 w-11 touch-none px-0 text-[13px] lg:h-9 lg:w-9`;
  const kbd = (k: ReactNode) => <kbd className="font-mono text-[9px] uppercase tracking-wider opacity-60 lg:hidden">{k}</kbd>;
  const gap = <span aria-hidden className="mx-0.5 hidden h-6 w-px bg-st-line sm:block" />;
  const p = s.parts;

  return (
    <div
      ref={ref}
      role="group"
      aria-labelledby="car-panel-title"
      onKeyDown={onKeys(true)}
      onKeyUp={onKeys(false)}
      style={style}
      className={`border border-st-line bg-st-paper/95 text-st-ink backdrop-blur-[2px] ${className}`}
    >
      {/* Title, ignition lamp, where the car is (with a strip from A to B), and a switch to fold the controls away. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-st-line px-3 py-1.5 font-mono text-[10px]">
        <p id="car-panel-title" className="whitespace-nowrap uppercase tracking-[0.16em]">
          <span className="text-st-oxide">[G]</span> Toy car · interactive demo
        </p>
        <p className="flex min-w-0 items-center gap-2 text-st-mute">
          <span aria-hidden className={`h-2 w-2 flex-none rounded-full border ${s.ignition ? 'border-st-oxide bg-st-oxide shadow-[0_0_6px_rgb(var(--st-oxide)/0.8)]' : 'border-st-ink/40'}`} />
          <span className="whitespace-nowrap uppercase tracking-[0.12em] text-st-ink">{s.ignition ? 'Ignition on' : 'Ignition off'}</span>
          <span aria-hidden>·</span>
          <span className="truncate">{where(s)}</span>
        </p>
        <span aria-hidden className="hidden w-20 items-center gap-1.5 text-[9px] text-st-mute sm:flex lg:hidden xl:flex">
          A
          <span className="relative h-px flex-1 bg-st-ink/25">
            <span className="absolute -top-[3px] h-[7px] w-[7px] -translate-x-1/2 bg-st-oxide" style={{ left: `${(s.along * 100).toFixed(1)}%` }} />
          </span>
          B
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the car controls"
          className="-my-1 ml-auto min-h-8 px-1.5 uppercase tracking-[0.14em] text-st-mute hover:text-st-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide"
        >
          Close
        </button>
      </div>

      <div id="car-panel-body" className="px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5 lg:gap-1">
          <button type="button" aria-pressed={s.ignition} className={btn} onClick={() => setSay(ignitionSay(api.ignition()))}>
            <span aria-hidden>⏻</span> Ignition {kbd('G')}
          </button>
          <button
            type="button"
            aria-pressed={p.headlights ? s.lights : undefined}
            aria-disabled={!p.headlights || undefined}
            aria-label="Headlights (H)"
            className={btn}
            onClick={() => setSay(lightsSay(p.headlights ? api.lights() : null))}
          >
            <span aria-hidden>◐</span> Lights {kbd('H')}
          </button>
          {p.indicators && (
            <span role="group" aria-label="Indicators" className="flex gap-1">
              <button type="button" aria-label="Left indicator (Q)" title="Left indicator (Q)" aria-pressed={s.indicator === 'left'} className={pad} onClick={() => setSay(indicatorSay(api.indicator('left')))}>⇦</button>
              <button type="button" aria-label="Hazard lights (X)" title="Hazard lights (X)" aria-pressed={s.indicator === 'hazard'} className={pad} onClick={() => setSay(indicatorSay(api.indicator('hazard')))}>⚠</button>
              <button type="button" aria-label="Right indicator (W)" title="Right indicator (W)" aria-pressed={s.indicator === 'right'} className={pad} onClick={() => setSay(indicatorSay(api.indicator('right')))}>⇨</button>
            </span>
          )}
          {p.doors && (
            <button type="button" aria-label="Doors (O)" title="Open or close the doors (O)" aria-pressed={s.doors} aria-disabled={s.moving || undefined} className={btn} onClick={() => setSay(doorsSay(api.doors()))}>
              <span aria-hidden>◫</span> Doors {kbd('O')}
            </button>
          )}
          {gap}
          {/* Hold to drive and steer. */}
          <span role="group" aria-label="Hold to drive and steer" className="flex gap-1">
            <button type="button" aria-label="Steer left (hold, or hold the left arrow key)" className={pad} {...holdProps('left')}>◀</button>
            <button type="button" aria-label="Forward (hold, or hold the up arrow key)" aria-disabled={off || undefined} className={pad} {...holdProps('up')}>▲</button>
            <button type="button" aria-label="Reverse (hold, or hold the down arrow key)" aria-disabled={off || undefined} className={pad} {...holdProps('down')}>▼</button>
            <button type="button" aria-label="Steer right (hold, or hold the right arrow key)" className={pad} {...holdProps('right')}>▶</button>
          </span>
          {gap}
          <button type="button" aria-pressed={!!s.auto} aria-disabled={off || undefined} className={btn} onClick={() => setSay(driveSay(api.drive()))}>
            <span aria-hidden>⇄</span> {s.auto ? 'Stop' : s.at === 'end' ? 'Back to A' : 'Drive A → B'} {kbd('E')}
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => {
              api.reset();
              setSay('Put back on the start (A).');
            }}
          >
            <span aria-hidden>↺</span> Reset {kbd('R')}
          </button>
        </div>
        <p className="mt-2 text-[10.5px] leading-snug text-st-mute lg:sr-only">
          Hold ◀ ▲ ▼ ▶ (or the arrow keys) to steer and drive. Keys: G ignition, H lights, Q W indicators, X hazard, O doors, E drive, R reset. A demonstration on a desk toy: there is no engine or sound.
          {s.model === 'model' && missing(p) && ` This model has no separate ${missing(p)}, so ${missing(p).includes(' or ') ? 'those are' : 'that is'} not offered.`}
          {s.model === 'block' && ' The car model could not load, so a plain block stands in: no wheels or lights.'}
        </p>
        <p aria-live="polite" className="sr-only">
          {say}
        </p>
      </div>
    </div>
  );
});
