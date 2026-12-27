/**
 * The toy car on the desk: a small kinematic model (bicycle model about the rear axle), its footprint
 * on the desk top, the fixed lane run between the two endpoints, and what its parts are doing.
 * Kept free of three.js so the page can import it without loading the 3D scene.
 *
 * Desk coordinates as in desk3d: x along the desk, y towards the viewer (units ≈ cm). Heading 0 faces +x.
 * Steering is positive to the car's left, which turns the heading down (towards the back of the desk).
 *
 * This is a demonstration on a miniature desk object, not a vehicle simulation: no engine, no sound, no forces.
 */

/** "tesla" (public/models/desk-car.glb, packed by _desk-models/_build/tesla.mjs), already in desk units with its
 *  origin halfway between the axles on the ground. Measured on the packed model: wheel centres 4.00 ahead of and
 *  behind its origin, body −6.98 … 6.55 long, ±2.97 wide with the mirrors, 3.87 tall. */
export const CAR = {
  /** Model units → desk units. */
  SCALE: 1,
  /** Rear axle behind the model's origin (model units). */
  AXLE: 4.0,
  /** Height of the model's origin above the desk (model units). */
  LIFT: 0,
  /** Wheelbase. */
  L: 8.0,
  /** Body ends from the rear axle (rounded up). */
  BACK: 3.0,
  FRONT: 10.6,
  /** Half the width, mirrors included. */
  HW: 3.0,
  /** Half the width with the doors open (this model has no separate doors). */
  HW_DOORS: 3.0,
  /** Middle of the body ahead of the rear axle. */
  MID: 3.8,
  /** Largest front-wheel angle (rad), about 43°. */
  SMAX: 0.75,
} as const;

export type Pose = { x: number; y: number; h: number };
type Seg = { dir: 1 | -1; s: number; d: number };
type Rect = { name: string; x0: number; x1: number; y0: number; y1: number };

/** The desk top (0–160 × 0–80) less a margin; the car's outline must stay inside it. */
const DESK = { x0: 1.5, x1: 158.5, y0: 1.5, y1: 78.5 };
/** What stands on the desk top (desk units, from the models' bounds, with ~1 unit of room). The car is 7 tall,
 *  so the monitor's screen (its lower edge 7.3 above the desk) counts as well as its foot. */
const OBSTACLES: Rect[] = [
  { name: 'keyboard', x0: 48.8, x1: 97.1, y0: 38.5, y1: 57.5 },
  { name: 'calendar', x0: 14.1, x1: 39.9, y0: 44.7, y1: 57.3 },
  { name: 'monitor', x0: 51.2, x1: 87.5, y0: 9.5, y1: 23.4 },
  { name: 'monitor', x0: 38.1, x1: 101.9, y0: 17.6, y1: 21.7 },
  { name: 'phone', x0: 109.1, x1: 118.9, y0: 37.2, y1: 49.3 },
  // The papers, with the top sheet slid out (their panel open).
  { name: 'papers', x0: 125, x1: 153, y0: 26, y1: 58 },
  { name: 'lamp', x0: 131, x1: 147, y0: 6, y1: 22 },
];

/** Move a pose along an arc of constant steering (exact, so a run ends on the same spot at any frame rate). */
export function travel(p: Pose, ds: number, s: number): Pose {
  const k = -Math.tan(s) / CAR.L;
  if (Math.abs(k) < 1e-9) return { x: p.x + ds * Math.cos(p.h), y: p.y + ds * Math.sin(p.h), h: p.h };
  const h1 = p.h + k * ds;
  return { x: p.x + (Math.sin(h1) - Math.sin(p.h)) / k, y: p.y - (Math.cos(h1) - Math.cos(p.h)) / k, h: h1 };
}

/** The car's four outline corners on the desk (half width `hw`). */
export function corners(p: Pose, hw: number = CAR.HW): [number, number][] {
  const c = Math.cos(p.h), s = Math.sin(p.h);
  const out: [number, number][] = [];
  for (const a of [-CAR.BACK, CAR.FRONT]) for (const b of [-hw, hw]) out.push([p.x + a * c - b * s, p.y + a * s + b * c]);
  return out;
}

