'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/* Chart system: thin marks, one axis, recessive grid, legend for ≥2 series,
   hover tooltips, and a table view toggle. Colors come from CSS vars --s1..--s3
   (validated for light and dark surfaces). */

export type Series = { key: string; label: string; color: string };

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 3 ? 3 : n <= 5 ? 5 : 10) * p;
}

export function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-[var(--muted)]">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export function ChartFrame({
  title,
  subtitle,
  series,
  table,
  children,
  badge,
}: {
  title: string;
  subtitle?: string;
  series: Series[];
  table: { head: string[]; rows: (string | number)[][] };
  children: ReactNode;
  badge?: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <figcaption className="text-sm font-semibold text-[var(--ink)]">{title}</figcaption>
          {subtitle && <p className="text-xs text-[var(--muted)]">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {badge}
          <button
            type="button"
            className="btn-sm border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
            onClick={() => setShowTable((v) => !v)}
            aria-pressed={showTable}
          >
            {showTable ? 'Chart' : 'Table'}
          </button>
        </div>
      </div>
      <Legend series={series} />
      {showTable ? (
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-left text-xs text-[var(--ink)]">
            <thead>
              <tr className="border-b border-[var(--line)] text-[var(--muted)]">
                {table.head.map((h) => (
                  <th key={h} className="py-1.5 pr-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-b border-[var(--line)]">
                  {r.map((c, j) => (
                    <td key={j} className="py-1.5 pr-3 tabular-nums">{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </figure>
  );
}

type Datum = Record<string, string | number | null>;

/** Shows every label, or every second one where they would run into each other. */
const labelStep = (room: number) => (room < 40 ? 2 : 1);

/** Grouped vertical bars on one shared axis. `play` false holds the bars down; true lets them rise one after another. */
export function BarChart({ data, xKey, series, height = 220, play }: { data: Datum[]; xKey: string; series: Series[]; height?: number; play?: boolean }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 30, r: 8, t: 10, b: 26 };
  const iw = w - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(...data.flatMap((d) => series.map((s) => Number(d[s.key] ?? 0)))));
  const band = iw / data.length;
  const gap = 2;
  const barW = Math.max(3, Math.min(18, (band * 0.7 - gap * (series.length - 1)) / series.length));
  const groupW = barW * series.length + gap * (series.length - 1);
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => t * max);
  const y = (v: number) => pad.t + ih - (v / max) * ih;

  return (
    <div ref={ref} className="relative w-full">
      <svg width={w} height={height} role="img" aria-label="Bar chart">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="var(--axis)">{Math.round(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const gx = pad.l + band * i + (band - groupW) / 2;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} fill={hover === i ? 'var(--grid)' : 'transparent'} />
              {series.map((s, j) => {
                const v = d[s.key];
                if (v == null) {
                  return <text key={s.key} x={gx + j * (barW + gap) + barW / 2} y={y(0) - 4} fontSize="9" textAnchor="middle" fill="var(--axis)">–</text>;
                }
                const h = Math.max(0, y(0) - y(Number(v)));
                const x = gx + j * (barW + gap);
                const r = Math.min(4, barW / 2, h);
                return (
                  <path
                    key={s.key}
                    d={`M${x},${y(0)} v${-(h - r)} q0,${-r} ${r},${-r} h${barW - 2 * r} q${r},0 ${r},${r} v${h - r} z`}
                    fill={s.color}
                    style={play === undefined ? undefined : { transformBox: 'fill-box', transformOrigin: '50% 100%', transform: play ? 'none' : 'scaleY(0)', transition: `transform .8s cubic-bezier(.2,.8,.2,1) ${play ? i * 55 + j * 90 : 0}ms` }}
                  />
                );
              })}
              {i % labelStep(band) === 0 && <text x={pad.l + band * i + band / 2} y={height - 8} textAnchor="middle" fontSize="10" fill="var(--axis)">{String(d[xKey])}</text>}
            </g>
          );
        })}
        <line x1={pad.l} x2={w - pad.r} y1={y(0)} y2={y(0)} stroke="var(--axis)" strokeOpacity="0.4" />
      </svg>
      {hover != null && (
        <Tip x={pad.l + band * hover + band / 2} w={w}>
          <div className="mb-1 font-semibold">{String(data[hover][xKey])}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
              {s.label}: <b className="tabular-nums">{data[hover][s.key] ?? 'not logged'}</b>
            </div>
          ))}
        </Tip>
      )}
    </div>
  );
}

