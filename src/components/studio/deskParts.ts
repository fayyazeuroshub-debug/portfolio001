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

/** A date on the desk calendar (month 0–11). */
export type CalDate = { y: number; m: number; d: number };
export const CAL_START: CalDate = { y: 2026, m: 7, d: 15 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthDays = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
/** Step the calendar by days or months (across months and years). */
export function stepDate(c: CalDate, by: { d?: number; m?: number }): CalDate {
  if (by.m) {
    const n = c.y * 12 + c.m + by.m;
    const y = Math.floor(n / 12), m = ((n % 12) + 12) % 12;
    return { y, m, d: Math.min(c.d, monthDays(y, m)) };
  }
  const t = new Date(Date.UTC(c.y, c.m, c.d + (by.d ?? 0)));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() };
}
/** Weekday of a calendar date, 0 = Monday. */
export const weekdayOf = ({ y, m, d }: CalDate) => (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7;
/** Inside the verified report period (15–27 August 2026). */
export const inReportPeriod = ({ y, m, d }: CalDate) => y === 2026 && m === 7 && d >= 15 && d <= 27;
export function dateText(c: CalDate): string {
  const { y, m, d } = c;
  const name = `${d} ${MONTHS[m]} ${y}`;
  if (!inReportPeriod(c)) return `${name} · outside the report period (${REPORT_PERIOD})`;
  const row = REPORT_DAYS.get(d);
  if (row) return `${name} · ${row.bids} bids · ${row.followUps} follow-ups (EOD report)`;
  return d === 27 ? `${name} · report generated` : `${name} · in the report period, no EOD entry`;
}

/* ---------- the live date and time on the calendar ---------- */

/** Used when the visitor's own time zone cannot be read (this portfolio is run from Pakistan). */
export const FALLBACK_ZONE = 'Asia/Karachi';
/** The visitor's time zone, if the browser reports a valid one. */
export function visitorZone(read: () => string | undefined = () => Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  try {
    const z = read();
    if (z) {
      new Intl.DateTimeFormat('en-GB', { timeZone: z }).format(0);
      return z;
    }
  } catch {}
  return FALLBACK_ZONE;
}
export type LiveDate = CalDate & {
  /** 24-hour time, "HH:MM". */
  time: string;
  /** Short zone name, e.g. "GMT+5". */
  abbr: string;
  zone: string;
  /** In full for screen readers, e.g. "Friday, 25 December 2026, 23:05, Pakistan Standard Time (Asia/Karachi)". */
  label: string;
  /** Short, e.g. "Fri 25 Dec 2026 · 23:05 GMT+5". */
  short: string;
};
/** What the calendar shows at `now` in `zone` (worked out from the clock each time, so rollovers just happen). */
export function liveDate(now: Date, zone: string): LiveDate {
  const part = (o: Intl.DateTimeFormatOptions) => {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...o }).formatToParts(now);
    return (type: string) => f.find((p) => p.type === type)?.value ?? '';
  };
  const p = part({ year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const y = +p('year'), m = +p('month') - 1, d = +p('day');
  const time = `${p('hour').padStart(2, '0')}:${p('minute').padStart(2, '0')}`;
  const abbr = part({ timeZoneName: 'short' })('timeZoneName') || zone;
  const long = part({ timeZoneName: 'long' })('timeZoneName');
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  const wd = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short' }).format(now);
  return {
    y, m, d, time, abbr, zone,
    label: `${day}, ${time}, ${long || abbr} (${zone})`,
    short: `${wd} ${d} ${MONTHS[m]} ${y} · ${time} ${abbr}`,
  };
}
/** Milliseconds until the next minute starts (every time zone is offset by whole minutes). */
export const msToNextMinute = (now: Date) => 60000 - (now.getTime() % 60000) + 40;
/** The month as the drawing prints it, e.g. "DEC". */
export const monthShort = (m: number) => MONTHS[m].toUpperCase();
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
