'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { CAR_DRIVE_END, CAR_MAX, CAR_MIN, CAR_START, DESK_OBJECTS, DESK_PEEK, deskObject, type DeskObject } from '@/data/studioDesk';
import { easeOut, prefersReduced, useTween } from './motion';
import { CAR_FILLS, CAR_LINES, CAR_SILHOUETTE } from '@/data/carModel';
import { drawPixelated, drawTiles, makeGrid, snapshotRender, type MosaicGrid } from './mosaic';
import type { Desk3D } from './desk3d';
import { carKey, type CarApi } from './CarPanel';
import { LANE, type CarStatus } from './deskCar';
import { CAL_START, dateText, liveDate, monthShort, msToNextMinute, partText, SCREEN_TABS, stepDate, visitorZone, webglOk, type CalDate, type LiveDate } from './deskParts';

/** Desk keyboard letters that run a desk object (same as the desk keys). */
/** Bottom edge of the monitor's picture (desk z), as in the 3D scene. */
const SCREEN_Z0 = 83.76;
const KEY_RUNS: Record<string, string> = { M: 'monitor', B: 'books', P: 'papers', C: 'phone', L: 'lamp', D: 'drawer-top' };

/**
 * The Dealflow desk as an isometric technical drawing, built from simple boxes in a 3D grid
 * (units ≈ cm) and projected to 2D. Three stacked layers share one viewBox:
 *   Line   — paper-filled faces with ink edges (hidden lines are covered)
 *   Shade  — translucent tone per face orientation, hatching on the dark side
 *   Render — full colour
 * Scroll progress cross-fades them. Invisible hull paths over each object are the buttons.
 * Original drawing for this portfolio.
 */

type Layer = 'line' | 'shade' | 'render';
type Kind = 'top' | 'right' | 'front';
type Pt = [number, number];
type Box = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];

const COS = 0.866;
const SIN = 0.5;
const K = 3.2;
const P = (x: number, y: number, z: number): Pt => [(x - y) * COS * K, ((x + y) * SIN - z) * K];

const INK = '#1b1d1a';
const PAPER = '#F2EFE8';
const STEEL = '#2b2e33';
const OAK = '#c9a77c';
const OAK_LIGHT = '#d6b98f';
const STONE = '#dcc6a3';
const SHEET = '#f6f3ed';
const OXIDE = '#1f5a43';

/** Darken a hex colour by `k` (0–1). */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * (1 - k));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function faces([x0, x1, y0, y1, z0, z1]: Box): { kind: Kind; pts: Pt[] }[] {
  return [
    { kind: 'right', pts: [P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), P(x1, y0, z0)] },
    { kind: 'front', pts: [P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)] },
    { kind: 'top', pts: [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)] },
  ];
}

const pts = (p: Pt[]) => p.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');

/* Local coordinate frames on a face, so details can be drawn flat and land in perspective. */
const frontM = (x0: number, y: number, z1: number) => {
  const [ox, oy] = P(x0, y, z1);
  return `matrix(${COS * K} ${SIN * K} 0 ${K} ${ox} ${oy})`;
};
const topM = (x0: number, y0: number, z: number) => {
  const [ox, oy] = P(x0, y0, z);
  return `matrix(${COS * K} ${SIN * K} ${-COS * K} ${SIN * K} ${ox} ${oy})`;
};
const rightM = (x: number, y0: number, z1: number) => {
  const [ox, oy] = P(x, y0, z1);
  return `matrix(${-COS * K} ${SIN * K} 0 ${K} ${ox} ${oy})`;
};

type Prim = {
  key: string;
  id?: string;
  box?: Box;
  color?: string;
  topColor?: string;
  opacity?: number;
  /** Extra drawing (details, lines) for each layer, after the faces. */
  draw?: (L: Layer) => ReactNode;
  /** Extra points (screen) that belong to the object's clickable area. */
  hull?: Pt[];
  /** SVG transform for the drawing only (the car's tilt); hit areas stay put. */
  tf?: string;
};

const ns = { vectorEffect: 'non-scaling-stroke' } as const;
const inkFor = (L: Layer) => (L === 'render' ? 'rgba(22,24,27,0.8)' : INK);

/** Per-object motion values (0–1) that the drawing reads. */
type Fx = { screen: number; map: number; keys: number; carTilt: number; power?: number; cal?: string; time?: string };
const FX_REST: Fx = { screen: 1, map: 0, keys: 0, carTilt: 0 };
const k01 = (v: number) => Math.min(1, Math.max(0, v));