/** Single- or multi-line chart with a crosshair tooltip. `play` works as in BarChart: the line draws itself. */
export function LineChart({ data, xKey, series, height = 200, play }: { data: Datum[]; xKey: string; series: Series[]; height?: number; play?: boolean }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 30, r: 12, t: 12, b: 26 };
  const iw = w - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(...data.flatMap((d) => series.map((s) => Number(d[s.key] ?? 0)))));
  const x = (i: number) => pad.l + (data.length === 1 ? iw / 2 : (iw * i) / (data.length - 1));
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = [0, 0.5, 1].map((t) => t * max);

  return (
    <div ref={ref} className="relative w-full">
      <svg
        width={w}
        height={height}
        role="img"
        aria-label="Line chart"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGElement).getBoundingClientRect();
          const px = e.clientX - r.left;
          const i = Math.round(((px - pad.l) / iw) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="var(--axis)">{Math.round(t)}</text>
          </g>
        ))}
        {series.map((s) => {
          const pts = data.map((d, i) => (d[s.key] == null ? null : [x(i), y(Number(d[s.key]))] as const));
          let path = '';
          pts.forEach((p, i) => {
            if (!p) return;
            path += `${i === 0 || !pts[i - 1] ? 'M' : 'L'}${p[0]},${p[1]} `;
          });
          return (
            <g key={s.key}>
              <path d={path} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" {...(play === undefined ? {} : { pathLength: 1, strokeDasharray: 1, strokeDashoffset: play ? 0 : 1, style: { transition: play ? 'stroke-dashoffset 1.4s cubic-bezier(.4,0,.2,1) .2s' : undefined } })} />
              {pts.map((p, i) => p && <circle key={i} cx={p[0]} cy={p[1]} r={hover === i ? 5 : 3} fill={s.color} stroke="var(--paper-ring, #fbf8f2)" strokeWidth="2" style={play === undefined ? undefined : { opacity: play ? 1 : 0, transition: `opacity .3s ease ${play ? 250 + i * 120 : 0}ms` }} />)}
            </g>
          );
        })}
        {data.map((d, i) => (
          i % labelStep(iw / data.length) === 0 && <text key={i} x={x(i)} y={height - 8} textAnchor="middle" fontSize="10" fill="var(--axis)">{String(d[xKey])}</text>
        ))}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--axis)" strokeOpacity="0.35" strokeDasharray="3 3" />}
      </svg>
      {hover != null && (
        <Tip x={x(hover)} w={w}>
          <div className="mb-1 font-semibold">{String(data[hover][xKey])}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}: <b className="tabular-nums">{data[hover][s.key] ?? 'not logged'}</b>
            </div>
          ))}
        </Tip>
      )}
    </div>
  );
}

/** Horizontal bars with labels and values (ratings, pipeline stages). */
export function HBars({ rows, max, color = 'var(--s1)', suffix = '', play = true }: { rows: { label: string; value: number; hint?: string }[]; max?: number; color?: string; suffix?: string; play?: boolean }) {
  const m = max ?? niceMax(Math.max(1, ...rows.map((r) => r.value)));
  const [hover, setHover] = useState<number | null>(null);
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="relative" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span className="text-[var(--ink)]">{r.label}</span>
            <span className="tabular-nums text-[var(--muted)]">{r.value}{suffix}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[var(--grid)]">
            <div className="h-2 rounded-full transition-[width] duration-700" style={{ width: play ? `${(r.value / m) * 100}%` : 0, background: color, transitionDelay: `${i * 80}ms` }} />
          </div>
          {hover === i && r.hint && (
            <div className="absolute left-0 top-full z-10 mt-1 max-w-sm rounded-md bg-[var(--tip-bg)] px-2.5 py-1.5 text-[11px] text-[var(--tip-ink)] shadow-lg">{r.hint}</div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Tip({ x, w, children }: { x: number; w: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), w - 70);
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md bg-[var(--tip-bg)] px-2.5 py-1.5 text-[11px] text-[var(--tip-ink)] shadow-lg"
      style={{ left }}
    >
      {children}
    </div>
  );
}

export const S = {
  invites: { key: 'invites', label: 'Invites', color: 'var(--s1)' },
  bids: { key: 'bids', label: 'Bids', color: 'var(--s2)' },
  followUps: { key: 'followUps', label: 'Follow-ups', color: 'var(--s3)' },
};