/** What the car would touch at this pose: 'edge', an object's name, or null when it is free. */
export function blockedBy(p: Pose, hw: number = CAR.HW): string | null {
  const cs = corners(p, hw);
  if (cs.some(([x, y]) => x < DESK.x0 || x > DESK.x1 || y < DESK.y0 || y > DESK.y1)) return 'edge';
  // Rectangle against rectangle: separated on one of the four axes (the desk's two and the car's two).
  const ax = [Math.cos(p.h), Math.sin(p.h)], ay = [-Math.sin(p.h), Math.cos(p.h)];
  const xs = cs.map((q) => q[0]), ys = cs.map((q) => q[1]);
  for (const r of OBSTACLES) {
    if (Math.max(...xs) < r.x0 || Math.min(...xs) > r.x1 || Math.max(...ys) < r.y0 || Math.min(...ys) > r.y1) continue;
    const rc: [number, number][] = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
    let apart = false;
    for (const [ux, uy] of [ax, ay]) {
      const pc = cs.map(([x, y]) => x * ux + y * uy), pr = rc.map(([x, y]) => x * ux + y * uy);
      if (Math.max(...pc) < Math.min(...pr) || Math.min(...pc) > Math.max(...pr)) {
        apart = true;
        break;
      }
    }
    if (!apart) return r.name;
  }
  return null;
}

/* ---------- the lane run ---------- */

// The turn at each end: four arcs at full lock (forward right, back left, forward right, back left), found by a search
// for the shortest turn that fits between the keyboard and the front edge. The last arc completes exactly half a turn.
const S = CAR.SMAX;
const ARC = (CAR.L / Math.tan(S)) * Math.PI;
const TURN: Seg[] = [
  { dir: 1, s: -S, d: 4.971 },
  { dir: -1, s: S, d: 8.378 },
  { dir: 1, s: -S, d: 9.654 },
  { dir: -1, s: S, d: ARC - 4.971 - 8.378 - 9.654 },
];
const turnEnd = TURN.reduce((p, g) => travel(p, g.dir * g.d, g.s), { x: 0, y: 0, h: 0 } as Pose);
/** How far the turn reaches ahead of where it starts (its outline, sampled). */
const turnReach = (() => {
  let p: Pose = { x: 0, y: 0, h: 0 }, reach = 0;
  for (const g of TURN)
    for (let i = 1; i <= 60; i++) {
      p = travel(p, (g.dir * g.d) / 60, g.s);
      reach = Math.max(reach, ...corners(p).map((c) => c[0]));
    }
  return reach;
})();
/** Lane across the desk front (rear-axle line), between the keyboard and the front edge. */
const LANE_Y = 68;
/** The two endpoints: parked with the tail 3 units from each end of the desk, facing the other way along the lane. */
export const START: Pose = { x: 3 + CAR.BACK, y: LANE_Y, h: 0 };
export const END: Pose = { x: 157 - CAR.BACK, y: LANE_Y + turnEnd.y, h: Math.PI };
/** The turn starts where it just fits before the far end; after it the car backs up to its end stop. */
const TURN_AT = 157.5 - turnReach;
const LEG = TURN_AT - START.x;
const BACKUP = END.x - (TURN_AT + turnEnd.x);
/** One run from either endpoint to the other: the second end's turn is the first one turned round, so a full
 *  run there and back ends exactly where it began. */
export const RUN: Seg[] = [{ dir: 1, s: 0, d: LEG }, ...TURN, { dir: -1, s: 0, d: BACKUP }];
/** How long the run from A to B is (the path scrolling the page drives along). */
export const RUN_LENGTH = RUN.reduce((a, g) => a + g.d, 0);
/** Where the car is `s` along the run from A (0 … RUN_LENGTH), the steering there and which way it rolls. */
export function runPose(s: number): { pose: Pose; steer: number; dir: 1 | -1 } {
  if (s >= RUN_LENGTH - 1e-6) return { pose: { ...END }, steer: 0, dir: -1 };
  let p: Pose = { ...START };
  let left = Math.max(0, s);
  for (const g of RUN) {
    const d = Math.min(left, g.d);
    p = travel(p, g.dir * d, g.s);
    left -= d;
    if (left <= 1e-9) return { pose: p, steer: g.s, dir: g.dir };
  }
  return { pose: { ...END }, steer: 0, dir: -1 };
}

