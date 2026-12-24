'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { DotText } from './DotText';
import { Cross, FineGrid, PAD } from './kit';

/**
 * Opening screen. It is drawn on the page's own grid (same gutters, header rule, 5/12 divider and fine
 * squares), so when it breaks up into cells nothing underneath shifts. The figure follows real loading:
 * it waits at 92% for the typefaces and the 3D desk, but never longer than MAX_MS.
 * Shown once per visit; any key, click or tap skips it. Not shown with reduced motion or on #section links
 * (an inline script in app/page.tsx hides it before the first paint in those cases).
 */

const RUN_MS = 1500;
const MAX_MS = 3000;
const OUT_MS = 720;

const LOG = ['Grid aligned', 'Typefaces loaded', 'Desk assembled', 'Ready'];

export function Loader() {
  const [n, setN] = useState(0);
  const [typed, setTyped] = useState<number[]>([0, 0, 0, 0]);
  const [gone, setGone] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem('mf:intro') === '1';
    } catch {}
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash) {
      setGone(true);
      return;
    }
    el.classList.add('is-js', 'is-run');
    setBox(deskBox());

    let raf = 0;
    let shown = 0;
    let last = performance.now();
    let skip = false;
    const t0 = performance.now();
    // When each status line became true (ms since start); null while still loading.
    const at: (number | null)[] = [0, null, null, null];
    document.fonts?.ready.then(() => {
      at[1] ??= performance.now() - t0;
      // The real typefaces move the hero's desk a few pixels: line the outline up with it again.
      requestAnimationFrame(() => setBox(deskBox()));
    });
    const onDesk = () => (at[2] ??= performance.now() - t0);
    if (document.documentElement.dataset.desk) onDesk();
    window.addEventListener('mf:desk', onDesk);

    const leave = () => {
      try {
        sessionStorage.setItem('mf:intro', '1');
      } catch {}
      el.classList.add('is-done');
      dissolve(el, cv.current, (id) => (raf = id), () => setGone(true));
    };
    const tick = (now: number) => {
      const t = Math.max(0, now - t0);
      const loaded = at[1] !== null && at[2] !== null;
      const k = Math.min(1, t / RUN_MS);
      const eased = (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2) * 100;
      const target = loaded || skip || t > MAX_MS ? eased : Math.min(92, eased);
      shown = skip ? 100 : Math.max(shown, shown + (target - shown) * (1 - Math.exp(-(now - last) / 50)));
      if (target - shown < 0.6) shown = Math.max(shown, target);
      if (loaded && shown >= 100) at[3] ??= t;
      last = Math.max(last, now);
      setN(Math.floor(shown));
      // Lines type in one after another, each only once it is true.
      let from = 0;
      setTyped(
        LOG.map((s, i) => {
          if (at[i] === null) return 0;
          from = Math.max(from + (i ? 260 : 0), at[i]!);
          return Math.round(Math.min(1, Math.max(0, (t - from) / 240)) * s.length);
        }),
      );
      // Leave once the last line has had time to type ("Ready" only shows when everything loaded).
      if (shown >= 100 && (skip || at[3] === null || t - Math.max(from, at[3]) > 340)) leave();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onSkip = () => (skip = true);
    const hold = (e: Event) => e.preventDefault(); // the page stays put behind the opening screen
    const place = () => setBox(deskBox());
    window.addEventListener('keydown', onSkip);
    window.addEventListener('resize', place);
    el.addEventListener('pointerdown', onSkip);
    el.addEventListener('wheel', hold, { passive: false });
    el.addEventListener('touchmove', hold, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mf:desk', onDesk);
      window.removeEventListener('keydown', onSkip);
      window.removeEventListener('resize', place);
    };
  }, []);

  if (gone) return null;
  return (
    <div ref={ref} aria-hidden suppressHydrationWarning className="mf-loader fixed inset-0 z-[400] bg-st-bg text-st-ink">
      <canvas ref={cv} className="absolute inset-0 h-full w-full" />
      <div className="mf-loader-ui absolute inset-0">
        <div className="absolute inset-y-0 left-[var(--gutter)] right-[var(--gutter)] border-x border-st-line">
          <p className={`flex h-[var(--nav-h)] items-center gap-3 border-b border-st-line font-mono text-[11px] uppercase tracking-[0.12em] ${PAD}`}>
            <span className="text-st-oxide">MF</span>
            <span className="truncate text-st-mute">Business development · Upwork operations</span>
          </p>
          <div className="absolute inset-x-0 bottom-0 top-[var(--nav-h)]">
            <FineGrid />
            <span className="mf-loader-rule absolute inset-y-0 left-[41.6667%] hidden w-px bg-st-line lg:block" />
            <Cross className="left-0 top-0" />
            <Cross className="left-full top-0" />
            <Cross className="left-[41.6667%] top-0 hidden lg:block" />
          </div>
          <div className="absolute inset-x-0 bottom-0 z-[1]">
            <div className={`flex items-end justify-between gap-6 pb-4 ${PAD}`}>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-st-mute">Setting up the desk</p>
              <DotText text={`${String(n).padStart(3, '0')}%`} className="h-[34px] sm:h-[44px]" />
            </div>
            <div className="relative h-px bg-st-line">
              <div className="absolute inset-x-0 -top-px h-[2px] origin-left bg-st-oxide" style={{ transform: `scaleX(${n / 100})` }} />
            </div>
            <ul className={`h-[104px] bg-st-bg pt-4 text-right font-mono text-[11px] uppercase leading-[1.65] tracking-[0.12em] text-st-mute ${PAD}`}>
              {LOG.map((s, i) => (
                <li key={s} className="h-[1.65em]">
                  {typed[i] > 0 && (
                    <>
                      <span className="text-st-oxide">+ </span>
                      {s.slice(0, typed[i])}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
        {box && <Desk box={box} />}
      </div>
    </div>
  );
}

/* ---------- Leaving: the screen breaks into grid cells ---------- */

/** Paints the paper and fine grid onto the canvas, then clears it cell by cell, two grid squares at a time. */
function dissolve(el: HTMLElement, canvas: HTMLCanvasElement | null, raf: (id: number) => void, done: () => void) {
  const g = canvas?.getContext('2d');
  const grid = el.querySelector<HTMLElement>('.fine-grid');
  if (!canvas || !g || !grid) return done();
  const w = el.clientWidth, h = el.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  g.scale(dpr, dpr);
  const r = grid.getBoundingClientRect();
  const unit = r.width / (parseFloat(getComputedStyle(grid).getPropertyValue('--n')) || 48);
  const size = unit * 2;
  const css = getComputedStyle(document.documentElement);
  const tone = (n: string, a = '1') => `rgb(${css.getPropertyValue(`--st-${n}`).trim()} / ${a})`;
  g.fillStyle = tone('bg');
  g.fillRect(0, 0, w, h);
  g.fillStyle = tone('ink', '0.05');
  for (let x = r.left; x <= r.right + 1; x += unit) g.fillRect(x, r.top, 1, h - r.top);
  for (let y = r.top; y < h; y += unit) g.fillRect(r.left, y, r.width, 1);
  // The frame, the header rule and (large screens) the column divider, where the page has them.
  g.fillStyle = tone('line');
  g.fillRect(r.left - 1, 0, 1, h);
  g.fillRect(r.right, 0, 1, h);
  g.fillRect(r.left, r.top - 1, r.width, 1);
  if (window.innerWidth >= 1024) g.fillRect(r.left + (r.width * 5) / 12, r.top, 1, h - r.top);

  const x0 = r.left - Math.ceil(r.left / size) * size, y0 = r.top - Math.ceil(r.top / size) * size;
  const cells: { x: number; y: number; t: number }[] = [];
  for (let y = y0; y < h; y += size) for (let x = x0; x < w; x += size) cells.push({ x, y, t: Math.random() });
  cells.sort((a, b) => a.t - b.t);
  // The canvas now covers the page by itself, so the paper behind it can go.
  el.style.background = 'transparent';
  el.style.pointerEvents = 'none';
  let last = performance.now(), spent = 0;
  let i = 0;
  const step = (now: number) => {
    // A slow frame counts as 40ms at most, so the cells are always seen clearing, never skipped.
    spent += Math.min(40, Math.max(0, now - last));
    last = Math.max(last, now);
    const k = Math.min(1, spent / OUT_MS);
    const upto = Math.ceil(k * k * cells.length);
    // Half a pixel over on each side, so no hairlines are left between cells.
    for (; i < upto; i++) g.clearRect(cells[i].x - 0.5, cells[i].y - 0.5, size + 1, size + 1);
    if (k < 1) raf(requestAnimationFrame(step));
    else done();
  };
  raf(requestAnimationFrame(step));
}

/* ---------- The desk outline ---------- */

type Box = { left: number; top: number; width: number; height: number; view: string };

/** Where the hero draws its desk. On small screens, where that is further down, the space above the figure. */
function deskBox(): Box {
  const svg = document.querySelector<SVGSVGElement>('#top svg[role="group"]');
  const r = svg?.getBoundingClientRect();
  if (svg && r && window.innerWidth >= 1024 && scrollY < 4) return { left: r.left, top: r.top, width: r.width, height: r.height, view: svg.getAttribute('viewBox') ?? VIEW };
  const w = document.documentElement.clientWidth, h = window.innerHeight;
  return { left: w * 0.08, top: h * 0.16, width: w * 0.84, height: h * 0.5, view: VIEW };
}
const VIEW = '-350 -330 930 820';

const K = 3.2;
const P = (x: number, y: number, z: number) => `${((x - y) * 0.866 * K).toFixed(1)},${(((x + y) / 2 - z) * K).toFixed(1)}`;
/** x0 x1 y0 y1 z0 z1, back to front, on the same measurements as the desk in the hero. */
const SHAPES = [
  [110, 112, -18, -16, 0, 86], [170, 172, -18, -16, 0, 86], [104, 178, -16, -13, 84, 138],
  [152, 156, 4, 76, 0, 73], [4, 52, 28, 76, 26, 72], [6, 50, 76, 77, 58, 71], [6, 50, 76, 77, 43, 56], [6, 50, 76, 77, 28, 41],
  [0, 160, 0, 80, 73.4, 76],
  [8, 34, 12, 30, 76, 80], [10, 32, 13, 29, 80, 83], [9, 31, 14, 28, 83, 87],
  [53, 86, 11, 22, 76, 77.5], [66, 74, 13, 16, 77.5, 84], [39, 101, 18.5, 20, 82.8, 118.8],
  [133, 145, 8, 20, 76, 78], [138, 140, 13, 15, 78, 101], [125.5, 152.5, 9, 19, 101, 106],
  [15, 39, 46, 56, 76, 81], [50, 96, 40, 56, 76, 79], [104, 126, 40, 60, 76, 78], [98, 126, 63, 77, 76, 77.4], [127, 149, 27, 45, 76, 76.6], [136, 144, 52, 60, 76, 86],
];

/** Each outline draws itself, back to front. */
const Desk = memo(function Desk({ box }: { box: Box }) {
  return (
    <svg viewBox={box.view} preserveAspectRatio="xMidYMid meet" className="mf-loader-desk fixed" style={{ left: box.left, top: box.top, width: box.width, height: box.height }} fill="rgb(var(--st-bg))" stroke="rgb(var(--st-ink))" strokeWidth={1} strokeLinejoin="round">
      <polygon points={[P(-12, -14, 0), P(186, -14, 0), P(186, 104, 0), P(-12, 104, 0)].join(' ')} fill="none" stroke="rgb(var(--st-ink) / .3)" strokeDasharray="5 6" />
      {SHAPES.map(([x0, x1, y0, y1, z0, z1], i) =>
        [
          [P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), P(x1, y0, z0)],
          [P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)],
          [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)],
        ].map((p, j) => <polygon key={`${i}-${j}`} data-draw="" pathLength={1} vectorEffect="non-scaling-stroke" points={p.join(' ')} style={{ animationDelay: `${i * 34 + j * 20}ms` }} />),
      )}
    </svg>
  );
});