function buildScene(open: { top: number; bottom: number; low: number }, lamp: number, carX = CAR_START, fx: Fx = FX_REST): Prim[] {
  const out: Prim[] = [];
  const add = (p: Prim) => out.push(p);

  // Floor plate with a soft shadow under the desk.
  add({
    key: 'floor',
    draw: (L) => (
      <g>
        <polygon
          points={pts([P(-12, -14, 0), P(186, -14, 0), P(186, 104, 0), P(-12, 104, 0)])}
          fill={L === 'render' ? '#e2dcd1' : 'none'}
          stroke={L === 'line' ? 'rgba(22,24,27,0.35)' : 'none'}
          strokeDasharray="5 6"
          strokeWidth={1}
        />
        {L !== 'line' && <polygon points={pts([P(2, 4, 0), P(162, 4, 0), P(166, 86, 0), P(4, 86, 0)])} fill="rgba(22,24,27,0.07)" />}
      </g>
    ),
  });

  // Lead map: a pinboard on a steel stand behind the desk.
  add({ key: 'map-leg-1', id: 'map', box: [110, 112, -18, -16, 0, 86], color: STEEL });
  add({ key: 'map-leg-2', id: 'map', box: [170, 172, -18, -16, 0, 86], color: STEEL });
  add({
    key: 'map',
    id: 'map',
    box: [104, 178, -16, -13, 84, 138],
    color: STEEL,
    draw: (L) => (
      <g transform={frontM(104, -13, 138)}>
        <rect x={2} y={2} width={70} height={50} fill={L === 'render' ? '#f3f0ea' : L === 'shade' ? 'rgba(255,255,255,0.0)' : PAPER} stroke={inkFor(L)} strokeWidth={1} {...ns} />
        <text x={5} y={8} fontSize={3.4} fill={inkFor(L)} style={{ fontFamily: 'var(--font-mono)' }}>
          LEAD MAP
        </text>
        <line x1={37} y1={11} x2={37} y2={49} stroke={inkFor(L)} strokeDasharray="2 2" strokeWidth={0.8} {...ns} />
        <line x1={6} y1={30} x2={68} y2={30} stroke={inkFor(L)} strokeDasharray="2 2" strokeWidth={0.8} {...ns} />
        {[
          [12, 16], [20, 22], [16, 38], [27, 44], [44, 36], [52, 42], [60, 40], [43, 16], [51, 20], [58, 14], [64, 24], [47, 25],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={1.2 + 1.1 * easeOut(fx.map * 1.6 - i * 0.05)}
            fill={L === 'line' ? (fx.map > 0.5 && x > 37 && y < 30 ? INK : PAPER) : x > 37 && y < 30 ? OXIDE : 'rgba(22,24,27,0.6)'}
            stroke={L === 'line' ? INK : 'none'}
            strokeWidth={0.8}
            {...ns}
          />
        ))}
      </g>
    ),
  });

  // Desk: steel legs on the right, an oak drawer pedestal on the left, a travertine top.
  add({ key: 'leg-back', box: [152, 156, 4, 8, 0, 73], color: OAK });
  add({ key: 'rail', box: [152, 156, 8, 72, 68, 73], color: OAK });
  add({ key: 'leg-front', box: [152, 156, 72, 76, 0, 73], color: OAK });
  add({ key: 'leg-left', box: [4, 8, 72, 76, 0, 26], color: OAK });
  add({
    key: 'pedestal',
    box: [4, 52, 28, 76, 26, 72],
    color: OAK,
    draw: (L) => (
      <g transform={frontM(4, 76, 72)}>
        {/* Dark openings behind drawers that are pulled out. */}
        {open.top > 0.02 && <rect x={4} y={2} width={42} height={12} fill={L === 'line' ? INK : 'rgba(22,24,27,0.75)'} opacity={L === 'line' ? 0.85 : 1} />}
        {open.bottom > 0.02 && <rect x={4} y={16} width={42} height={12} fill={L === 'line' ? INK : 'rgba(22,24,27,0.75)'} opacity={L === 'line' ? 0.85 : 1} />}
        {open.low > 0.02 && <rect x={4} y={31} width={42} height={12} fill={L === 'line' ? INK : 'rgba(22,24,27,0.75)'} opacity={L === 'line' ? 0.85 : 1} />}
      </g>
    ),
  });
  add({ key: 'slab', box: [0, 160, 0, 80, 73.4, 76], color: STONE });

  // Drawers: a thin front when closed; pulled out, the outside part of the box and its file.
  type Item = { key: string; id?: string; box: Box; color: string; text?: string };
  const drawer = (id: 'drawer-top' | 'drawer-bottom' | 'drawer-low', z0: number, z1: number, o: number, label: string, items: Item[]) => {
    const d = o * 32;
    const y1 = 77.5 + d;
    add({
      key: id,
      id,
      box: [7, 52, 76, y1, z0, z1],
      color: OAK_LIGHT,
      topColor: d > 1 ? '#8f7a5c' : undefined,
      draw: (L) => (
        <g transform={frontM(7, y1, z1)}>
          <line x1={16} y1={3.4} x2={29} y2={3.4} stroke={L === 'render' ? STEEL : INK} strokeWidth={2.2} strokeLinecap="round" {...ns} />
          <rect x={17} y={7} width={11} height={4} fill={L === 'render' ? SHEET : PAPER} stroke={inkFor(L)} strokeWidth={0.8} {...ns} />
          <text x={22.5} y={9.8} fontSize={2.2} textAnchor="middle" fill={inkFor(L)} style={{ fontFamily: 'var(--font-mono)' }}>
            {label}
          </text>
        </g>
      ),
    });
    if (o <= 0.55) return;
    const f = Math.min(1, (o - 0.55) / 0.35);
    items.forEach(({ key, id: itemId, box: [a, b, c, e, h0, h1], color, text }) =>
      add({
        key,
        id: itemId,
        box: [a, b, c, e, z1 + h0, z1 + h1],
        color,
        opacity: f,
        draw: text
          ? (L) => (
              <g transform={topM(a, c, z1 + h1)}>
                <rect x={2} y={4} width={text.length * 2 + 3} height={5} fill={L === 'render' ? SHEET : PAPER} stroke={inkFor(L)} strokeWidth={0.8} {...ns} />
                <text x={3.5} y={7.6} fontSize={3} fill={INK} style={{ fontFamily: 'var(--font-mono)' }}>
                  {text}
                </text>
              </g>
            )
          : undefined,
      }),
    );
  };
  // Top: what goes into a bid. Middle: what belongs to clients. Bottom: books, notes and pens.
  drawer('drawer-top', 57.8, 73, open.top, 'BIDS', [
    { key: 'cv', id: 'cv', box: [10.5, 29, 82, 106, 0.4, 2.6], color: OXIDE, text: 'CV' },
    { key: 'folio', id: 'folio', box: [31, 49.5, 82, 106, 0.4, 2], color: '#24473a', text: 'PROPOSAL' },
  ]);
  drawer('drawer-bottom', 42, 57.4, open.bottom, 'CLIENTS', [
    ...['#2f5d47', STEEL, '#b9ab95'].map((c, i): Item => ({ key: `case-${i}`, id: 'casefiles', box: [10 + i, 28 + i, 84 - i, 106 - i, 0.4 + i * 1.6, 2 + i * 1.6], color: c, text: i === 2 ? 'CASES' : undefined })),
    { key: 'card', id: 'card', box: [35, 47, 86, 89, 0.4, 8], color: SHEET },
    { key: 'card-box', id: 'card', box: [34, 48, 94, 104, 0.4, 4], color: '#d8cfbf' },
  ]);
  drawer('drawer-low', 26.4, 41.7, open.low, 'NOTES', [
    ...['#1f5a43', STEEL, '#b9ab95'].map((c, i): Item => ({ key: `book-${i}`, id: 'books', box: [10 + i, 29 - i, 82 + i, 95 - i, 0.4 + i * 2.6, 3 + i * 2.6], color: c })),
    { key: 'notebook', id: 'notebook', box: [32, 49, 82, 97, 0.4, 2], color: '#24272b' },
    { key: 'notes-pad', box: [11, 18, 98.5, 105.5, 0.4, 2.2], color: '#d9c27a' },
    { key: 'pen', box: [29, 41, 101, 102.4, 0.4, 1.6], color: OXIDE },
  ]);

  // On the desk, back to front.
  add({
    key: 'calendar',
    id: 'calendar',
    box: [9, 33, 18, 28, 76, 85],
    color: SHEET,
    draw: (L) => (
      <g transform={frontM(9, 28, 85)}>
        <text x={2} y={4.4} fontSize={3} fill={inkFor(L)} style={{ fontFamily: 'var(--font-mono)' }}>
          {fx.cal ?? '15 AUG'}
        </text>
        {fx.time && (
          <text x={2} y={7.6} fontSize={2.4} fill={inkFor(L)} style={{ fontFamily: 'var(--font-mono)' }}>
            {fx.time}
          </text>
        )}
      </g>
    ),
  });
  add({ key: 'mon-base', id: 'monitor', box: [53, 86, 11, 22, 76, 77.5], color: STEEL });
  add({ key: 'mon-neck', id: 'monitor', box: [66, 74, 13, 16, 77.5, 84], color: STEEL });
  add({
    key: 'monitor',
    id: 'monitor',
    box: [39, 101, 18.5, 20, SCREEN_Z0 - 1, SCREEN_Z0 + 35],
    color: '#24272b',
    draw: (L) => screenArt(L, fx.screen, fx.power ?? 1),
  });
  add({
    key: 'keyboard',
    id: 'keyboard',
    box: [50, 96, 40, 56, 76, 79],
    color: '#d9d4cb',
    draw: (L) => (
      <g transform={topM(50, 41, 79)}>
        {[0, 1, 2, 3].map((r) => (
          <line key={r} x1={2} y1={2.2 + r * 2.6 + fx.keys * 0.35} x2={44} y2={2.2 + r * 2.6 + fx.keys * 0.35} stroke={fx.keys > 0.5 && L !== 'line' ? OXIDE : inkFor(L)} strokeDasharray="1.6 0.9" strokeWidth={1.4} opacity={0.55 + 0.35 * fx.keys} {...ns} />
        ))}
      </g>
    ),
  });
  // Phone leaning on its stand (contact).
  const phonePts = [P(110.15, 39.6, 94.2), P(117.85, 39.6, 94.2), P(117.85, 47.5, 79.9), P(110.15, 47.5, 79.9)];
  add({ key: 'phone-stand', id: 'phone', box: [110.6, 117.4, 38.3, 48.3, 76, 76.4], color: '#c4c7c9' });
  add({
    key: 'phone',
    id: 'phone',
    hull: phonePts,
    draw: (L) => (
      <>
        <polyline points={pts([P(114, 38.6, 76.4), P(114, 43, 85.8), P(114, 47.3, 79.4)])} fill="none" stroke={inkFor(L)} strokeWidth={1.6} />
        <polygon points={pts(phonePts)} fill={L === 'line' ? PAPER : '#141715'} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      </>
    ),
  });
  // Pipeline papers under the lamp: two printed sheets, slightly offset.
  add({ key: 'paper-1', id: 'papers', box: [127, 149, 27, 45, 76, 76.6], color: '#efeae1' });
  add({
    key: 'paper-2',
    id: 'papers',
    box: [130, 152, 30, 48, 76.6, 77.2],
    color: SHEET,
    draw: (L) => (
      <g transform={topM(130, 30, 77.2)}>
        <text x={2} y={4} fontSize={2.6} fill={L === 'line' ? INK : OXIDE} style={{ fontFamily: 'var(--font-mono)' }}>
          PIPELINE
        </text>
        {[7, 9.5, 12, 14.5].map((y, i) => (
          <line key={y} x1={2} y1={y} x2={i % 2 ? 15 : 19} y2={y} stroke={inkFor(L)} strokeWidth={0.8} opacity={0.6} {...ns} />
        ))}
      </g>
    ),
  });

  // Toy car on the front of the desk (drag it along x).
  const cx = Math.min(CAR_MAX, Math.max(CAR_MIN, carX));
  // The car pitches a little with its speed (lag between where it is and where it is going).
  const [pvx, pvy] = P(cx + 7, 67.5, 77.6);
  const carTf = fx.carTilt ? `rotate(${fx.carTilt.toFixed(2)} ${pvx.toFixed(1)} ${pvy.toFixed(1)})` : undefined;
  // The car is a flat isometric projection of a 3D model (see CAR_CREDIT), placed by its rear corner on the desk top.
  const [ox, oy] = P(cx, 64.5, 77.6);
  add({
    key: 'car',
    id: 'car',
    tf: carTf,
    // A larger invisible touch area around the small car.
    hull: [P(cx - 4, 59, 77), P(cx + 18, 59, 77), P(cx + 18, 77, 77), P(cx - 4, 77, 77), P(cx + 7, 68, 92)],
    draw: (L) => (
      <g transform={`translate(${ox.toFixed(2)} ${oy.toFixed(2)})`}>
        {L === 'render' ? (
          <>
            {CAR_FILLS.map((f) => (
              <path key={f.c} d={f.d} fill={f.c} stroke={f.c} strokeWidth={0.35} strokeLinejoin="round" />
            ))}
            <path d={CAR_LINES} fill="none" stroke="rgba(22,24,27,0.35)" strokeWidth={0.3} strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d={CAR_SILHOUETTE} fill={PAPER} stroke={PAPER} strokeWidth={0.4} strokeLinejoin="round" />
            <path d={CAR_LINES} fill="none" stroke={INK} strokeWidth={0.55} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </g>
    ),
  });

  // Desk lamp: a banker's lamp, base, stem and green shade; the warm cone when it is on.
  const arm: [number, number, number][] = [
    [139, 14, 78],
    [139, 14, 103],
    [139, 22, 106],
  ];
  const armPts = arm.map((a) => P(...a));
  add({ key: 'lamp-base', id: 'lamp', box: [133, 145, 8, 20, 76, 78], color: '#b08d4a' });
  add({
    key: 'lamp-arm',
    id: 'lamp',
    hull: armPts,
    draw: (L) => <polyline points={pts(armPts)} fill="none" stroke={L === 'render' ? STEEL : INK} strokeWidth={L === 'line' ? 1.6 : 3} strokeLinejoin="round" />,
  });
  add({ key: 'lamp-head', id: 'lamp', box: [125.5, 152.5, 17, 27, 101, 106], color: '#1f6a4c' });
  if (lamp > 0.01) {
    const a = P(125.5, 27, 101), b = P(152.5, 27, 101), c = P(104, 60, 76), d = P(156, 60, 76), g = P(126, 44, 76);
    add({
      key: 'lamp-light',
      draw: (L) =>
        L === 'line' ? (
          <polygon points={pts([a, b, d, c])} fill="none" stroke={INK} strokeDasharray="3 4" strokeWidth={0.9} opacity={lamp} />
        ) : (
          <g opacity={lamp} style={{ mixBlendMode: 'multiply' }}>
            <polygon points={pts([a, b, d, c])} fill="url(#lamp-cone)" />
            <ellipse cx={g[0]} cy={g[1]} rx={88} ry={46} fill="url(#lamp-pool)" />
          </g>
        ),
    });
  }
  return out;
}

/** The monitor's screen (drawn as SVG over the 3D scene too, so it stays sharp when the view zooms in). */
function screenArt(L: Layer, screen: number, power: number, marker = true, tab: string | null = null) {
  return (
        <g transform={frontM(38, 20, SCREEN_Z0 + 36)} data-screen-art="">
          <rect data-screen={marker ? '' : undefined} x={2} y={2} width={60} height={34} fill={L === 'render' ? '#f9f7f2' : PAPER} stroke={inkFor(L)} strokeWidth={1} {...ns} />
          <text x={5} y={7.6} fontSize={3.6} fill={inkFor(L)} style={{ fontFamily: 'var(--font-display)' }}>
            Dealflow OS
          </text>
          {SCREEN_TABS.map((t) => (
            <g key={t.app}>
              <rect x={t.x + 2} y={10} width={t.w - 0.6} height={3.8} fill={tab === t.app ? OXIDE : 'none'} stroke={inkFor(L)} strokeWidth={0.6} {...ns} />
              <text x={t.x + 3} y={12.55} fontSize={1.75} fill={tab === t.app ? '#f9f7f2' : inkFor(L)} style={{ fontFamily: 'var(--font-mono)' }}>
                {t.label}
              </text>
            </g>
          ))}
          {[7, 5, 8, 1, 7, 4, 8, 4, 7, 8].map((b, i) => (
            // Bars = daily bids in the report; they rise one after another.
            <rect key={i} x={6 + i * 5} y={32 - b * 1.5 * easeOut(screen * 1.7 - i * 0.07)} width={2.4} height={Math.max(0.01, b * 1.5 * easeOut(screen * 1.7 - i * 0.07))} fill={L === 'line' ? PAPER : '#2a2d31'} stroke={L === 'line' ? INK : 'none'} strokeWidth={0.8} {...ns} />
          ))}
          <polyline
            points={[13, 21, 18, 20, 23, 6, 24, 18, 10, 10].map((v, i) => `${7.2 + i * 5},${32 - v * 0.66}`).join(' ')}
            fill="none"
            stroke={L === 'line' ? INK : '#5e9479'}
            strokeWidth={1.4}
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - k01((screen - 0.3) / 0.7)}
            {...ns}
          />
        {power < 1 && (
            // Power-on: the dark screen, a bright line that opens to the full picture, then the content.
            <g pointerEvents="none">
              <rect x={2} y={2} width={60} height={34} fill="#111214" opacity={power < 0.5 ? 1 : 0} />
              <rect x={2} y={19 - 17 * k01((power - 0.12) / 0.38)} width={60} height={Math.max(0.4, 34 * k01((power - 0.12) / 0.38))} fill="#f9f7f2" opacity={power < 0.12 ? power / 0.12 : power < 0.5 ? 1 : 1 - (power - 0.5) / 0.5} />
            </g>
          )}
        </g>
    );
}