const near = (a: Pose, b: Pose) => Math.hypot(a.x - b.x, a.y - b.y) < 0.6 && Math.abs(angle(a.h - b.h)) < 0.06;
export const angle = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));

/* ---------- the model's parts (found in the model by deskCarRig.ts) ---------- */

export type CarParts = {
  wheels: boolean;
  /** Front wheels turn with the steering. */
  steering: boolean;
  /** The steering wheel inside turns too. */
  steeringWheel: boolean;
  headlights: boolean;
  /** Brake lights (also lit as rear lights with the headlights). */
  taillights: boolean;
  /** A lit part on the dashboard. */
  dash: boolean;
  indicators: boolean;
  doors: boolean;
  hood: boolean;
};
export const NO_PARTS: CarParts = { wheels: false, steering: false, steeringWheel: false, headlights: false, taillights: false, dash: false, indicators: false, doors: false, hood: false };

/* ---------- driving ---------- */

export type Indicator = 'left' | 'right' | 'hazard' | null;

export type CarStatus = {
  /** 'model' once the 3D model is in, 'block' if it could not load (a plain stand-in drives instead). */
  model: 'loading' | 'model' | 'block';
  parts: CarParts;
  ignition: boolean;
  lights: boolean;
  indicator: Indicator;
  /** Doors wanted open (they swing over a moment). */
  doors: boolean;
  /** The lane run in progress, by where it is going. */
  auto: 'end' | 'start' | null;
  /** Parked on an endpoint. */
  at: 'start' | 'end' | null;
  /** Why the car last stopped short (the desk edge or an object), until it moves freely again. */
  blocked: string | null;
  moving: boolean;
  /** Middle of the car along the desk, 0 (left end) to 1 (right end). */
  along: number;
  /** -1 full right … 1 full left. */
  steer: number;
};

const ACCEL = 34;
const COAST = 30;
const BRAKE = 70;
const VMAX = 22;
const VREV = 10;
const VARC = 9;
const STEER_RATE = 2.6;

export class CarSim {
  pose: Pose = { ...START };
  v = 0;
  steer = 0;
  /** Distance rolled (for the wheels). */
  rolled = 0;
  throttle: -1 | 0 | 1 = 0;
  steerIn: -1 | 0 | 1 = 0;
  ignition = false;
  lights = false;
  /** Slowing down under braking (lights the brake lights). */
  braking = false;
  indicator: Indicator = null;
  /** Steered well into the indicated side: the indicator cancels itself once the wheels come back. */
  private armed = false;
  /** Doors wanted open, and how far open they are now (0–1, from the scene's animation). */
  doors = false;
  doorAmount = 0;
  blocked: string | null = null;
  /** A hand moving the car (drag): the point its middle should go to. */
  push: { x: number; y: number } | null = null;
  private run: { segs: Seg[]; i: number; left: number; wait: number; to: 'end' | 'start'; goal: Pose } | null = null;
  /** Picked up and put back at the start (reset): 0 → 1. */
  lift = 0;
  /** Start the lane run as soon as a reset has put the car down. */
  queueDrive = false;
  private hop: { t: number; from: Pose } | null = null;
  /** How far along the run from A it is (0 … RUN_LENGTH), or null when it is somewhere off the lane. */
  private laneS: number | null = 0;
  /** Where the page scroll wants it along the run; null once it is there or a hand, a key or a drive takes over. */
  private scrollGoal: number | null = null;
  private lastScroll = -1;
  private reduced: boolean;
  constructor(reduced: boolean) {
    this.reduced = reduced;
  }

