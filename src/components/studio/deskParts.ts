import { dailyLog, REPORT_PERIOD } from '@/data/report';
import { processSteps } from '@/data/studio';

/** Small helpers shared by the 3D desk and the page (kept apart so the page does not load Three.js up front). */

export const CALENDAR_START_COL = 5; // 1 August 2026 is a Saturday (Monday-first week)
export const REPORT_DAYS = new Map(dailyLog.map((r) => [parseInt(r.date, 10), r]));

/** The text shown beside a hovered part, or null for the object's own text. */
export function partText(id: string, part: string | null): string | null {
  if (!part) return null;
  if (id === 'calendar') {
    const d = parseInt(part, 10);
    const row = REPORT_DAYS.get(d);
    if (row) return `${d} Aug 2026 · ${row.bids} bids · ${row.followUps} follow-ups (EOD report)`;
    if (d === 27) return '27 Aug 2026 · report generated';
    if (d >= 15 && d <= 27) return `${d} Aug 2026 · in the report period, no EOD entry`;
    return `${d} Aug 2026 · outside the report period (${REPORT_PERIOD})`;
  }
  if (id === 'map') {
    const s = processSteps[+part];
    return s ? `Pipeline · ${s.n} ${s.title}: ${s.text}` : null;
  }
  if (id === 'books') return ['Book · skills', 'Book · education', 'Book · languages'][+part] ?? null;
  if (id === 'keyboard') return part.length === 1 ? `Key ${part}` : `Key ${part}`;
  return null;
}


export function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}
