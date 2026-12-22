'use client';

import { useLayoutEffect, useRef, type ReactElement } from 'react';

/** Small original isometric line icons for the six services, drawn from boxes in the desk's projection. */

const C = 0.866;
const P = (x: number, y: number, z: number): [number, number] => [(x - y) * C, (x + y) * 0.5 - z];
const pt = (p: [number, number]) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;

/** An iso box (x,y,z origin; w along x, d along y, h up) as three filled faces. */
function Box({ x, y, z, w, d, h, top = '#F9F7F2', left = '#E3DED4', right = '#CFC8BB', accent }: { x: number; y: number; z: number; w: number; d: number; h: number; top?: string; left?: string; right?: string; accent?: boolean }) {
  const t = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  const l = [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  const r = [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)];
  const g = accent ? { top: '#2F7A5C', left: '#1F5A43', right: '#174534' } : { top, left, right };
  return (
    <g strokeLinejoin="round">
      <polygon points={l.map(pt).join(' ')} fill={g.left} />
      <polygon points={r.map(pt).join(' ')} fill={g.right} />
      <polygon points={t.map(pt).join(' ')} fill={g.top} />
    </g>
  );
}

function Lines({ x, y, z, w, rows, gap = 3 }: { x: number; y: number; z: number; w: number; rows: number; gap?: number }) {
  return (
    <g stroke="#1B1D1A" strokeOpacity="0.45" strokeWidth="0.8">
      {Array.from({ length: rows }, (_, i) => {
        const a = P(x, y + 3 + i * gap, z), b = P(x + w * (i % 2 ? 0.7 : 1), y + 3 + i * gap, z);
        return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
      })}
    </g>
  );
}

const ICONS: Record<number, ReactElement> = {
  // Lead research: a stack of job posts and a lens.
  0: (
    <>
      <Box x={0} y={0} z={0} w={26} d={20} h={1.2} />
      <Box x={2} y={-2} z={2} w={26} d={20} h={1.2} />
      <Box x={4} y={-4} z={4} w={26} d={20} h={1.2} />
      <Lines x={8} y={-4} z={5.2} w={16} rows={4} />
      <ellipse cx={P(24, 6, 14)[0]} cy={P(24, 6, 14)[1]} rx="7" ry="7" fill="none" stroke="#1F5A43" strokeWidth="2" />
      <line x1={P(24, 6, 14)[0] + 5} y1={P(24, 6, 14)[1] + 5} x2={P(24, 6, 14)[0] + 11} y2={P(24, 6, 14)[1] + 11} stroke="#1F5A43" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // Qualification: three tiers narrowing like a filter.
  1: (
    <>
      <Box x={0} y={0} z={0} w={10} d={10} h={6} accent />
      <Box x={-5} y={-5} z={8} w={20} d={20} h={3} />
      <Box x={-10} y={-10} z={13} w={30} d={30} h={3} />
    </>
  ),
  // Tailored proposal: a sheet with lines and a pen.
  2: (
    <>
      <Box x={0} y={0} z={0} w={24} d={30} h={1.4} />
      <Lines x={4} y={2} z={1.4} w={16} rows={7} />
      <Box x={18} y={-6} z={2} w={3} d={26} h={3} accent />
    </>
  ),
  // Follow-ups: two message blocks, one answering the other.
  3: (
    <>
      <Box x={0} y={10} z={0} w={22} d={14} h={7} />
      <Box x={10} y={-6} z={9} w={22} d={14} h={7} accent />
      <Lines x={2} y={10} z={7} w={16} rows={3} />
    </>
  ),
  // Pipeline: stage columns of different heights.
  4: (
    <>
      <Box x={0} y={0} z={0} w={8} d={8} h={22} accent />
      <Box x={11} y={0} z={0} w={8} d={8} h={15} />
      <Box x={22} y={0} z={0} w={8} d={8} h={9} />
      <Box x={33} y={0} z={0} w={8} d={8} h={4} />
    </>
  ),
  // Client coordination: two blocks joined by a bridge.
  5: (
    <>
      <Box x={0} y={0} z={0} w={12} d={12} h={12} />
      <Box x={24} y={0} z={0} w={12} d={12} h={12} accent />
      <Box x={10} y={4} z={7} w={16} d={4} h={2} />
    </>
  ),
};

export function IsoIcon({ i, className = '' }: { i: number; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  // Fit the view box to the drawing once it is laid out.
  useLayoutEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    try {
      const b = svg.getBBox();
      if (b.width && b.height) svg.setAttribute('viewBox', `${b.x - 3} ${b.y - 3} ${b.width + 6} ${b.height + 6}`);
    } catch {}
  }, []);
  return (
    <svg ref={ref} viewBox="-40 -45 80 60" className={className} aria-hidden fill="none" stroke="#1B1D1A" strokeWidth="0.9">
      {ICONS[i]}
    </svg>
  );
}