  get auto() {
    return this.run?.to ?? null;
  }
  /** Being picked up and set down on the start. */
  get resetting() {
    return !!this.hop;
  }
  /** Doors open or still swinging: it cannot drive. */
  get doorsOut() {
    return this.doors || this.doorAmount > 0.02;
  }
  private get hw() {
    return this.doorsOut ? CAR.HW_DOORS : CAR.HW;
  }
  get at(): 'start' | 'end' | null {
    if (this.run || this.hop || Math.abs(this.v) > 0.01) return null;
    return near(this.pose, START) ? 'start' : near(this.pose, END) ? 'end' : null;
  }
  get along() {
    const mid = this.pose.x + CAR.MID * Math.cos(this.pose.h);
    // 0 parked at A, 1 parked at B.
    const a = START.x + CAR.MID, b = END.x - CAR.MID;
    return Math.min(1, Math.max(0, (mid - a) / (b - a)));
  }

  /** The page scroll: 0 = parked at A, 1 = at B, in between that share of the way along the run. It drives only
   *  while the car is on the lane (after a drive by hand or a push, Reset puts it back on it). True if it changed. */
  scrollTo(k: number): boolean {
    if (k === this.lastScroll) return false;
    this.lastScroll = k;
    this.scrollGoal = Math.min(1, Math.max(0, k)) * RUN_LENGTH;
    return true;
  }

  stop() {
    this.scrollGoal = null;
    this.run = null;
    this.queueDrive = false;
    this.throttle = 0;
    this.steerIn = 0;
  }

  /** Open or close the doors. Only while standing still, and only where there is room for them to swing out. */
  setDoors(open: boolean): 'open' | 'closed' | 'moving' | 'no-room' {
    if (open === this.doors) return open ? 'open' : 'closed';
    if (open) {
      if (Math.abs(this.v) > 0.01 || this.run || this.hop) return 'moving';
      const why = blockedBy(this.pose, CAR.HW_DOORS);
      if (why) return 'no-room';
    }
    this.doors = open;
    return open ? 'open' : 'closed';
  }

  /** Indicators: the same one again switches it off. */
  setIndicator(k: Exclude<Indicator, null>) {
    this.indicator = this.indicator === k ? null : k;
    this.armed = false;
    return this.indicator;
  }

  /** Drive the lane to the other endpoint (from the start, or back from the end). Returns false if it can't. */
  drive(): boolean {
    const at = this.at;
    if (!this.ignition || !at || this.doorsOut) return false;
    this.push = null;
    const to = at === 'start' ? 'end' : 'start';
    const goal = to === 'end' ? END : START;
    this.scrollGoal = null;
    if (this.reduced) {
      this.pose = { ...goal };
      this.laneS = to === 'end' ? RUN_LENGTH : 0;
      this.v = 0;
      this.steer = 0;
      return true;
    }
    this.run = { segs: RUN, i: 0, left: RUN[0].d, wait: 0, to, goal };
    return true;
  }

  /** Pick the car up and set it down at the start (doors closed first). */
  reset() {
    this.stop();
    this.push = null;
    this.v = 0;
    this.blocked = null;
    this.doors = false;
    if (this.reduced) {
      this.pose = { ...START };
      this.laneS = 0;
      this.steer = 0;
      return;
    }
    this.hop = { t: 0, from: { ...this.pose } };
  }

  /** Advance by dt seconds. Returns true while anything is still changing. */
  step(dt: number): boolean {
    const wasBraking = this.braking;
    this.braking = false;
    const before = this.pose;
    this.scrolled = false;
    const busy = this.stepMotion(dt);
    // Moved some other way: it is on the lane again only when it stands on one of its ends.
    if (!this.scrolled && this.pose !== before) this.laneS = near(this.pose, START) ? 0 : near(this.pose, END) ? RUN_LENGTH : null;
    // Indicators cancel themselves after a turn the way they point, as on a real car.
    const k = this.indicator === 'left' ? 1 : this.indicator === 'right' ? -1 : 0;
    if (k) {
      if (this.steer * k > CAR.SMAX * 0.5) this.armed = true;
      else if (this.armed && this.steer * k < CAR.SMAX * 0.1) {
        this.indicator = null;
        this.armed = false;
      }
    }
    return busy || wasBraking !== this.braking;
  }

