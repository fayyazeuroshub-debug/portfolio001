import { dailyLog, REPORT_PERIOD } from '@/data/report';
import { processSteps } from '@/data/studio';
import { appById, type OsApp } from '@/data/studioDesk';

/** Small helpers shared by the 3D desk and the page (kept apart so the page does not load Three.js up front). */

/** Tabs on the monitor's own screen: each opens that view directly (positions in the 60 × 34 picture). */
export const SCREEN_TABS: { app: OsApp; label: string; x: number; w: number }[] = [
  { app: 'overview', label: 'REPORT', x: 3, w: 10 },
  { app: 'services', label: 'SERVICES', x: 13, w: 12 },
  { app: 'cases', label: 'CASES', x: 25, w: 9 },
  { app: 'cv', label: 'CV', x: 34, w: 6 },
  { app: 'contact', label: 'CONTACT', x: 40, w: 11 },
];

export type CalDate = { m: number; d: number };
export const CAL_START: CalDate = { m: 7, d: 15 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthDays = (m: number) => new Date(Date.UTC(2026, m + 1, 0)).getUTCDate();
/** Step the calendar within 2026 (it wraps from December to January). */
export function stepDate(c: CalDate, by: { d?: number; m?: number }): CalDate {
  if (by.m) {
    const m = (c.m + by.m + 12) % 12;
    return { m, d: Math.min(c.d, monthDays(m)) };
  }
  let { m, d } = c;
  d += by.d ?? 0;
  if (d < 1) {
    m = (m + 11) % 12;
    d = monthDays(m);
  } else if (d > monthDays(m)) {
    m = (m + 1) % 12;
    d = 1;
  }
  return { m, d };
}
export function dateText({ m, d }: CalDate): string {
  const name = `${d} ${MONTHS[m]} 2026`;
  if (m !== 7 || d < 15 || d > 27) return `${name} · outside the report period (${REPORT_PERIOD})`;
  const row = REPORT_DAYS.get(d);
  if (row) return `${name} · ${row.bids} bids · ${row.followUps} follow-ups (EOD report)`;
  return d === 27 ? `${name} · report generated` : `${name} · in the report period, no EOD entry`;
}
export const REPORT_DAYS = new Map(dailyLog.map((r) => [parseInt(r.date, 10), r]));

/** The text shown beside a hovered part, or null for the object's own text. */
export function partText(id: string, part: string | null): string | null {
  if (!part) return null;
  if (id === 'calendar') return part === 'day' ? 'Number cubes · select for the next day' : part === 'month' ? 'Month bars · select for the next month' : null;
  if (id === 'monitor') return part === 'power' ? 'Power button · screen on or off' : `Screen tab · open ${appById(part as OsApp).label.toLowerCase()}`;
  if (id === 'map') {
    const s = processSteps[+part];
    return s ? `Pipeline · ${s.n} ${s.title}: ${s.text}` : null;
  }
  if (id === 'books') return ['Book · skills', 'Book · education', 'Book · languages'][+part] ?? null;
  if (id === 'keyboard') return part.length === 1 ? `Key ${part}` : `Key ${part}`;
  return null;
}


export function webglOk() {
  // Only asks whether the browser knows WebGL 2: opening a test context here would cost half a second.
  // If the scene then fails to start, the drawing stays as the desk.
  return typeof window.WebGL2RenderingContext !== 'undefined';
}