function hullOf(points: Pt[]): Pt[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Pt[] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

const FACE_TONE: Record<Kind, number> = { top: 0, front: 0.1, right: 0.24 };
const SHADE_ALPHA: Record<Kind, number> = { top: 0.035, front: 0.11, right: 0.2 };

/** Entrance: each part drops in and fades up, back to front (index order). */
function enter(i: number, n: number, intro: number) {
  if (intro >= 1) return { o: 1, y: 0 };
  const k = easeOut((intro - (i / n) * 0.62) / 0.38);
  return { o: k, y: (1 - k) * -14 };
}

function LayerArt({ prims, L, hatch, intro, lift }: { prims: Prim[]; L: Layer; hatch: string; intro: number; lift: string | null }) {
  return (
    <>
      {prims.map((p, i) => {
        const e = enter(i, prims.length, intro);
        const up = !!p.id && p.id === lift;
        return (
        <g key={p.key} opacity={(p.opacity ?? 1) * e.o} transform={e.y ? `translate(0 ${e.y.toFixed(2)})` : undefined}>
        <g data-lift={p.id} className="motion-safe:transition-transform motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(.2,.8,.2,1)]" style={{ transform: up ? 'translateY(-5px)' : 'none' }}>
        <g transform={p.tf}>
          {p.box &&
            faces(p.box).map((f) => {
              const color = f.kind === 'top' && p.topColor ? p.topColor : p.color ?? PAPER;
              if (L === 'line') return <polygon key={f.kind} points={pts(f.pts)} fill={PAPER} stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />;
              if (L === 'shade')
                return (
                  <g key={f.kind}>
                    <polygon points={pts(f.pts)} fill={`rgba(22,24,27,${f.kind === 'top' && p.topColor ? 0.3 : SHADE_ALPHA[f.kind]})`} />
                    {f.kind === 'right' && <polygon points={pts(f.pts)} fill={`url(#${hatch})`} />}
                  </g>
                );
              return <polygon key={f.kind} points={pts(f.pts)} fill={shade(color, FACE_TONE[f.kind])} stroke="rgba(22,24,27,0.5)" strokeWidth={0.7} strokeLinejoin="round" />;
            })}
          {p.draw?.(L)}
        </g>
        </g>
        </g>
        );
      })}
    </>
  );
}

/* Callouts: dot on the object, dashed leader, mono label (pointer decoration; the buttons carry the names). */
const CALLOUTS: { id: string; letter: string; text: string; at: [number, number, number]; dx: number; dy: number; side: 'l' | 'r' }[] = [
  { id: 'monitor', letter: 'A', text: 'Monitor · open the computer', at: [52, 20, 116], dx: -150, dy: -70, side: 'l' },
  { id: 'lamp', letter: 'B', text: 'Lamp · switch on', at: [150, 24, 105], dx: 90, dy: -80, side: 'r' },
  { id: 'calendar', letter: 'C', text: 'Calendar · the report', at: [12, 27, 82], dx: -110, dy: -60, side: 'l' },
  { id: 'drawer-top', letter: 'D', text: 'Drawers · bids, clients, notes', at: [8, 78, 66], dx: -90, dy: 90, side: 'l' },
];

export type IsoDeskProps = {
  progress: number;
  /** Drawing stage from the scroll position: 0 line, 1 mosaic, 2 render. */
  stage: number;
  openTop: number;
  openBottom: number;
  openLow: number;
  lamp: number;
  lampOn: boolean;
  drawer: string | null;
  active: string | null;
  onActive: (id: string | null) => void;
  onActivate: (obj: DeskObject, el: Element | null) => void;
  /** Text for the live region (calendar date, screen power, lamp shade). */
  onAnnounce?: (text: string) => void;
  carX: number;
  /** Where the car is heading (carX glides toward it). */
  carGoal: number;
  onCarMove: (x: number) => void;
  /** 0 → 1 staggered entrance of the drawing. */
  intro: number;
  /** Changes each time a desk key is pressed, so the keyboard dips. */
  keyPulse: number;
  /** A physical key went down or up (pressed on the 3D keyboard too). */
  keyEvent?: { key: string; down: boolean; n: number } | null;
  /** Desk object whose content is open (its cover, sheet or screen stays open meanwhile). */
  openView?: string | null;
  /** How much the page is magnifying the drawing (the zoom into the monitor), for a sharper canvas. */
  zoomScale?: number;
  /** The 3D toy car's controls once the scene is up (null without WebGL: the drawn car keeps its lane). */
  onCar?: (api: CarApi | null) => void;
};

/** One-word verb the desk's custom cursor shows over each kind of object. */
const CURSOR_VERB: Record<string, string> = { car: 'Drag', lamp: 'Switch', keys: 'Press', books: 'Read', papers: 'Read', notes: 'Write' };

export function IsoDesk({ progress, stage, openTop, openBottom, openLow, lamp, lampOn, onAnnounce, drawer, active, onActive, onActivate: onActivateProp, carX, carGoal, onCarMove, intro, keyPulse, keyEvent = null, openView = null, zoomScale = 1, onCar }: IsoDeskProps) {
  const uid = useId().replace(/:/g, '');
  const hatch = `hatch-${uid}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x0: number; y0: number; car0: number; moved: boolean; id: number; v: number; t: number; last: number; mid?: { x: number; y: number } } | null>(null);
  const [dragging, setDragging] = useState(false);
  // Read after mount so the server and first client render agree.
  const [rm, setRm] = useState(false);
  useEffect(() => setRm(prefersReduced()), []);

  // The 3D scene (Three.js) when WebGL is available; otherwise the SVG drawing below is the desk.
  const hostRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<Desk3D | null>(null);
  const [gl, setGl] = useState<Desk3D | null>(null);
  const [hulls3d, setHulls3d] = useState<Map<string, Pt[]> | null>(null);
  const hullKey = useRef('');
  useEffect(() => {
    const host = hostRef.current;
    // Tells the opening screen that the desk is ready (or that the drawing stays as the desk).
    const ready = () => {
      document.documentElement.dataset.desk = 'ready';
      window.dispatchEvent(new Event('mf:desk'));
    };
    if (!host || !webglOk()) return ready();
    let d: Desk3D | null = null;
    let dead = false;
    // Three.js loads on its own, after the page.
    import('./desk3d').then(async ({ createDesk3D, loadDeskSet }) => {
    // The models load first; until they are in (or if they fail) the drawing below is the desk.
    const set = await loadDeskSet();
    if (dead) return;
    try {
      d = createDesk3D(host, {
        set,
        reduced: prefersReduced(),
        onHulls: () => {
          const h = glRef.current?.hulls();
          if (!h) return;
          let k = '';
          h.forEach((v, id) => (k += id + v.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ')));
          if (k !== hullKey.current) {
            hullKey.current = k;
            setHulls3d(new Map(h));
          }
        },
      });
      await d.warmUp();
      if (dead) return;
    } catch {
      d = null;
    }
    glRef.current = d;
    setGl(d);
    }).catch(() => {}).finally(() => !dead && ready());
    return () => {
      dead = true;
      d?.dispose();
      glRef.current = null;
    };
  }, []);
  // The 3D car: its controls go to the page; its state drives the lane overlay here.
  const [carS, setCarS] = useState<CarStatus | null>(null);
  useEffect(() => {
    onCar?.(gl?.car ?? null);
    if (!gl) return;
    return gl.car.subscribe(setCarS);
  }, [gl]); // eslint-disable-line react-hooks/exhaustive-deps
  // Scrolling down drives the 3D car from A along the lane to B (by the time the drawing is in colour);
  // scrolling back up drives it back. Not with reduced motion: there it stays parked until it is driven.
  useEffect(() => {
    if (gl && !prefersReduced()) gl.car.scroll(Math.min(1, Math.max(0, progress / CAR_DRIVE_END)));
  }, [gl, progress]);
  // Part of an object under the pointer (a key, a book, a date, a pipeline stage).
  const [pick, setPick] = useState<{ id: string; part?: string } | null>(null);
  const onPick = (e: PointerEvent<HTMLDivElement>) => {
    if (!gl || e.pointerType === 'touch') return;
    const p = gl.pick(e.clientX, e.clientY);
    setPick((q) => (q?.id === p?.id && q?.part === p?.part ? q : p));
  };
  const heldKey = useRef<string | null>(null);
  // Screen power-on when the monitor is selected; the computer opens once the picture is up.
  const [power, setPower] = useState(1);
  const powerRaf = useRef(0);
  // The calendar shows today in the visitor's time zone, worked out again at each new minute (and when the tab comes
  // back into view, as hidden tabs hold their timers back). Read after mount, so the server and client agree.
  const [live, setLive] = useState<LiveDate | null>(null);
  useEffect(() => {
    const zone = visitorZone();
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const now = new Date();
      const next = liveDate(now, zone);
      setLive((v) => (v && v.label === next.label ? v : next));
      t = setTimeout(tick, msToNextMinute(now));
    };
    tick();
    const back = () => {
      if (document.hidden) return;
      clearTimeout(t);
      tick();
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  // Turned by a visitor (to browse the report days), it goes back to today 10 s after the last turn or when it loses focus.
  const [browse, setBrowse] = useState<CalDate | null>(null);
  const browseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(browseTimer.current), []);
  const today: CalDate = live ? { y: live.y, m: live.m, d: live.d } : CAL_START;
  const cal = browse ?? today;
  const toToday = () => {
    clearTimeout(browseTimer.current);
    setBrowse(null);
  };
  const turnCal = (by: { d?: number; m?: number }) => {
    const next = stepDate(cal, by);
    setBrowse(next);
    clearTimeout(browseTimer.current);
    browseTimer.current = setTimeout(toToday, 10000);
    onAnnounce?.(`${dateText(next)} · back to today after 10 seconds`);
  };
  const calLabel = live && !browse ? live.label : dateText(cal);
  const [tilt, setTilt] = useState(0);
  const lampDrag = useRef<{ y: number; t0: number; moved: boolean } | null>(null);
  /** Fade the picture in or out with the power button. */
  const setPowerTo = (to: 0 | 1, done?: () => void) => {
    cancelAnimationFrame(powerRaf.current);
    if (rm) {
      setPower(to);
      done?.();
      return;
    }
    const t0 = performance.now();
    const run = (t: number) => {
      const k = Math.min(1, (t - t0) / 520);
      setPower(to ? k : 1 - k);
      if (k < 1) powerRaf.current = requestAnimationFrame(run);
      else done?.();
    };
    powerRaf.current = requestAnimationFrame(run);
  };
  /** A click on a part of an object that does its own thing; returns true when handled. */
  const onPart = (o: DeskObject, e: { clientX: number; clientY: number; currentTarget: Element }): boolean => {
    // Picked again here, so it also works for touch (which has no hover).
    const p = gl?.pick(e.clientX, e.clientY);
    const part = p?.id === o.id ? p.part : undefined;
    if (!part) return false;
    if (o.id === 'calendar' && (part === 'day' || part === 'month')) {
      turnCal(part === 'day' ? { d: 1 } : { m: 1 });
      return true;
    }
    if (o.id === 'monitor' && part === 'power') {
      const on = power < 0.5;
      setPowerTo(on ? 1 : 0);
      onAnnounce?.(`Monitor ${on ? 'on' : 'off'}.`);
      return true;
    }
    if (o.id === 'monitor' && power > 0.5) {
      onActivateProp({ ...o, target: part as DeskObject['target'] }, e.currentTarget);
      return true;
    }
    return false;
  };
  const onActivate = (o: DeskObject, el: Element | null) => {
    if (o.id === 'monitor' && !rm) {
      cancelAnimationFrame(powerRaf.current);
      const t0 = performance.now();
      const run = (t: number) => {
        const k = Math.min(1, (t - t0) / 520);
        setPower(k);
        if (k < 1) powerRaf.current = requestAnimationFrame(run);
      };
      powerRaf.current = requestAnimationFrame(run);
      setTimeout(() => onActivateProp(o, el), 420);
      return;
    }
    onActivateProp(o, el);
  };
  useEffect(() => () => cancelAnimationFrame(powerRaf.current), []);
  // Physical keys press the matching key on the desk keyboard.
  useEffect(() => {
    if (keyEvent) gl?.key(keyEvent.key, keyEvent.down);
  }, [keyEvent, gl]);

  // Object responses: the screen's chart builds as the render arrives and replays softly on hover;
  // the lead map's points swell on hover; the keyboard dips on hover and on each desk key.
  const flash = useFlash(keyPulse);
  // Transition phase between stages: 0 line · 0–1 mosaic tiles appear · 1 full mosaic · 1–2 blocks shrink · 2 render.
  // It runs on time (not scroll) once the scroll crosses a stage threshold, and runs back the same way.
  const [phi, setPhi] = useState(0);
  const phiRef = useRef(0);
  const imgRef = useRef<CanvasImageSource | null>(null);
  const gridRef = useRef<MosaicGrid | null>(null);
  const [snapV, setSnapV] = useState(0);
  const snapping = useRef(false);
  const takeSnap = useCallback(async () => {
    const svg = svgRef.current;
    if (!svg || snapping.current) return;
    snapping.current = true;
    let img: CanvasImageSource | null = null;
    const d = glRef.current;
    if (d) {
      // The 3D render, with the SVG screen drawn on top.
      img = d.snapshot();
    } else img = await snapshotRender(svg);
    snapping.current = false;
    if (img) {
      imgRef.current = img;
      gridRef.current = null;
      setSnapV((v) => v + 1);
    }
  }, []);
  useEffect(() => {
    const target = stage;
    if (rm) {
      phiRef.current = target;
      setPhi(target);
      return;
    }
    let raf = 0;
    let last = performance.now();
    let waiting = false;
    const step = (t: number) => {
      const dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
      last = t;
      let p = phiRef.current;
      if (p === target) return;
      // Leaving the line or the render needs a fresh snapshot of the colour layer first.
      if ((p === 0 || p === 2) && !imgRef.current) {
        if (!waiting) {
          waiting = true;
          takeSnap().then(() => {
            waiting = false;
            last = performance.now();
            raf = requestAnimationFrame(step);
          });
        }
        return;
      }
      const up = target > p;
      const inTiles = p < 1 || (p === 1 && !up);
      const rate = inTiles ? (up ? 1 / 0.6 : 1 / 0.3) : 1 / 0.22;
      p = up ? Math.min(target, p + rate * dt) : Math.max(target, p - rate * dt);
      // Stop exactly on the full mosaic before carrying on, so both halves play in order.
      if ((phiRef.current < 1 && p > 1) || (phiRef.current > 1 && p < 1)) p = 1;
      phiRef.current = p;
      setPhi(p);
      if (p !== target) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [stage, rm, takeSnap]);
  // At rest on the line or the render, the next transition takes a new snapshot (the scene may have changed).
  useEffect(() => {
    if (phi === 0 || phi === 2) imgRef.current = null;
  }, [phi === 0 || phi === 2]); // eslint-disable-line react-hooks/exhaustive-deps
  const mosaicOn = phi > 0 && phi < 2;
  const screenIn = phi >= 2 ? k01((progress - 0.45) / 0.12) : 0;
  const screenHover = useTween(active === 'monitor' ? 1 : 0, 520);
  const fx: Fx = {
    screen: Math.min(screenIn, 1 - 0.35 * Math.sin(Math.PI * screenHover) * (active === 'monitor' ? 1 : 0)),
    map: useTween(active === 'map' ? 1 : 0, 480),
    keys: useTween(active === 'keyboard' || flash ? 1 : 0, 140),
    carTilt: 0,
    power,
    cal: `${cal.d} ${monthShort(cal.m)}`,
    time: live && !browse ? `${live.time} ${live.abbr}` : undefined,
  };
  const prims = useMemo(() => buildScene({ top: openTop, bottom: openBottom, low: openLow }, lamp, carX, fx), [openTop, openBottom, openLow, lamp, carX, fx.screen, fx.map, fx.keys, fx.carTilt, power, fx.cal, fx.time]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pointer depth: the drawing leans a few pixels with the pointer (fine pointers only, not with reduced motion).
  const artRef = useRef<SVGGElement>(null);
  const callRef = useRef<SVGGElement>(null);
  const callRef2 = useRef<SVGGElement>(null);
  useEffect(() => {
    if (prefersReduced() || !window.matchMedia('(pointer: fine)').matches) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      artRef.current?.setAttribute('transform', `translate(${(x * 7).toFixed(2)} ${(y * 5).toFixed(2)})`);
      const sc = glRef.current?.scale();
      if (sc && hostRef.current) hostRef.current.style.transform = `translate(${(x * 7 * sc).toFixed(2)}px, ${(y * 5 * sc).toFixed(2)}px)`;
      callRef.current?.setAttribute('transform', `translate(${(x * 12).toFixed(2)} ${(y * 8).toFixed(2)})`);
      callRef2.current?.setAttribute('transform', `translate(${(x * 12).toFixed(2)} ${(y * 8).toFixed(2)})`);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: globalThis.PointerEvent) => {
      const r = svgRef.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) return;
      tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  const { viewBox, hulls: hullsSvg } = useMemo(() => {
    const all: Pt[] = [];
    const byId = new Map<string, Pt[]>();
    prims.forEach((p) => {
      const ps: Pt[] = [...(p.box ? faces(p.box).flatMap((f) => f.pts) : []), ...(p.hull ?? [])];
      all.push(...ps);
      if (p.id) byId.set(p.id, [...(byId.get(p.id) ?? []), ...ps]);
    });
    // Fixed frame (independent of drawer/lamp state) so the drawing never jumps.
    const frame = buildScene({ top: 1, bottom: 1, low: 1 }, 1).flatMap((p) => (p.box ? faces(p.box).flatMap((f) => f.pts) : []));
    // Callout labels must fit inside the frame too.
    const labels: Pt[] = CALLOUTS.flatMap((c) => {
      const [ax, ay] = P(...c.at);
      const lx = ax + c.dx, ly = ay + c.dy, w = c.text.length * 6.9 + 34;
      const bx = c.side === 'l' ? lx - w : lx;
      return [[bx, ly - 12], [bx + w, ly + 12]] as Pt[];
    });
    const xs = [...frame, ...all, ...labels].map((q) => q[0]);
    const ys = [...frame, ...all, ...labels].map((q) => q[1]);
    const minX = Math.min(...xs) - 16, maxX = Math.max(...xs) + 16, minY = Math.min(...ys) - 16, maxY = Math.max(...ys) + 16;
    const hulls = new Map<string, Pt[]>();
    byId.forEach((v, k) => hulls.set(k, hullOf(v)));
    return { viewBox: [minX, minY, maxX - minX, maxY - minY] as const, hulls };
  }, [prims]);
  const hulls = gl && hulls3d ? hulls3d : hullsSvg;

  // Keep the 3D scene in step with the page. Once the colour render is in, scrolling on turns the view into 3D.
  const view3d = phi >= 2 ? smoothstep(0.48, 0.64, progress) : 0;
  const hoverId = dragging ? 'car' : active;
  const partNow = pick && pick.id === hoverId ? pick.part ?? null : null;
  useEffect(() => {
    gl?.setView(viewBox);
  }, [gl, viewBox]);
  useEffect(() => {
    gl?.set({ openTop, openBottom, openLow, lampTilt: tilt, calY: cal.y, calM: cal.m, calD: cal.d, calTime: live && !browse ? live.time : null, calZone: live?.abbr ?? '', lamp, hover: hoverId, part: partNow, open: openView, intro, dragging, view3d });
    gl?.setScreen(fx.screen, power);
    gl?.setBoost(zoomScale);
  });
  useEffect(() => {
    gl?.setMode(phi >= 2 ? 'render' : 'line');
  }, [gl, phi >= 2]); // eslint-disable-line react-hooks/exhaustive-deps

  const [vx, vy, vw, vh] = viewBox;
  const camRef = useRef<SVGGElement>(null);
  const peekId = dragging ? 'car' : active;

  // Draw the mosaic for the current phase.
  const cvRef = useRef<HTMLCanvasElement>(null);
  const mosaicDrawn = useRef(false);
  useEffect(() => {
    const cv = cvRef.current, svg = svgRef.current, img = imgRef.current;
    if (!cv || !svg) return;
    if (!mosaicOn || !img) {
      // Its context is only made once there is a mosaic to draw: making it on load holds the page up for a second.
      if (mosaicDrawn.current) cv.getContext('2d')?.clearRect(0, 0, cv.width, cv.height);
      return;
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    mosaicDrawn.current = true;
    const w = svg.clientWidth, h = svg.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      gridRef.current = null;
    }
    const B = Math.max(12, Math.round(w / 22));
    if (phi <= 1) {
      if (!gridRef.current || gridRef.current.block !== B) gridRef.current = makeGrid(img, w, h, B);
      if (gridRef.current) drawTiles(ctx, gridRef.current, phi, dpr);
    } else {
      // Block size shrinks geometrically from B to 1 pixel.
      const block = Math.max(1, B * Math.pow(1 / B, phi - 1));
      drawPixelated(ctx, img, w, h, Math.round(block), dpr);
    }
  }, [phi, snapV, mosaicOn]);

  // Keep the held mosaic in step with the scene (lamp, drawers, car) and the drawing's size.
  const sceneKey = `${lampOn}|${drawer}|${Math.round(carGoal)}`;
  useEffect(() => {
    if (phi !== 1) return;
    const t = setTimeout(() => takeSnap(), 150);
    return () => clearTimeout(t);
  }, [sceneKey, phi === 1]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (phiRef.current > 0 && phiRef.current < 2) takeSnap();
    });
    ro.observe(svg);
    return () => ro.disconnect();
  }, [takeSnap]);

  // The line fades as the tiles cover it; the colour layer shows once the mosaic has sharpened.
  const renderO = phi >= 2 ? 1 : 0;
  // Labels show from the start and fade out as the shading takes over (40–50% of the pinned scroll).
  const calloutO = 1 - clamp01((progress - 0.4) / 0.1);
  const lineO = phi >= 2 ? 0.3 : phi >= 1 ? 0.25 * (2 - phi) : 1 - 0.75 * phi;

  const area = (h: Pt[]) => Math.abs(h.reduce((a, q, i) => { const n = h[(i + 1) % h.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
  // Large areas first, so small things stay on top. Drawers come last, from the bottom one up, each after its own
  // contents: an open drawer's front really does cover what is behind it.
  const drawerRank = (o: DeskObject) => {
    const i = ['drawer-low', 'drawer-bottom', 'drawer-top'].indexOf(o.inside ?? o.id);
    return i < 0 ? 0 : i * 2 + (o.inside ? 1 : 2);
  };
  const objs = DESK_OBJECTS.filter((o) => hulls.has(o.id)).sort((a, b) => drawerRank(a) - drawerRank(b) || area(hulls.get(b.id)!) - area(hulls.get(a.id)!));

  /** Pointer position on the desk top, in desk units (screen → drawing → the plane z = 76). */
  const deskXY = (e: PointerEvent<SVGPathElement>) => {
    const hit = gl?.deskPoint(e.clientX, e.clientY);
    if (hit) return hit;
    const svg = svgRef.current;
    const m = (camRef.current ?? svg)?.getScreenCTM();
    if (!svg || !m) return { x: 0, y: 0 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const a = pt.x / (COS * K), b = (pt.y / K + 76) / SIN;
    return { x: (a + b) / 2, y: (b - a) / 2 };
  };
  const clampCar = (v: number) => Math.min(CAR_MAX, Math.max(CAR_MIN, v));
  const carDown = (e: PointerEvent<SVGPathElement>) => {
    const { x, y } = deskXY(e);
    drag.current = { x0: x, y0: y, car0: carGoal, moved: false, id: e.pointerId, v: 0, t: e.timeStamp, last: x, mid: gl?.car.mid() };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };
  const carMove = (e: PointerEvent<SVGPathElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const { x, y } = deskXY(e);
    const dx = x - d.x0, dy = y - d.y0;
    const dt = Math.max(1, e.timeStamp - d.t);
    d.v = d.v * 0.6 + ((x - d.last) / dt) * 0.4;
    d.t = e.timeStamp;
    d.last = x;
    if (!d.moved && Math.hypot(dx, dy) > 1.5) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved && gl && d.mid) {
      // The 3D car is moved by hand: its middle follows the pointer; it stops at the edge and at objects.
      gl.car.push({ x: d.mid.x + dx, y: d.mid.y + dy });
      return;
    }
    if (d.moved) {
      onCarMove(clampCar(d.car0 + dx));
    }
  };
  const carUp = (e: PointerEvent<SVGPathElement>) => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    gl?.car.push(null);
    if (!d) return;
    if (!d.moved) onActivate(deskObject('car')!, e.currentTarget);
  };
  const carCancel = () => {
    drag.current = null;
    setDragging(false);
    gl?.car.push(null);
  };
  const label = (o: DeskObject) => {
    const st = o.target === 'lamp' ? (lampOn ? ', currently on' : ', currently off') : o.target === drawer ? ', currently open' : o.target.startsWith('drawer') ? ', currently closed' : '';
    if (o.id === 'calendar') return `${o.name}, showing ${calLabel}: ${o.action}.${gl ? ' Left and right arrows change the day, up and down the month; it goes back to today after 10 seconds' : ''}`;
    if (o.id === 'lamp' && gl) return `${o.name}: ${o.action}${st}. Up and down arrows tilt the shade`;
    if (o.id === 'monitor' && gl) return `${o.name}: ${o.action}. O switches the screen on or off`;
    if (o.id === 'car' && gl) return `${o.name}: open its controls. Hold the arrow keys to drive and steer, G ignition, H headlights, E drive the lane from A to B, R reset`;
    return `${o.name}: ${o.action}${st}`;
  };
  const onKey = (o: DeskObject) => (e: KeyboardEvent<SVGPathElement>) => {
    if (gl && o.id === 'calendar') {
      const by = { ArrowRight: { d: 1 }, ArrowLeft: { d: -1 }, ArrowUp: { m: 1 }, ArrowDown: { m: -1 } }[e.key];
      if (by) {
        e.preventDefault();
        turnCal(by);
        return;
      }
    }
    if (gl && o.id === 'lamp' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      setTilt((v) => Math.min(1, Math.max(-1, v + (e.key === 'ArrowUp' ? 0.25 : -0.25))));
      return;
    }
    if (gl && o.id === 'monitor' && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      setPowerTo(power < 0.5 ? 1 : 0);
      onAnnounce?.(`Monitor ${power < 0.5 ? 'on' : 'off'}.`);
      return;
    }
    if (o.target === 'car' && gl) {
      // The 3D car: the same keys as its controls (arrows held, G H E R).
      const r = carKey(gl.car, e, true);
      if (r.say) onAnnounce?.(r.say);
      if (r.handled) return;
    }
    if (o.target === 'car' && !gl) {
      const step = e.shiftKey ? 18 : 4;
      const to: Record<string, number> = {
        ArrowRight: carGoal + step,
        ArrowUp: carGoal + step,
        ArrowLeft: carGoal - step,
        ArrowDown: carGoal - step,
        PageUp: carGoal + 18,
        PageDown: carGoal - 18,
        Home: CAR_MIN,
        End: CAR_MAX,
      };
      if (e.key in to) {
        e.preventDefault();
        onCarMove(clampCar(to[e.key]));
        return;
      }
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onActivate(o, e.currentTarget);
    }
  };

  // Callouts, highlight, car lane and peek label. While the mosaic covers the drawing they move to a layer above it.
  const callouts = (
      <g aria-hidden className="hidden lg:inline" opacity={k01((intro - 0.55) / 0.45) * calloutO} visibility={calloutO <= 0 ? 'hidden' : undefined} style={{ fontFamily: 'var(--font-mono)' }}>
        {CALLOUTS.map((c) => {
          const [ax, ay] = P(...c.at);
          const w = c.text.length * 6.9 + 34;
          const lx = Math.min(vx + vw - 6 - (c.side === 'r' ? w : 0), Math.max(vx + 6 + (c.side === 'l' ? w : 0), ax + c.dx));
          const ly = Math.min(vy + vh - 14, Math.max(vy + 14, ay + c.dy));
          const on = active === c.id || (c.id === 'drawer-top' && (active?.startsWith('drawer') || !!deskObject(active ?? '')?.inside));
          const bx = c.side === 'l' ? lx - w : lx;
          return (
            <g key={c.id} opacity={on ? 1 : 0.85}>
              <polyline points={`${ax},${ay} ${lx},${ay + c.dy * 0.6} ${lx},${ly}`} fill="none" stroke={on ? OXIDE : INK} strokeDasharray="3 4" strokeWidth={1} />
              <circle cx={ax} cy={ay} r={3.2} fill={on ? OXIDE : INK} />
              <rect x={bx} y={ly - 11} width={w} height={22} fill={on ? INK : '#f9f7f2'} stroke={INK} strokeWidth={1} />
              <text x={bx + 9} y={ly + 4} fontSize={11} fill={on ? '#f9f7f2' : OXIDE}>
                [{deskObject(c.id)?.key}]
              </text>
              <text x={bx + 33} y={ly + 4} fontSize={11} fill={on ? '#f9f7f2' : INK} letterSpacing="0.04em">
                {c.text.toUpperCase()}
              </text>
            </g>
          );
        })}
      </g>
  );

  const overlays = (
    <>
      {/* Highlight of the hovered or focused object (fades in), plus a one-line peek beside it. */}
      {active && hulls.get(active) && (
        <polygon
          key={active}
          ref={fadeIn}
          aria-hidden
          points={pts(hulls.get(active)!)}
          fill="rgba(154,58,32,0.08)"
          stroke={OXIDE}
          strokeWidth={2.4}
          strokeDasharray="6 4"
          pointerEvents="none"
        />
      )}
      {/* The 3D car's lane run: start A and end B (where it parks, tail to the desk's end), shown while the car is
          pointed at, focused, moved or driving. */}
      {gl && (active === 'car' || dragging || carS?.moving || !!carS?.auto) && (() => {
        const a = gl.toView(LANE.start.x, LANE.start.y, 76.2), b = gl.toView(LANE.end.x, LANE.end.y, 76.2);
        const tick = (x: number, y: number) => [gl.toView(x, y - 4.5, 76.2), gl.toView(x, y + 4.5, 76.2)];
        return (
          <g key="car-lane3d" ref={fadeIn} aria-hidden pointerEvents="none" style={{ fontFamily: 'var(--font-mono)' }}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={OXIDE} strokeWidth={1.2} strokeDasharray="5 4" opacity={0.8} />
            {([[LANE.start, 'A', a], [LANE.end, 'B', b]] as const).map(([p, n, at]) => {
              const [t1, t2] = tick(p.x, p.y);
              return (
                <g key={n}>
                  <line x1={t1[0]} y1={t1[1]} x2={t2[0]} y2={t2[1]} stroke={OXIDE} strokeWidth={2.2} />
                  <rect x={at[0] - 8} y={t2[1] + 4} width={16} height={15} fill={OXIDE} />
                  <text x={at[0]} y={t2[1] + 15} fontSize={10} fill="#f9f7f2" textAnchor="middle">{n}</text>
                </g>
              );
            })}
          </g>
        );
      })()}
      {(active === 'car' || dragging) && !gl && (() => {
        const a = P(CAR_MIN, 74.5, 77.6), b = P(CAR_MAX + 14, 74.5, 77.6);
        const pos = P(carX + 7, 74.5, 77.6);
        return (
          <g key="car-lane" ref={fadeIn} aria-hidden pointerEvents="none">
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={OXIDE} strokeWidth={dragging ? 2 : 1.4} strokeDasharray={dragging ? undefined : '5 4'} opacity={0.85} />
            {[CAR_MIN, CAR_MAX + 14].map((x) => {
              const [p1, p2] = [P(x, 72, 77.6), P(x, 77, 77.6)];
              return <line key={x} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke={OXIDE} strokeWidth={2} />;
            })}
            <circle cx={pos[0]} cy={pos[1]} r={dragging ? 4 : 3} fill={OXIDE} />
          </g>
        );
      })()}
      {peekId && hulls.get(peekId) && DESK_PEEK[peekId] && (() => {
        const h = hulls.get(peekId)!;
        const top = Math.min(...h.map((q) => q[1]));
        const cx = h.reduce((a, q) => a + q[0], 0) / h.length;
        const text =
          peekId === 'lamp'
            ? lampOn ? 'Lamp · on, select to switch off' : 'Lamp · off, select to switch on'
            : peekId === 'car' && gl
              ? `Toy car · ${carS?.ignition ? 'ignition on' : 'ignition off'} · select for its controls`
              : peekId === 'car' && dragging
              ? `Toy car · ${Math.round(((carGoal - CAR_MIN) / (CAR_MAX - CAR_MIN)) * 100)}% along the desk`
              : peekId === 'calendar' && gl
                ? `${live && !browse ? live.short : dateText(cal)}${partNow === 'day' ? ' · next day' : partNow === 'month' ? ' · next month' : ''}`
                : (partNow && partText(peekId, partNow)) || DESK_PEEK[peekId];
        const w = text.length * 6.3 + 20;
        const x = Math.min(viewBox[0] + viewBox[2] - w - 6, Math.max(viewBox[0] + 6, cx - w / 2));
        const y = Math.max(viewBox[1] + 4, top - 30);
        return (
          <g key={`peek-${peekId}`} ref={fadeIn} aria-hidden pointerEvents="none" className="hidden lg:inline" style={{ fontFamily: 'var(--font-mono)' }}>
            <rect x={x} y={y} width={w} height={20} fill={INK} />
            <text x={x + 10} y={y + 13.5} fontSize={10.5} fill="#f9f7f2" letterSpacing="0.02em">
              {text}
            </text>
          </g>
        );
      })()}

    </>
  );

  return (
    <div className="relative h-full w-full" onPointerMove={onPick} onPointerLeave={() => setPick(null)}>
    {/* The 3D desk (when WebGL is available) under the SVG labels and buttons. */}
    <div
      ref={hostRef}
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{ opacity: phi >= 2 ? 1 : lineO, visibility: gl && (phi >= 2 || lineO > 0.01) ? 'visible' : 'hidden' }}
    />
    <svg ref={svgRef} viewBox={viewBox.join(' ')} className={`relative h-full w-full select-none ${dragging ? 'cursor-grabbing' : ''}`} preserveAspectRatio="xMidYMid meet" role="group" aria-labelledby={`${uid}-t`}>
      <title id={`${uid}-t`}>A business development desk, drawn in isometric. Every object is a button; the toy car can be dragged.</title>
      <defs>
        <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke="rgba(22,24,27,0.32)" strokeWidth="1" />
        </pattern>
        <linearGradient id="lamp-cone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd9a3" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffd9a3" stopOpacity="0.05" />
        </linearGradient>
        <radialGradient id="lamp-pool">
          <stop offset="0" stopColor="#ffcf8a" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffcf8a" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g ref={camRef}>
      <g ref={artRef}>
      <g aria-hidden data-art="">
        {gl ? (
          <>
            {/* With the 3D scene, only the monitor's screen is drawn here (sharp during the zoom). */}
            <g opacity={phi >= 2 ? 0 : lineO * k01(intro * 3 - 1.2)}>
              {screenArt('line', fx.screen, power, false, active === 'monitor' ? partNow : null)}
            </g>
            {/* The screen's outline through the 3D camera: the page measures it for the zoom into the monitor. */}
            <polygon data-screen="" points={pts([gl.toView(40, 20.1, SCREEN_Z0 + 34), gl.toView(100, 20.1, SCREEN_Z0 + 34), gl.toView(100, 20.1, SCREEN_Z0), gl.toView(40, 20.1, SCREEN_Z0)])} fill="none" stroke="none" />
          </>
        ) : (
          <>
            <g data-layer="line" opacity={lineO}>
              <LayerArt prims={prims} L="line" hatch={hatch} intro={intro} lift={dragging ? 'car' : active} />
            </g>
            {/* The colour layer stays mounted (hidden) so the mosaic can be made from it at any time. */}
            <g data-layer="render" opacity={renderO} visibility={renderO ? undefined : 'hidden'}>
              <LayerArt prims={prims} L="render" hatch={hatch} intro={intro} lift={dragging ? 'car' : active} />
            </g>
            <g data-layer="edges" opacity={renderO * 0.42} visibility={renderO ? undefined : 'hidden'}>
              {/* Ink edges over the colour, so the render keeps its drawn character. */}
              <LayerArt prims={prims.filter((p) => p.box)} L="line" hatch={hatch} intro={intro} lift={active} />
            </g>
          </>
        )}
      </g>

      {/* Callouts (large screens). */}
      {/* Undo the camera scale here: anchors follow the camera, label boxes keep their size and stay in frame. */}
      <g ref={callRef}>
      <g>
      {!mosaicOn && callouts}
      </g>

      </g>

      {!mosaicOn && overlays}

      {/* The buttons: invisible hulls, small objects last so they sit on top. */}
      <g>
        {objs.map((o) => (
          <path
            key={o.id}
            d={`M${pts(hulls.get(o.id)!).replace(/ /g, ' L')} Z`}
            role={o.target === 'car' && !gl ? 'slider' : 'button'}
            tabIndex={0}
            data-desk={o.id}
            data-cursor={o.target === 'car' && dragging ? 'Moving' : o.id === 'keyboard' && partNow && active === 'keyboard' ? (partNow === 'Space' ? 'Space' : partNow) : CURSOR_VERB[o.target] ?? 'Open'}
            aria-label={label(o)}
            aria-valuemin={o.target === 'car' && !gl ? CAR_MIN : undefined}
            aria-valuemax={o.target === 'car' && !gl ? CAR_MAX : undefined}
            aria-valuenow={o.target === 'car' && !gl ? Math.round(carGoal) : undefined}
            aria-valuetext={o.target === 'car' && !gl ? `${Math.round(((carGoal - CAR_MIN) / (CAR_MAX - CAR_MIN)) * 100)}% along the desk` : undefined}
            aria-pressed={o.target === 'lamp' ? lampOn : o.target.startsWith('drawer') ? drawer === o.target : undefined}
            fill="transparent"
            className={`outline-none ${o.target === 'car' ? 'cursor-grab touch-none active:cursor-grabbing' : 'cursor-pointer'}`}
            onClick={o.target === 'car' ? undefined : (e) => {
              // A key on the keyboard: the desk-key letters run their object; the keyboard itself opens the key list.
              if (o.id === 'keyboard' && gl && e.detail > 0) {
                const k = pick?.id === 'keyboard' ? pick.part : undefined;
                if (k) {
                  const run = KEY_RUNS[k];
                  if (run) onActivate(deskObject(run)!, document.querySelector(`[data-desk="${run}"]`));
                  return;
                }
              }
              if (o.id === 'lamp' && lampDrag.current?.moved) {
                lampDrag.current = null;
                return;
              }
              if (e.detail > 0 && onPart(o, e)) return;
              onActivate(o, e.currentTarget);
            }}
            onPointerDown={o.target === 'car' ? carDown : o.id === 'lamp' && gl ? (e) => {
              // Drag the shade up or down to tilt it (mouse and pen; a tap switches the lamp).
              if (e.pointerType === 'touch') return;
              lampDrag.current = { y: e.clientY, t0: tilt, moved: false };
              e.currentTarget.setPointerCapture(e.pointerId);
            } : o.id === 'keyboard' ? () => {
              const k = gl && pick?.id === 'keyboard' ? pick.part : undefined;
              if (k) {
                heldKey.current = k;
                gl?.key(k, true);
              }
            } : undefined}
            onPointerMove={o.target === 'car' ? carMove : o.id === 'lamp' ? (e) => {
              const d = lampDrag.current;
              if (!d || !(e.buttons & 1)) return;
              const dy = e.clientY - d.y;
              if (Math.abs(dy) > 4) d.moved = true;
              if (d.moved) setTilt(Math.min(1, Math.max(-1, d.t0 - dy / 50)));
            } : undefined}
            onPointerUp={o.target === 'car' ? carUp : o.id === 'keyboard' ? () => {
              if (heldKey.current) gl?.key(heldKey.current, false);
              heldKey.current = null;
            } : undefined}
            onPointerLeave={o.id === 'keyboard' ? () => {
              if (heldKey.current) gl?.key(heldKey.current, false);
              heldKey.current = null;
            } : undefined}
            onPointerCancel={o.target === 'car' ? carCancel : o.id === 'keyboard' ? () => {
              if (heldKey.current) gl?.key(heldKey.current, false);
              heldKey.current = null;
            } : undefined}
            onKeyDown={onKey(o)}
            onKeyUp={o.target === 'car' && gl ? (e) => void carKey(gl.car, e, false) : undefined}
            onMouseEnter={() => onActive(o.id)}
            onMouseLeave={() => onActive(null)}
            onFocus={() => onActive(o.id)}
            onBlur={() => {
              onActive(null);
              if (o.id === 'calendar' && browse) toToday();
            }}
          />
        ))}
      </g>
      </g>
      </g>
    </svg>
      <canvas ref={cvRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" style={{ visibility: mosaicOn ? 'visible' : 'hidden' }} />
      {mosaicOn && (
        <svg aria-hidden viewBox={viewBox.join(' ')} preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 h-full w-full">
          <g
            ref={(g) => {
              callRef2.current = g;
              const t = callRef.current?.getAttribute('transform');
              if (g && t) g.setAttribute('transform', t);
            }}
          >
            {callouts}
          </g>
          {overlays}
        </svg>
      )}
    </div>
  );
}

/** Fade an SVG element in when it mounts (skipped with reduced motion). */
function fadeIn(el: SVGElement | null) {
  if (!el || prefersReduced() || typeof el.animate !== 'function') return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
}

/** True for a moment each time `pulse` changes (not on first render). */
function useFlash(pulse: number, ms = 170) {
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setOn(true);
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [pulse, ms]);
  return on;
}

function smoothstep(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}