  private stepMotion(dt: number): boolean {
    let busy = false;
    // A drive asked for while the doors were still closing goes once they are shut.
    if (this.queueDrive && !this.hop && !this.run && !this.doorsOut) {
      this.queueDrive = false;
      this.drive();
    }
    // Reset: up, across, down (0.7 s).
    if (this.hop) {
      const h = this.hop;
      h.t = Math.min(1, h.t + dt / 0.7);
      const k = h.t * h.t * (3 - 2 * h.t);
      const dh = angle(START.h - h.from.h);
      this.pose = { x: h.from.x + (START.x - h.from.x) * k, y: h.from.y + (START.y - h.from.y) * k, h: h.from.h + dh * k };
      this.lift = Math.sin(Math.PI * h.t);
      this.steer *= 1 - k;
      if (h.t >= 1) {
        this.hop = null;
        this.lift = 0;
        this.pose = { ...START };
        this.steer = 0;
        if (this.queueDrive) {
          this.queueDrive = false;
          this.drive();
        }
      }
      return true;
    }

    // Scrolling the page drives it along the run (a hand or the held keys take over from it).
    if (this.push || this.throttle !== 0 || this.run) this.scrollGoal = null;
    if (this.scrollGoal !== null && this.laneS !== null && !this.doorsOut) return this.stepScroll(dt);

    // A hand moving it: the middle follows the pointer, the nose turns to where it goes.
    if (this.push) {
      const p = this.pose;
      const mid = { x: p.x + CAR.MID * Math.cos(p.h), y: p.y + CAR.MID * Math.sin(p.h) };
      const dx = this.push.x - mid.x, dy = this.push.y - mid.y;
      const dist = Math.hypot(dx, dy);
      this.v = 0;
      if (dist > 0.05) {
        const k = this.reduced ? 1 : 1 - Math.exp(-dt * 14);
        const nx = mid.x + dx * k, ny = mid.y + dy * k;
        let h = p.h;
        if (dist * k > 0.02) {
          let want = Math.atan2(dy, dx);
          // Pulled backwards: it keeps facing the same way.
          if (Math.abs(angle(want - h)) > Math.PI / 2) want += Math.PI;
          h += angle(want - h) * Math.min(1, k * 1.4);
        }
        const next = { x: nx - CAR.MID * Math.cos(h), y: ny - CAR.MID * Math.sin(h), h };
        const why = blockedBy(next, this.hw);
        if (!why) {
          this.rolled += Math.hypot(nx - mid.x, ny - mid.y) * Math.sign(Math.cos(Math.atan2(ny - mid.y, nx - mid.x) - p.h) || 1);
          this.pose = next;
          this.blocked = null;
          busy = true;
        } else this.blocked = why;
      }
      return this.settleSteer(dt, 0) || busy;
    }

    if (this.run) return this.stepRun(dt);

    // Driven by hand: throttle and steering (not with the doors open).
    const want = this.ignition && !this.doorsOut ? this.throttle : 0;
    const sv = Math.sign(this.v);
    if (want !== 0 && (sv === 0 || sv === want)) this.v += want * ACCEL * dt;
    else if (want !== 0) {
      this.v += want * BRAKE * dt;
      this.braking = true;
    } else {
      const dv = COAST * dt;
      this.v = Math.abs(this.v) <= dv ? 0 : this.v - sv * dv;
    }
    this.v = Math.max(-VREV, Math.min(VMAX, this.v));
    busy = this.settleSteer(dt, this.steerIn * CAR.SMAX) || busy;
    if (this.v !== 0) {
      busy = true;
      this.move(this.v * dt, this.steer);
    }
    return busy || want !== 0;
  }

  private scrolled = false;
  /** Follow the scroll along the run: quick enough to keep up with it, slowing as it gets there. Forwards or
   *  backwards along the same path, so scrolling back up drives it back the way it came. */
  private stepScroll(dt: number): boolean {
    this.scrolled = true;
    const from = this.laneS!, goal = this.scrollGoal!;
    const d = goal - from;
    const speed = Math.max(VARC, Math.min(VMAX * 3, Math.abs(d) * 5));
    const ds = this.reduced ? Math.abs(d) : Math.min(Math.abs(d), speed * dt);
    const s = from + Math.sign(d) * ds;
    const at = runPose(s);
    this.rolled += at.dir * (s - from);
    this.v = dt > 0 ? (at.dir * (s - from)) / dt : 0;
    this.pose = s <= 1e-6 ? { ...START } : at.pose;
    this.laneS = s;
    this.blocked = null;
    if (this.reduced) this.steer = at.steer;
    else this.settleSteer(dt * 4, at.steer);
    if (Math.abs(goal - s) < 1e-6) {
      this.scrollGoal = null;
      this.v = 0;
    }
    return true;
  }

  private settleSteer(dt: number, target: number) {
    if (this.steer === target) return false;
    const d = target - this.steer, m = this.reduced ? Infinity : STEER_RATE * dt;
    this.steer = Math.abs(d) <= m ? target : this.steer + Math.sign(d) * m;
    return true;
  }

  /** Roll by ds; stops short at the edge or an object. */
  private move(ds: number, s: number) {
    const next = travel(this.pose, ds, s);
    const why = blockedBy(next, this.hw);
    if (!why) {
      this.pose = next;
      this.rolled += ds;
      this.blocked = null;
      return true;
    }
    // Go as far as it can (halving the step), then stop.
    let lo = 0, hi = 1;
    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      if (blockedBy(travel(this.pose, ds * mid, s), this.hw)) hi = mid;
      else lo = mid;
    }
    this.pose = travel(this.pose, ds * lo, s);
    this.rolled += ds * lo;
    this.v = 0;
    this.blocked = why;
    return false;
  }

  private stepRun(dt: number): boolean {
    const r = this.run!;
    const g = r.segs[r.i];
    // Turn the wheels while standing, then roll the segment with a gentle start and stop.
    if (this.settleSteer(dt, g.s)) return true;
    if (r.wait > 0) {
      r.wait -= dt;
      return true;
    }
    const top = g.s === 0 ? VMAX : VARC;
    const was = Math.abs(this.v);
    const speed = Math.min(top, was + ACCEL * dt, Math.sqrt(2 * ACCEL * r.left) + 0.6);
    // Slowing for the end of a segment: the brake lights come on.
    if (speed < was - 1e-6) this.braking = true;
    const ds = Math.min(r.left, speed * dt);
    this.v = g.dir * speed;
    if (!this.move(g.dir * ds, g.s)) {
      // Something is in the way (should not happen on the lane): stop the run where it is.
      this.run = null;
      return true;
    }
    r.left -= ds;
    if (r.left <= 1e-6) {
      this.v = 0;
      r.i++;
      if (r.i >= r.segs.length) {
        this.pose = { ...r.goal };
        this.run = null;
        return this.settleSteer(dt, 0) || true;
      }
      r.left = r.segs[r.i].d;
      r.wait = 0.18;
    }
    return true;
  }

  status(model: CarStatus['model'], parts: CarParts): CarStatus {
    return {
      model,
      parts,
      ignition: this.ignition,
      lights: this.lights,
      indicator: this.indicator,
      doors: this.doors,
      auto: this.auto,
      at: this.at,
      blocked: this.blocked,
      moving: Math.abs(this.v) > 0.01 || !!this.run || !!this.hop,
      along: this.along,
      steer: this.steer / CAR.SMAX,
    };
  }
}

/** Where the lane's endpoints and line are on the desk (for the drawing's overlay). */
export const LANE = {
  y: LANE_Y + turnEnd.y / 2,
  start: { x: START.x - CAR.BACK, y: START.y },
  end: { x: END.x + CAR.BACK, y: END.y },
};
