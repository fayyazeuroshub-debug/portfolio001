import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { processSteps } from '@/data/studio';
import { inReportPeriod, SCREEN_TABS, weekdayOf } from './deskParts';
import { CAR, CarSim, NO_PARTS, START, type CarParts, type CarStatus } from './deskCar';
import { rigCar, type CarRig } from './deskCarRig';

/**
 * The desk as a real 3D scene (Three.js), drawn with an orthographic camera that matches the
 * isometric drawing exactly, so the SVG overlay (buttons, labels, callouts) lines up with it.
 *
 * Desk coordinates are the drawing's: x along the desk, y towards the viewer, z up (units ≈ cm).
 * World coordinates are Three's: X = x, Y = z, Z = y.
 *
 * Every object is its own group with its own position, rotation, scale, materials, interaction state
 * and animation state. Two looks share the geometry: "line" (paper faces with ink edges and outlines)
 * and "render" (lit colour with soft shadows). Rendering is on demand: frames run only while
 * something is moving.
 */

export type Pt = [number, number];
export type DeskMode = 'line' | 'render';
export type DeskPart = { id: string; part?: string } | null;
export type Desk3DState = {
  openTop: number;
  openBottom: number;
  openLow: number;
  /** Lamp shade tilt: -1 back to 1 forward. */
  lampTilt: number;
  /** Date on the calendar (month 0–11, day 1–31). */
  calY: number;
  calM: number;
  calD: number;
  /** Time on the calendar's strip ("HH:MM") and its zone, or null while a visitor browses other days (the strip
   *  then shows the report period). */
  calTime: string | null;
  calZone: string;
  /** Lamp brightness 0–1 (already eased). */
  lamp: number;
  /** Hovered or focused object id. */
  hover: string | null;
  /** Hovered part inside the object (a book, a key, a date, a card). */
  part: string | null;
  /** Desk object whose content is open (book cover, folio, papers, screen). */
  open: string | null;
  /** 0 → 1 staggered entrance. */
  intro: number;
  /** The car is being moved by hand (drag). */
  dragging: boolean;
  /** 0 = the flat isometric drawing view, 1 = the full 3D view (perspective, lower, turned to the front). */
  view3d: number;
};

/** Drawing units per world unit (the drawing's projection is a scaled true isometric). */
const COS = 0.866;
const SIN = 0.5;
const K = 3.2;
const U = COS * K * Math.SQRT2;
export const P = (x: number, y: number, z: number): Pt => [(x - y) * COS * K, ((x + y) * SIN - z) * K];
/** Desk → world. */
const W = (x: number, y: number, z: number) => new THREE.Vector3(x, z, y);

const INK = '#1b1d1a';
const PAPER = '#F2EFE8';
const STEEL = '#2b2e33';
const OAK = '#c9a77c';
const OAK_LIGHT = '#d6b98f';
const STONE = '#e4dccd';
const SHEET = '#f6f3ed';
const OXIDE = '#1f5a43';

type Box = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
type Mats = { line: THREE.Material | null; render: THREE.Material | null };

/** A value that eases toward its target (exponential, frame-rate independent). */
class Damp {
  v: number;
  t: number;
  constructor(v = 0, public rate = 12) {
    this.v = v;
    this.t = v;
  }
  step(dt: number, instant: boolean) {
    if (instant) this.v = this.t;
    else this.v += (this.t - this.v) * (1 - Math.exp(-dt * this.rate));
    if (Math.abs(this.t - this.v) < 1e-4) this.v = this.t;
    return this.v !== this.t;
  }
}

type DeskObj = {
  id: string;
  group: THREE.Group;
  /** Rest position (world), so lift and entrance add to it. */
  base: THREE.Vector3;
  lift: Damp;
  /** Index for the back-to-front entrance. */
  order: number;
  /** Meshes that define the clickable outline (defaults to every mesh). */
  hit?: THREE.Object3D[];
  shown?: () => boolean;
};

/** Bottom edge of the monitor's picture (desk z); the picture is 60 × 34. */
const SCREEN_Z0 = 83.76;
/** Centre of the phone's screen, from the foot of its stand (desk y and z). */
const PHONE = { y: 0.83, z: 11.05 };
/** The power button on the monitor's foot. */
const POWER_AT: [number, number, number] = [84, 20.5, 77.4];

export type Desk3D = ReturnType<typeof createDesk3D>;

/** The imported models (desk, monitor, keyboard, calendar): geometry by part name, in desk coordinates. */
export type DeskSet = {
  parts: Map<string, { geometry: THREE.BufferGeometry; position: THREE.Vector3 }>;
  keys: THREE.Texture;
  calendar: THREE.Texture;
  calendarLine: THREE.Texture;
};

export async function loadDeskSet(): Promise<DeskSet> {
  const tl = new THREE.TextureLoader();
  const tex = async (url: string) => {
    const t = await tl.loadAsync(url);
    t.flipY = false; // glTF texture coordinates
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const [gltf, keys, calendar, calendarLine] = await Promise.all([
    new GLTFLoader().loadAsync('/models/desk-set.glb'),
    tex('/models/desk-keys.webp'),
    tex('/models/desk-calendar.webp'),
    tex('/models/desk-calendar-line.webp'),
  ]);
  const parts: DeskSet['parts'] = new Map();
  // Read names from the file itself: the loader rewrites characters such as ":".
  const nodes = (gltf.parser.json.nodes ?? []) as { name: string }[];
  await Promise.all(
    nodes.map(async (n, i) => {
      const m = (await gltf.parser.getDependency('node', i)) as THREE.Mesh;
      parts.set(n.name, { geometry: m.geometry, position: m.position.clone() });
    }),
  );
  return { parts, keys, calendar, calendarLine };
}

export function createDesk3D(host: HTMLElement, opts: { onHulls: () => void; reduced: boolean; set: DeskSet }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Shadows are redrawn only when something on the desk moves, not when only the camera does.
  renderer.shadowMap.autoUpdate = false;
  renderer.debug.checkShaderErrors = false; // reading the logs stalls the page
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
  camera.position.copy(new THREE.Vector3(1, 1, 1).normalize().multiplyScalar(900));
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  // The 3D view: a perspective camera that starts out matching the flat drawing (a very narrow lens from far
  // away) and then widens, comes round to the front and drops lower as the scroll goes on.
  const persp = new THREE.PerspectiveCamera(1, 1, 1, 4000);
  let cam: THREE.Camera = camera;
  const cam3d = new Damp(0, 7);
  let pixelBoost = 1;

  let mode: DeskMode = 'line';
  const instant = opts.reduced;
  const all: { mesh: THREE.Object3D; mats: Mats }[] = [];
  const edgeLines: LineSegments2[] = [];
  const outlines: THREE.Mesh[] = [];
  const objs = new Map<string, DeskObj>();
  const anims: (() => boolean)[] = [];
  const disposables: { dispose: () => void }[] = [];
  const textures: { tex: THREE.CanvasTexture; draw: () => void }[] = [];

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight('#fbf8f2', '#b9b0a2', 1.55);
  const sun = new THREE.DirectionalLight('#ffffff', 1.9);
  // From the back left and above, like the drawing's face tones (top light, front mid, right dark).
  sun.position.copy(W(-60, -10, 200));
  sun.target.position.copy(W(80, 40, 70));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 1, far: 600 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.4;
  sun.shadow.radius = 4;
  sun.shadow.intensity = 0.6;
  scene.add(hemi, sun, sun.target);

  /* ---------- materials ---------- */
  const inkLine = new LineMaterial({ color: INK, linewidth: 1.15, worldUnits: false });
  const inkLineSoft = new LineMaterial({ color: INK, linewidth: 0.9, transparent: true, opacity: 0.42, worldUnits: false });
  const dashLine = new LineMaterial({ color: INK, linewidth: 0.9, dashed: true, dashSize: 3, gapSize: 4, transparent: true, opacity: 0.4, worldUnits: false });
  const paperBasic = () => new THREE.MeshBasicMaterial({ color: PAPER, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const lit = (color: string, o: { rough?: number; metal?: number; emissive?: string } = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.78, metalness: o.metal ?? 0, emissive: o.emissive ?? '#000000', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  disposables.push(inkLine, inkLineSoft, dashLine);

  /** Ink outline for curved shapes in the line look (inverted hull pushed out along the normals). */
  const outlineMat = (w: number) => {
    const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${w.toFixed(3)};`);
    };
    disposables.push(m);
    return m;
  };
  const outline05 = outlineMat(0.32);

  const register = (mesh: THREE.Mesh, mats: Mats, o: { shadow?: boolean; edges?: number | false; outline?: boolean; edgeGeo?: THREE.BufferGeometry } = {}) => {
    mesh.userData.mats = mats;
    all.push({ mesh, mats });
    if (o.shadow !== false) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    if (o.edges !== false) {
      const eg = new THREE.EdgesGeometry(o.edgeGeo ?? mesh.geometry, o.edges ?? 1);
      const lg = new LineSegmentsGeometry().fromEdgesGeometry(eg);
      eg.dispose();
      const l = new LineSegments2(lg, inkLine);
      l.userData.edge = true;
      l.raycast = () => {};
      mesh.add(l);
      edgeLines.push(l);
    }
    if (o.outline) {
      const ol = new THREE.Mesh(mesh.geometry, outline05);
      ol.userData.outline = true;
      ol.raycast = () => {};
      mesh.add(ol);
      outlines.push(ol);
    }
    return mesh;
  };

  /** A box in desk coordinates, as a mesh centred in its parent group's space (parent origin = `origin`). */
  /** Boxes have softly rounded edges (radius `r`, capped by their thinnest side). The ink edges in the
   *  drawing come from a sharp box of the same size, so the line look stays crisp. */
  const box = (b: Box, color: string, o: { origin?: THREE.Vector3; topColor?: string; rough?: number; metal?: number; r?: number } = {}) => {
    const [x0, x1, y0, y1, z0, z1] = b;
    const sx = x1 - x0, sy = z1 - z0, sz = y1 - y0;
    const r = Math.min(o.r ?? 0.45, Math.min(sx, sy, sz) * 0.3);
    const round = r > 0.04;
    const geo = round ? new RoundedBoxGeometry(sx, sy, sz, 2, r) : new THREE.BoxGeometry(sx, sy, sz);
    const edgeGeo = round ? new THREE.BoxGeometry(sx, sy, sz) : undefined;
    const render = o.topColor
      ? // Box face order: +X, -X, +Y (top), -Y, +Z, -Z.
        [0, 1, 2, 3, 4, 5].map((i) => lit(i === 2 ? o.topColor! : color, o))
      : lit(color, o);
    const m = new THREE.Mesh(geo, render as THREE.Material);
    const c = W((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    if (o.origin) c.sub(o.origin);
    m.position.copy(c);
    register(m, { line: paperBasic(), render: Array.isArray(render) ? (render as unknown as THREE.Material) : render }, { edgeGeo });
    edgeGeo?.dispose();
    m.userData.multi = Array.isArray(render) ? render : null;
    return m;
  };

  /** A cylinder standing on desk point (x, y, z0). */
  const cyl = (x: number, y: number, z0: number, h: number, r: number, color: string, o: { origin?: THREE.Vector3; r2?: number; seg?: number; rough?: number; metal?: number } = {}) => {
    const geo = new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg ?? 28);
    const m = new THREE.Mesh(geo, lit(color, o));
    const c = W(x, y, z0 + h / 2);
    if (o.origin) c.sub(o.origin);
    m.position.copy(c);
    register(m, { line: paperBasic(), render: m.material as THREE.Material }, { edges: 30, outline: true });
    return m;
  };

  /** A rod between two desk points. */
  const rod = (a: [number, number, number], b: [number, number, number], r: number, color: string, origin?: THREE.Vector3) => {
    const A = W(...a), B = W(...b);
    const len = A.distanceTo(B);
    const geo = new THREE.CylinderGeometry(r, r, len, 12);
    const m = new THREE.Mesh(geo, lit(color, { rough: 0.45, metal: 0.4 }));
    m.position.copy(A.clone().add(B).multiplyScalar(0.5));
    if (origin) m.position.sub(origin);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    register(m, { line: new THREE.MeshBasicMaterial({ color: INK }), render: m.material as THREE.Material }, { edges: false });
    return m;
  };

  /** A flat printed surface (canvas texture) lying on a face: 'front' faces the viewer (+y), 'top' faces up. */
  const decal = (
    face: 'front' | 'top',
    at: [number, number, number],
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D, ppu: number) => void,
    origin?: THREE.Vector3,
    ppu = 16,
  ) => {
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(w * ppu);
    cv.height = Math.ceil(h * ppu);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const redraw = () => {
      const g = cv.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, cv.width, cv.height);
      g.save();
      g.scale(ppu, ppu);
      draw(g, ppu);
      g.restore();
      tex.needsUpdate = true;
    };
    redraw();
    textures.push({ tex, draw: redraw });
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const [x, y, z] = at; // top-left corner in desk coordinates
    if (face === 'front') m.position.copy(W(x + w / 2, y + 0.06, z - h / 2));
    else {
      m.rotation.x = -Math.PI / 2;
      m.position.copy(W(x + w / 2, y + h / 2, z + 0.06));
    }
    if (origin) m.position.sub(origin);
    m.renderOrder = 2;
    m.userData.decal = true;
    disposables.push(tex, mat, m.geometry);
    return { mesh: m, redraw };
  };

  /** A part of the imported desk set, placed relative to its object's origin. */
  const model = (
    name: string,
    color: string,
    origin: THREE.Vector3,
    o: { rough?: number; metal?: number; map?: THREE.Texture; lineMap?: THREE.Texture; edges?: number | false; outline?: boolean; shadow?: boolean; ink?: boolean } = {},
  ) => {
    const p = opts.set.parts.get(name);
    if (!p) throw new Error(`Desk set: missing ${name}`);
    const mat = lit(color, o);
    if (o.map) mat.map = o.map;
    const line = o.lineMap
      ? new THREE.MeshBasicMaterial({ map: o.lineMap, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
      : o.ink
        ? new THREE.MeshBasicMaterial({ color: INK })
        : paperBasic();
    const m = new THREE.Mesh(p.geometry, mat);
    m.position.copy(p.position).sub(origin);
    return register(m, { line, render: mat }, { edges: o.edges, outline: o.outline, shadow: o.shadow });
  };

  /** New object group, placed at a world origin. */
  let order = 0;
  const object = (id: string, origin: THREE.Vector3, o: { shown?: () => boolean } = {}) => {
    const group = new THREE.Group();
    group.position.copy(origin);
    group.userData.id = id;
    scene.add(group);
    const ob: DeskObj = { id, group, base: origin.clone(), lift: new Damp(0, 14), order: order++, shown: o.shown };
    objs.set(id, ob);
    return ob;
  };

  /* ---------- fonts for the printed surfaces ---------- */
  const cssFont = (v: string, fallback: string) => {
    const f = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    return f || fallback;
  };
  const MONO = () => cssFont('--font-mono', 'ui-monospace, monospace');
  const DISPLAY = () => cssFont('--font-display', 'system-ui, sans-serif');

  /* ---------- state ---------- */
  const st: Desk3DState = { openTop: 0, openBottom: 0, openLow: 0, lamp: 0, lampTilt: 0, calY: 2026, calM: 7, calD: 15, calTime: null, calZone: '', hover: null, part: null, open: null, intro: 1, dragging: false, view3d: 0 };

  /* ======================= the scene ======================= */

  // Floor: colour plate in the render, a dashed outline in the drawing.
  const floorGeo = new THREE.PlaneGeometry(198, 118);
  const floor = new THREE.Mesh(floorGeo, lit('#e6e1d8', { rough: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.copy(W(87, 45, 0));
  floor.receiveShadow = true;
  floor.userData.mats = { line: null, render: floor.material };
  all.push({ mesh: floor, mats: floor.userData.mats });
  scene.add(floor);
  {
    const corners = [W(-12, -14, 0.05), W(186, -14, 0.05), W(186, 104, 0.05), W(-12, 104, 0.05)];
    const seg: number[] = [];
    corners.forEach((c, i) => {
      const n = corners[(i + 1) % 4];
      seg.push(c.x, c.y, c.z, n.x, n.y, n.z);
    });
    const g = new LineSegmentsGeometry().setPositions(seg);
    const l = new LineSegments2(g, dashLine);
    l.computeLineDistances();
    l.userData.lineOnly = true;
    scene.add(l);
  }

  // Lead map: a pinboard on a steel stand. Its cards sit in the five pipeline stages; each lifts on hover.
  let hoverCol = -1;
  const map = object('map', W(141, -14.5, 111));
  const mapCards: THREE.Mesh[][] = [];
  {
    const o = map.group.position;
    map.group.add(box([110, 112, -18, -16, 0, 86], STEEL, { origin: o, rough: 0.45, metal: 0.4 }));
    map.group.add(box([170, 172, -18, -16, 0, 86], STEEL, { origin: o, rough: 0.45, metal: 0.4 }));
    map.group.add(box([104, 178, -16, -13, 84, 138], STEEL, { origin: o, rough: 0.45, metal: 0.4 }));
    const cols = processSteps.length;
    const colW = 66 / cols;
    map.group.add(
      decal('front', [106, -13, 136], 70, 50, (g) => {
        g.fillStyle = '#f3f0ea';
        g.fillRect(0, 0, 70, 50);
        g.strokeStyle = INK;
        g.lineWidth = 0.18;
        g.strokeRect(0.1, 0.1, 69.8, 49.8);
        g.fillStyle = INK;
        g.font = `3.2px ${MONO()}`;
        g.fillText('PIPELINE BOARD', 3, 5.2);
        g.font = `1.45px ${MONO()}`;
        processSteps.forEach((s, i) => {
          const x = 2 + i * colW;
          g.fillStyle = i === hoverCol ? OXIDE : INK;
          g.fillText(s.n, x + 0.6, 8.6);
          g.fillText(s.title.toUpperCase(), x + 0.6, 10.5);
          if (i) {
            g.strokeStyle = 'rgba(22,24,27,0.45)';
            g.setLineDash([0.8, 0.8]);
            g.beginPath();
            g.moveTo(x, 7.5);
            g.lineTo(x, 48);
            g.stroke();
            g.setLineDash([]);
          }
        });
      }, o).mesh,
    );
    // Cards: a few per stage, fewer as the pipeline narrows (a picture of the funnel, not data).
    const counts = [4, 3, 3, 2, 1];
    counts.forEach((n, c) => {
      const list: THREE.Mesh[] = [];
      for (let i = 0; i < n; i++) {
        const x0 = 106 + 2 + c * colW + 1.2;
        const z1 = 136 - 12.5 - i * 8.6;
        const card = box([x0, x0 + colW - 2.4, -13, -12.2, z1 - 6.4, z1], i === 0 && c === 4 ? OXIDE : SHEET, { origin: o, rough: 0.9 });
        card.userData.part = String(c);
        card.userData.rest = card.position.clone();
        map.group.add(card);
        list.push(card);
      }
      mapCards.push(list);
    });
    // Brushed aluminium frame, a marker tray with two markers, and floor feet on the stand.
    const alu = { origin: o, rough: 0.32, metal: 0.65, r: 0.5 };
    const ALU = '#b9bcbf';
    map.group.add(box([104, 178, -13.2, -11.8, 136.3, 138.2], ALU, alu));
    map.group.add(box([104, 178, -13.2, -11.8, 83.8, 85.7], ALU, alu));
    map.group.add(box([104, 105.7, -13.2, -11.8, 85.7, 136.3], ALU, alu));
    map.group.add(box([176.3, 178, -13.2, -11.8, 85.7, 136.3], ALU, alu));
    map.group.add(box([112, 170, -11.8, -8.6, 83.6, 84.8], ALU, alu));
    map.group.add(box([112, 170, -9.2, -8.4, 84.8, 86.2], ALU, { ...alu, r: 0.3 }));
    map.group.add(rod([120, -10.3, 85.6], [129, -10.3, 85.6], 0.55, OXIDE, o));
    map.group.add(rod([131, -10.1, 85.6], [139.5, -10.1, 85.6], 0.55, INK, o));
    map.group.add(box([108.5, 113.5, -23, -9, 0, 2.2], STEEL, { origin: o, rough: 0.45, metal: 0.4, r: 0.8 }));
    map.group.add(box([168.5, 173.5, -23, -9, 0, 2.2], STEEL, { origin: o, rough: 0.45, metal: 0.4, r: 0.8 }));
  }
  const mapDecal = map.group.children.find((c) => c.userData.decal);

  // Desk: an oak workstation with a three-drawer pedestal. Not a button itself.
  const desk = object('desk', W(80, 40, 36));
  {
    const o = desk.group.position;
    const frame = model('desk-frame', OAK, o, { rough: 0.7, edges: 20 });
    // Its panels are single sheets in places, so both sides are drawn.
    for (const m of [frame.userData.mats.line, frame.userData.mats.render] as THREE.Material[]) m.side = THREE.DoubleSide;
    desk.group.add(frame);
    desk.group.add(model('desk-pedestal', OAK, o, { rough: 0.7, edges: 20 }));
    desk.group.add(model('desk-inner', '#5b4a37', o, { rough: 0.9, edges: 20 }));
    desk.group.add(model('desk-top', '#dcc6a3', o, { rough: 0.6, edges: 20 }));
    // The pedestal's back, seen when a drawer is out.
    desk.group.add(box([7.3, 52.3, 27.8, 28.4, 26.4, 73.8], '#5b4a37', { origin: o, rough: 0.9 }));
  }

  // Drawers: the front, its handle and an open box behind it slide out together along +y.
  const drawers = (['drawer-top', 'drawer-bottom', 'drawer-low'] as const).map((id, i) => {
    const z = 66 - i * 15.7;
    const ob = object(id, W(29.8, 77, z));
    const o = ob.group.position;
    const front = model(`drawer${i}-front`, OAK_LIGHT, o, { rough: 0.65, edges: 20 });
    const handle = model(`drawer${i}-handle`, STEEL, o, { rough: 0.3, metal: 0.6, edges: false, ink: true });
    const inner = model(`drawer${i}-box`, '#b39468', o, { rough: 0.85, edges: 20 });
    (inner.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    const tag = decal('front', [25, 78.42, z + 0.2], 9.6, 3.6, (g) => {
      g.fillStyle = SHEET;
      g.fillRect(0, 0, 9.6, 3.6);
      g.strokeStyle = INK;
      g.lineWidth = 0.15;
      g.strokeRect(0.1, 0.1, 9.4, 3.4);
      g.fillStyle = INK;
      g.font = `2.1px ${MONO()}`;
      g.textAlign = 'center';
      g.fillText(['BIDS', 'CLIENTS', 'NOTES'][i], 4.8, 2.55);
    }, o).mesh;
    ob.group.add(inner, front, handle, tag);
    // The clickable outline is the front only.
    ob.hit = [front, handle];
    return ob;
  });
  // What is inside rides with its drawer: what goes into a bid, what belongs to clients, what is kept for reference.
  const contents: DeskObj[][] = [[], [], []];
  /** How far each drawer is out (0–1): opened, or eased out a little under the pointer. */
  const pull = [0, 0, 0];
  const peek = [new Damp(0, 9), new Damp(0, 9), new Damp(0, 9)];
  /** Put an object away: its origin moves to a place in drawer `i`. */
  const stow = (ob: DeskObj, i: number, at?: [number, number, number], scale = 1) => {
    if (at) ob.base.copy(W(...at));
    ob.group.scale.setScalar(scale);
    ob.shown = () => pull[i] > 0.02;
    contents[i].push(ob);
  };
  // Top drawer: the CV folder (the proposal folio sits beside it, below).
  const cvObj = object('cv', W(20, 61, 60));
  {
    const o = cvObj.group.position;
    cvObj.group.add(box([10.5, 29, 49, 74, 59.4, 60.6], STEEL, { origin: o, rough: 0.5, r: 0.3 }));
    cvObj.group.add(box([11.2, 28.4, 49.8, 73.2, 60.6, 61.4], SHEET, { origin: o, rough: 0.95, r: 0.1 }));
    cvObj.group.add(box([10.5, 29, 49, 74, 61.4, 62.2], OXIDE, { origin: o, rough: 0.55, r: 0.3 }));
    cvObj.group.add(
      decal('top', [13, 54, 62.2], 13.5, 9, (g) => {
        g.fillStyle = SHEET;
        g.fillRect(0, 0, 13.5, 9);
        g.fillStyle = INK;
        g.font = `600 5.4px ${DISPLAY()}`;
        g.fillText('CV', 2, 6.4);
      }, o).mesh,
    );
    stow(cvObj, 0);
  }
  // Middle drawer: the case files (the contact cards sit beside them, below).
  const caseObj = object('casefiles', W(20, 61, 45));
  {
    const o = caseObj.group.position;
    ['#2f5d47', STEEL, '#b9ab95'].forEach((c, i) => caseObj.group.add(box([10 + i, 28.5 + i, 51 - i, 74.5 - i, 43.6 + i * 1.7, 45.1 + i * 1.7], c, { origin: o })));
    caseObj.group.add(
      decal('top', [14.5, 54, 48.5], 14, 6.5, (g) => {
        g.fillStyle = SHEET;
        g.fillRect(0, 0, 14, 6.5);
        g.fillStyle = INK;
        g.font = `3px ${MONO()}`;
        g.fillText('CASES', 2.5, 4.3);
      }, o).mesh,
    );
    stow(caseObj, 1);
  }
  // Bottom drawer: pens, sticky notes and a stapler behind the books and the notebook (below).
  const spares = object('spares', W(30, 41, 29));
  {
    const o = spares.group.position;
    ['#d9c27a', '#9db8a4'].forEach((c, i) => spares.group.add(box([10.5 + i * 8.4, 17.5 + i * 8.4, 38.6, 45.6, 27.8, 30 - i * 0.6], c, { origin: o, rough: 0.95, r: 0.15 })));
    [OXIDE, INK, '#9a7b3a'].forEach((c, i) => spares.group.add(rod([28.5, 39.6 + i * 2.5, 28.7], [41, 40 + i * 2.5, 28.7], 0.8, c, o)));
    spares.group.add(box([44, 47.6, 37, 46.4, 27.8, 28.8], STEEL, { origin: o, rough: 0.4, metal: 0.4 }));
    spares.group.add(box([44.3, 47.3, 37, 45.8, 29.4, 31.2], STEEL, { origin: o, rough: 0.4, metal: 0.4, r: 0.8 }));
    stow(spares, 2);
  }

  // Book stack: three books; the hovered one lifts, and the top cover opens when the stack is opened.
  const books = object('books', W(21, 21, 81));
  const bookMeshes: THREE.Group[] = [];
  let cover: THREE.Group | null = null;
  const bookPages: THREE.Group[] = [];
  {
    const o = books.group.position;
    const specs: [Box, string][] = [
      [[8, 34, 12, 30, 76, 80], '#1f5a43'],
      [[10, 32, 13, 29, 80, 83], STEEL],
      [[9, 31, 14, 28, 83, 87], '#b9ab95'],
    ];
    const PAGES = '#f3efe6';
    specs.forEach(([b, c], i) => {
      const g = new THREE.Group();
      g.userData.part = String(i);
      books.group.add(g);
      // Each book: a back board, a rounded spine on the left, a page block set in from the boards, a cover.
      const [x0, x1, y0, y1, z0, z1] = b;
      g.add(box([x0, x1, y0, y1, z0, z0 + 0.55], c, { origin: o, r: 0.25 }));
      g.add(box([x0, x0 + 1, y0, y1, z0, z1], c, { origin: o, r: 0.45 }));
      g.add(box([x0 + 0.7, x1 - 0.5, y0 + 0.45, y1 - 0.45, z0 + 0.5, z1 - 0.5], PAGES, { origin: o, rough: 0.95, r: 0.15 }));
      if (i < 2) {
        g.add(box([x0, x1, y0, y1, z1 - 0.55, z1], c, { origin: o, r: 0.25 }));
      } else {
        // The top book's cover is hinged on its spine (x0) edge.
        const hinge = new THREE.Group();
        hinge.position.copy(W(b[0], (b[2] + b[3]) / 2, b[5] - 0.3).sub(o));
        g.add(hinge);
        const c0 = W(b[0], (b[2] + b[3]) / 2, b[5] - 0.3);
        const cv = box([b[0], b[1], b[2], b[3], b[5] - 0.6, b[5]], c, { origin: c0, r: 0.25 });
        cv.userData.part = String(i);
        hinge.add(cv);
        hinge.add(
          decal('top', [b[0] + 3, b[2] + 4, b[5]], 14, 6, (gx) => {
            gx.fillStyle = INK;
            gx.font = `2.6px ${MONO()}`;
            gx.fillText('SKILLS', 0.5, 3.6);
          }, c0).mesh,
        );
        cover = hinge;
        // Loose pages under the cover that turn after it.
        for (let k = 0; k < 3; k++) {
          const pg = new THREE.Group();
          const at = W(b[0] + 0.8, (b[2] + b[3]) / 2, b[5] - 0.62 - k * 0.05);
          pg.position.copy(at).sub(o);
          pg.add(box([b[0] + 0.8, b[1] - 0.6, b[2] + 0.6, b[3] - 0.6, b[5] - 0.68 - k * 0.05, b[5] - 0.64 - k * 0.05], '#fbf8f1', { origin: at, rough: 0.95 }));
          g.add(pg);
          bookPages.push(pg);
        }
      }
      bookMeshes.push(g);
    });
  }
  stow(books, 2, [20, 56.8, 31.6], 0.76);
  const bookLift = [new Damp(0, 14), new Damp(0, 14), new Damp(0, 14)];
  const coverOpen = new Damp(0, 7);

  // Calendar: a wooden perpetual calendar. Two digit cubes, three month bars and a weekday block turn
  // (and swap places) to show the date; the brass strip on the base marks the report period.
  const calendar = object('calendar', W(27, 51, 80));
  const BAR_LIFT = 3.2;
  const turning: { mesh: THREE.Mesh; faces: Map<number, THREE.Quaternion>; q: THREE.Quaternion; p: THREE.Vector3 }[] = [];
  /** The strip's time: what it shows, and the time it is sliding from (t: 0 → 1). */
  const clock: { shown: string | null; from: string | null; t: number; zone: string } = { shown: null, from: null, t: 1, zone: '' };
  let calKey = '';
  let inReport = false;
  const calStrip = (() => {
    const o = calendar.group.position;
    const print = { rough: 0.7, map: opts.set.calendar, lineMap: opts.set.calendarLine, edges: 30 as const };
    calendar.group.add(model('calendar-base', '#6b4a33', o, { rough: 0.6, edges: 30 }));
    // The month bars stand on a riser, clear of the cubes in front.
    calendar.group.add(box([21.4, 32.6, 46.5, 48.5, 79.7, 79.75 + BAR_LIFT], '#6b4a33', { origin: o, rough: 0.6, r: 0.1 }));
    calendar.group.add(model('calendar-brass', '#b08d4a', o, { rough: 0.3, metal: 0.7, edges: false }));
    // Which print sits on which face, and the turn that brings that face to the front, upright.
    const add = (name: string, part: string, cell: (u: number, v: number) => number) => {
      const mesh = model(name, '#ffffff', o, print);
      mesh.userData.part = part;
      if (part === 'month') mesh.position.y += BAR_LIFT;
      calendar.group.add(mesh);
      const faces = new Map<number, THREE.Quaternion>();
      const g = mesh.geometry, pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv');
      for (let i = 0; i + 3 < pos.count; i += 4) {
        const v = (uv.getY(i) + uv.getY(i + 2)) / 2;
        if (v > 0.65) continue; // plain ends
        const n = new THREE.Vector3().fromBufferAttribute(nor, i).normalize();
        const up = new THREE.Vector3().fromBufferAttribute(pos, i + 3).sub(new THREE.Vector3().fromBufferAttribute(pos, i)).normalize();
        const right = new THREE.Vector3().crossVectors(up, n);
        faces.set(cell((uv.getX(i) + uv.getX(i + 1)) / 2, v), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n)).normalize().invert());
      }
      turning.push({ mesh, faces, q: new THREE.Quaternion(), p: mesh.position.clone() });
      return mesh;
    };
    add('calendar-cubeA', 'day', (u) => [0, 1, 2, 3, 4, 5][Math.floor(u * 6)]);
    add('calendar-cubeB', 'day', (u) => [0, 1, 2, 6, 7, 8][Math.floor(u * 6)]);
    // Months are printed in three rows of four (JAN–APR, MAY–AUG, SEP–DEC).
    [0, 1, 2].forEach((b) => add(`calendar-bar${b}`, 'month', (u, v) => Math.round((v - 0.372) / 0.078) * 4 + Math.floor(u * 4)));
    add('calendar-weekday', 'weekday', (u) => Math.floor(u * 7));
    // The strip on the base's front: the time (live) or the report period (while browsing other days).
    // A changed digit slides up out of its window as the new one comes in; the others stay still.
    const SW = 22.6, SH = 3.55;
    const d = decal('front', [15.7, 56.34, 79.7], SW, SH, (g) => {
      const live = clock.shown != null;
      g.fillStyle = !live && inReport ? OXIDE : '#c9a96a';
      g.fillRect(0, 0, SW, SH);
      g.fillStyle = !live && inReport ? '#f9f7f2' : INK;
      if (!live) {
        g.font = `600 1.45px ${MONO()}`;
        g.fillText('REPORT · 15–27 AUG 2026', 0.9, 2.3);
        return;
      }
      const from = clock.from ?? clock.shown!, to = clock.shown!;
      const k = clock.t * clock.t * (3 - 2 * clock.t);
      g.font = `800 2.9px ${MONO()}`;
      const cw = g.measureText('0').width;
      for (let i = 0; i < to.length; i++) {
        const x = 0.9 + i * cw;
        if (clock.from == null || from[i] === to[i] || k >= 1) g.fillText(to[i], x, 2.85);
        else {
          g.fillText(from[i] ?? '', x, 2.85 - k * SH);
          g.fillText(to[i], x, 2.85 + (1 - k) * SH);
        }
      }
      g.font = `700 1.45px ${MONO()}`;
      g.textAlign = 'right';
      g.fillText(st.calZone, SW - 0.8, 2.3);
      g.textAlign = 'left';
    }, o, 40);
    calendar.group.add(d.mesh);
    return d;
  })();
  const slot = { units: turning[0].p.clone(), tens: turning[1].p.clone(), bars: [2, 3, 4].map((i) => turning[i].p.clone()) };
  /** Turn towards the date in the state; returns true while anything is still moving. */
  function stepCalendar(dt: number) {
    const { calM, calD } = st;
    const key = `${st.calY}|${calM}|${calD}`;
    const first = calKey === '';
    if (key !== calKey) {
      calKey = key;
      const tens = Math.floor(calD / 10), units = calD % 10;
      // The cubes share 0–2; a 6 upside down is a 9. Swap them when the units digit is only on the other cube.
      const [a, b] = turning;
      const has = (t: (typeof turning)[number], n: number) => t.faces.has(n === 9 ? 6 : n);
      const swap = !(has(a, units) && has(b, tens));
      const show = (t: (typeof turning)[number], n: number) => {
        t.q.copy(t.faces.get(n === 9 ? 6 : n) ?? t.q);
        if (n === 9) t.q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI));
      };
      show(a, swap ? tens : units);
      show(b, swap ? units : tens);
      a.p.copy(swap ? slot.tens : slot.units);
      b.p.copy(swap ? slot.units : slot.tens);
      // The bar with the current month goes on top of the stack.
      const cur = [2, 3, 4].findIndex((i) => turning[i].faces.has(calM));
      let low = 0;
      for (let i = 0; i < 3; i++) {
        const t = turning[2 + i];
        t.p.copy(slot.bars[i === cur ? 2 : low++]);
        if (i === cur) t.q.copy(t.faces.get(calM) ?? t.q);
      }
      const wd = weekdayOf({ y: st.calY, m: calM, d: calD });
      turning[5].q.copy(turning[5].faces.get(wd) ?? turning[5].q);
      const now = inReportPeriod({ y: st.calY, m: calM, d: calD });
      if (now !== inReport) {
        inReport = now;
        calStrip.redraw();
      }
    }
    let moving = false;
    const k = instant || first ? 1 : 1 - Math.exp(-dt * 9);
    for (const t of turning) {
      t.mesh.quaternion.slerp(t.q, k);
      // (Unit quaternions only: otherwise the angle never reaches zero and the desk would redraw for ever.)
      const ang = t.mesh.quaternion.angleTo(t.q);
      const side = Math.abs(t.p.x - t.mesh.position.x);
      t.mesh.position.x += (t.p.x - t.mesh.position.x) * k;
      // Swapping or turning pieces lift out of the tray so they clear each other.
      const hop = Math.min(3.4, Math.sin(Math.min(Math.PI, ang)) * 1.6 + side * 0.7);
      const y = t.p.y + (ang > 0.02 || side > 0.05 ? hop : 0);
      t.mesh.position.y += (y - t.mesh.position.y) * (instant || first ? 1 : 1 - Math.exp(-dt * 16));
      t.mesh.position.z = t.p.z + (turning.indexOf(t) === 0 ? Math.min(5, side * 1.6) : 0);
      if (ang > 0.004 || side > 0.01 || Math.abs(t.p.y - t.mesh.position.y) > 0.01) moving = true;
      else {
        t.mesh.quaternion.copy(t.q);
        t.mesh.position.copy(t.p);
      }
    }
    return moving;
  }

  /** The strip's time follows the state; a changed digit slides over 0.35 s (at once with reduced motion). */
  function stepClock(dt: number) {
    const next = st.calTime;
    if (next !== clock.shown || st.calZone !== clock.zone) {
      const slide = !instant && clock.shown != null && next != null && st.calZone === clock.zone;
      clock.from = slide ? clock.shown : null;
      clock.t = slide ? 0 : 1;
      clock.shown = next;
      clock.zone = st.calZone;
      calStrip.redraw();
      return slide;
    }
    if (clock.t >= 1) return false;
    clock.t = Math.min(1, clock.t + dt / 0.35);
    if (clock.t >= 1) clock.from = null;
    calStrip.redraw();
    return clock.t < 1;
  }

  // Monitor screen: printed in the 3D view (the SVG overlay draws it in the flat drawing).
  const screenCv = document.createElement('canvas');
  screenCv.width = 1536;
  screenCv.height = 870;
  const screenTex = new THREE.CanvasTexture(screenCv);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;
  disposables.push(screenTex);
  let screenKey = '';
  const BARS = [7, 5, 8, 1, 7, 4, 8, 4, 7, 8];
  const LINE = [13, 21, 18, 20, 23, 6, 24, 18, 10, 10];
  function drawScreen(screen: number, power: number) {
    const tab = st.hover === 'monitor' ? st.part : null;
    const key = `${screen.toFixed(3)}|${power.toFixed(3)}|${tab}`;
    if (key === screenKey) return;
    screenKey = key;
    const g = screenCv.getContext('2d');
    if (!g) return;
    const s = screenCv.width / 60;
    g.save();
    g.scale(s, s);
    g.fillStyle = '#f9f7f2';
    g.fillRect(0, 0, 60, 34);
    g.fillStyle = INK;
    g.font = `3.6px ${DISPLAY()}`;
    g.fillText('Dealflow OS', 3, 5.6);
    SCREEN_TABS.forEach((tb) => {
      const on = tab === tb.app;
      g.fillStyle = on ? OXIDE : 'rgba(31,90,67,0.1)';
      g.fillRect(tb.x, 8, tb.w - 0.6, 3.8);
      g.fillStyle = on ? '#f9f7f2' : OXIDE;
      g.font = `1.75px ${MONO()}`;
      g.fillText(tb.label, tb.x + 1, 10.55);
    });
    BARS.forEach((b, i) => {
      const h = b * 1.5 * easeOut(screen * 1.7 - i * 0.07);
      g.fillStyle = '#2a2d31';
      g.fillRect(4 + i * 5, 30 - h, 2.4, h);
    });
    const k = Math.min(1, Math.max(0, (screen - 0.3) / 0.7));
    if (k > 0) {
      g.strokeStyle = '#5e9479';
      g.lineWidth = 0.6;
      g.lineJoin = 'round';
      g.beginPath();
      const n = (LINE.length - 1) * k;
      for (let i = 0; i <= Math.ceil(n); i++) {
        const j = Math.min(i, n);
        const i0 = Math.floor(j), f = j - i0;
        const v = LINE[i0] + ((LINE[Math.min(i0 + 1, LINE.length - 1)] ?? 0) - LINE[i0]) * f;
        const x = 5.2 + j * 5, y = 30 - v * 0.66;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    if (power < 1) {
      // Power-on: dark, a bright line opening to the full picture, then the content.
      if (power < 0.5) {
        g.fillStyle = '#111214';
        g.fillRect(0, 0, 60, 34);
      }
      const open = Math.min(1, Math.max(0, (power - 0.12) / 0.38));
      g.globalAlpha = power < 0.12 ? power / 0.12 : power < 0.5 ? 1 : 1 - (power - 0.5) / 0.5;
      g.fillStyle = '#f9f7f2';
      const h = Math.max(0.4, 34 * open);
      g.fillRect(0, 17 - h / 2, 60, h);
      g.globalAlpha = 1;
    }
    g.restore();
    screenTex.needsUpdate = true;
  }

  // Monitor: a slim panel on a flat stand, with a power button on the foot.
  const monitor = object('monitor', W(70, 18, 100));
  let led: THREE.Mesh;
  {
    const o = monitor.group.position;
    monitor.group.add(model('monitor-base', '#24272b', o, { rough: 0.35, metal: 0.4, edges: 30 }));
    monitor.group.add(model('monitor-neck', '#a7abaf', o, { rough: 0.3, metal: 0.6, edges: 30 }));
    monitor.group.add(model('monitor-body', '#24272b', o, { rough: 0.35, metal: 0.2, edges: 30 }));
    led = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.4, 24), new THREE.MeshStandardMaterial({ color: '#8dbba5', emissive: '#8dbba5', emissiveIntensity: 0, roughness: 0.4 }));
    led.position.copy(W(...POWER_AT).sub(o));
    register(led, { line: paperBasic(), render: led.material as THREE.Material }, { edges: 40, shadow: false });
    led.userData.part = 'power';
    monitor.group.add(led);
    // A larger invisible touch area over the button.
    const area = new THREE.Mesh(new THREE.SphereGeometry(3.4, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    area.position.copy(led.position);
    area.userData.part = 'power';
    monitor.group.add(area);
    disposables.push(area.geometry, area.material as THREE.Material);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(60, 34), new THREE.MeshBasicMaterial({ map: screenTex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    scr.position.copy(W(70, 20.05, SCREEN_Z0 + 17).sub(o));
    scr.userData.screen = true;
    monitor.group.add(scr);
    disposables.push(scr.geometry, scr.material as THREE.Material);
  }

  // The calendar stands at the back left, clear of the working area.
  calendar.base.copy(W(21, 23, 80));

  // Card holder: a steel block with a slot; the cards lean back in it and the front card rises on hover.
  const card = object('card', W(118, 22, 80.5));
  const cardFront = new THREE.Group();
  const cardUp = new Damp(0, 10);
  {
    const o = card.group.position;
    card.group.add(box([110.5, 125.5, 18.5, 25.5, 76, 78.8], STEEL, { origin: o, rough: 0.35, metal: 0.55, r: 0.9 }));
    const pivot = W(118, 22.4, 78.2);
    const stack = new THREE.Group();
    stack.position.copy(pivot).sub(o);
    stack.rotation.x = -0.2;
    card.group.add(stack);
    stack.add(box([112.2, 123.8, 21.1, 21.4, 78, 85.2], '#ece7de', { origin: pivot, rough: 0.9 }));
    stack.add(box([112.1, 123.9, 21.6, 21.9, 78, 85.3], '#f1ede5', { origin: pivot, rough: 0.9 }));
    stack.add(cardFront);
    cardFront.add(box([112, 124, 22.1, 22.45, 78, 85.4], SHEET, { origin: pivot, rough: 0.9 }));
    cardFront.add(
      decal('front', [112.5, 22.45, 85], 11, 6.6, (g) => {
        g.lineCap = 'round';
        [[1, 1.8, 7.5, 0.5], [1, 3.5, 9.5, 0.25], [1, 5.1, 5.5, 0.25]].forEach(([x, y, x2, w], i) => {
          g.strokeStyle = i === 2 ? OXIDE : INK;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x2, y);
          g.stroke();
        });
      }, pivot).mesh,
    );
    // A box of contact cards behind it.
    card.group.add(box([111, 125, 5, 14, 76, 79], '#d8cfbf', { origin: o, rough: 0.8 }));
    card.group.add(box([111.8, 124.2, 5.7, 13.3, 78.4, 79.6], SHEET, { origin: o, rough: 0.95, r: 0.1 }));
    card.group.add(box([111, 125, 5, 8, 76, 80.2], OXIDE, { origin: o, rough: 0.7 }));
    stow(card, 1, [41, 62, 48.1]);
  }

  // Keyboard: a full board whose keycaps are separate, so each one presses down on its own.
  const keyboard = object('keyboard', W(73, 48, 77));
  const keys = new Map<string, { mesh: THREE.Mesh; d: Damp; held: boolean; until: number }>();
  {
    const o = keyboard.group.position;
    keyboard.group.add(model('keyboard-case', '#cfc8bb', o, { rough: 0.5, edges: 50, outline: true }));
    keyboard.group.add(model('keyboard-plate', '#b9b2a5', o, { rough: 0.6, metal: 0.15, edges: 60 }));
    keyboard.group.add(model('keyboard-wheel', OXIDE, o, { rough: 0.4, edges: false, outline: true }));
    for (const [name] of opts.set.parts) {
      if (!name.startsWith('key:')) continue;
      const label = name.slice(4);
      const m = model(name, '#ffffff', o, { rough: 0.55, map: opts.set.keys, lineMap: opts.set.keys, edges: false, outline: true, shadow: false });
      m.receiveShadow = true;
      m.userData.part = label;
      m.userData.rest = m.position.y;
      keyboard.group.add(m);
      keys.set(label, { mesh: m, d: new Damp(0, 30), held: false, until: 0 });
    }
  }

  // Notebook: a top-bound spiral pad. Opened, its cover swings up and the pages turn over one by one
  // to the page of notes underneath.
  const notebook = object('notebook', W(115, 50, 77));
  const nbOpen = new Damp(0, 3.2);
  let nbCover: THREE.Group;
  const nbPages: THREE.Group[] = [];
  /** Page prints (first page, then the loose pages bottom to top). A print shows only once the sheet above it
   *  has turned, otherwise its depth offset would let it show through that sheet. */
  const nbPrint: THREE.Mesh[] = [];
  {
    const o = notebook.group.position;
    const notes = (n: number) => (g: CanvasRenderingContext2D) => {
      g.fillStyle = SHEET;
      g.fillRect(0, 0, 19, 16);
      g.strokeStyle = 'rgba(31,90,67,0.28)';
      g.lineWidth = 0.08;
      for (let y = 3.2; y < 16; y += 1.25) {
        g.beginPath();
        g.moveTo(0.6, y);
        g.lineTo(18.4, y);
        g.stroke();
      }
      g.fillStyle = OXIDE;
      g.font = `600 1.2px ${MONO()}`;
      g.fillText(`NOTES · ${String(n).padStart(2, '0')}`, 0.9, 2.2);
      // Handwriting: loose strokes, not text.
      g.strokeStyle = 'rgba(27,29,26,0.72)';
      g.lineWidth = 0.13;
      g.lineCap = 'round';
      const rows = [14, 11, 16, 9, 13, 7, 12, 10];
      rows.forEach((len, r) => {
        const y = 4.25 + r * 1.25 - 0.32;
        g.beginPath();
        for (let x = 1; x < 1 + len * ((n * 7 + r * 3) % 5 === 0 ? 0.6 : 1); x += 0.35) {
          const yy = y + Math.sin(x * 2.3 + r + n) * 0.18;
          if (x === 1) g.moveTo(x, yy);
          else g.lineTo(x, yy);
        }
        g.stroke();
      });
    };
    notebook.group.add(box([104, 126, 40.5, 60, 76, 76.6], '#24272b', { origin: o, r: 0.25 }));
    notebook.group.add(box([104.6, 125.4, 41, 59.5, 76.6, 77.7], '#f3efe6', { origin: o, rough: 0.95, r: 0.1 }));
    const firstPage = decal('top', [105.6, 42.6, 77.7], 19, 16, notes(1), o, 24).mesh;
    notebook.group.add(firstPage);
    nbPrint.push(firstPage);
    // Loose pages, hinged at the spiral; the top one turns first.
    const hinge = W(115, 41, 77.8);
    for (let i = 0; i < 3; i++) {
      const pg = new THREE.Group();
      pg.position.copy(hinge).sub(o);
      notebook.group.add(pg);
      const z = 77.72 + i * 0.07;
      pg.add(box([104.6, 125.4, 41, 59.5, z, z + 0.05], SHEET, { origin: hinge, rough: 0.95 }));
      const print = decal('top', [105.6, 42.6, z + 0.05], 19, 16, notes(4 - i), hinge, 24).mesh;
      pg.add(print);
      nbPages.push(pg);
      nbPrint.push(print);
    }
    // Hard cover with an elastic band and a ribbon.
    nbCover = new THREE.Group();
    const cHinge = W(115, 40.5, 78.1);
    nbCover.position.copy(cHinge).sub(o);
    notebook.group.add(nbCover);
    nbCover.add(box([104, 126, 40.5, 60, 77.95, 78.55], '#24272b', { origin: cHinge, rough: 0.55, r: 0.25 }));
    nbCover.add(box([120.6, 121.7, 40.4, 60.15, 78.5, 78.7], OXIDE, { origin: cHinge, rough: 0.6 }));
    // Spiral wire along the top edge.
    const coil = new THREE.TorusGeometry(0.78, 0.13, 6, 16);
    disposables.push(coil);
    for (let i = 0; i < 13; i++) {
      const ring = new THREE.Mesh(coil, lit('#9a9ea3', { rough: 0.3, metal: 0.75 }));
      ring.rotation.y = Math.PI / 2;
      ring.position.copy(W(105.6 + i * 1.57, 41, 77.75).sub(o));
      ring.castShadow = true;
      ring.raycast = () => {};
      notebook.group.add(ring);
    }
    notebook.hit = [notebook.group.children[0], notebook.group.children[1], nbCover];
    stow(notebook, 2, [40.4, 57.2, 28.6], 0.78);
  }

  // Proposal folio, beside the CV: a cover hinged on its left edge over a printed sheet (the process).
  const folio = object('folio', W(40.5, 61.5, 60));
  let folioCover: THREE.Group;
  const folioOpen = new Damp(0, 7);
  {
    const o = folio.group.position;
    folio.group.add(box([31.5, 49.5, 49, 74, 59.4, 60], '#1d3a2d', { origin: o }));
    folio.group.add(
      decal('top', [32.5, 50, 60], 16, 23, (g) => {
        g.fillStyle = SHEET;
        g.fillRect(0, 0, 16, 23);
        g.fillStyle = OXIDE;
        g.font = `1.6px ${MONO()}`;
        g.fillText('PROPOSAL', 1.4, 3);
        g.fillStyle = INK;
        processSteps.forEach((st, i) => g.fillText(`${st.n} ${st.title}`, 1.4, 7 + i * 3));
      }, o).mesh,
    );
    folioCover = new THREE.Group();
    const c0 = W(31.5, 61.5, 60.4);
    folioCover.position.copy(c0).sub(o);
    folio.group.add(folioCover);
    folioCover.add(box([31.5, 49.5, 49, 74, 60.05, 60.9], '#24473a', { origin: c0 }));
    folioCover.add(
      decal('top', [34, 51, 60.9], 13, 7, (g) => {
        g.fillStyle = SHEET;
        g.fillRect(0, 0, 13, 7);
        g.fillStyle = INK;
        g.font = `1.9px ${MONO()}`;
        g.fillText('PROPOSAL', 1.6, 4.2);
      }, c0).mesh,
    );
    stow(folio, 0);
  }

  // Phone on its stand (contact). The screen is our own drawing: it wakes when the phone is pointed at.
  const phone = object('phone', W(114, 43, 76));
  let phoneAwake = false;
  let drawPhone = () => {};
  {
    const o = phone.group.position;
    phone.group.add(model('phone-stand', '#c4c7c9', o, { rough: 0.35, metal: 0.55, edges: 40, outline: true }));
    phone.group.add(model('phone-frame', '#8e9296', o, { rough: 0.3, metal: 0.6, edges: false, outline: true }));
    phone.group.add(model('phone-back', '#e9e7e2', o, { rough: 0.4, edges: false }));
    phone.group.add(model('phone-glass', '#0e100f', o, { rough: 0.15, edges: false, ink: true }));
    const w = 7.2, h = 15.7;
    const scr = decal('front', [0, 0, 0], w, h, (g) => {
      const on = phoneAwake;
      g.fillStyle = on ? OXIDE : '#141715';
      g.beginPath();
      g.roundRect(0, 0, w, h, 0.7);
      g.fill();
      g.fillStyle = '#0a0b0a';
      g.beginPath();
      g.arc(w / 2, 0.55, 0.17, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f2efe8';
      g.font = `800 1.9px ${DISPLAY()}`;
      g.fillText("Let's", 0.7, 3.6);
      g.fillText('talk.', 0.7, 5.5);
      g.font = `0.62px ${MONO()}`;
      ['EMAIL', 'PHONE', 'LINKEDIN'].forEach((t, i) => {
        const y = 7.6 + i * 2.1;
        g.strokeStyle = 'rgba(242,239,232,.35)';
        g.lineWidth = 0.05;
        g.strokeRect(0.7, y, w - 1.4, 1.65);
        g.fillText(t, 1.15, y + 1.04);
        g.fillText('→', w - 1.65, y + 1.04);
      });
      g.fillStyle = 'rgba(242,239,232,.7)';
      g.fillRect(w / 2 - 1.1, h - 0.5, 2.2, 0.12);
    }, undefined, 44);
    // Same lean as the stand's rest (see _build/build.mjs).
    scr.mesh.rotation.x = -Math.atan2(0.483, 0.875);
    scr.mesh.position.copy(W(114, 43 + PHONE.y, 76.08 + PHONE.z).sub(o));
    phone.group.add(scr.mesh);
    drawPhone = scr.redraw;
  }

  // Pipeline papers: two printed sheets; the top one slides out when they are opened.
  const papers = object('papers', W(140, 38, 76.6));
  const topSheet = new THREE.Group();
  const sheetOut = new Damp(0, 8);
  {
    const o = papers.group.position;
    papers.group.add(box([127, 149, 27, 45, 76, 76.6], '#efeae1', { origin: o, rough: 0.95 }));
    papers.group.add(topSheet);
    topSheet.add(box([130, 152, 30, 48, 76.6, 77.2], SHEET, { origin: o, rough: 0.95 }));
    // A steel paper clip on the top edge.
    const clip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 6, 24), lit('#a7abaf', { rough: 0.25, metal: 0.8 }));
    clip.scale.set(1, 2.3, 1);
    clip.rotation.x = -Math.PI / 2;
    clip.position.copy(W(134, 31.6, 77.35).sub(o));
    clip.raycast = () => {};
    disposables.push(clip.geometry);
    topSheet.add(clip);
    topSheet.add(
      decal('top', [130, 30, 77.2], 22, 18, (g) => {
        g.fillStyle = OXIDE;
        g.font = `2.4px ${MONO()}`;
        g.fillText('PIPELINE', 2, 4);
        g.strokeStyle = 'rgba(22,24,27,0.55)';
        g.lineWidth = 0.25;
        [7, 9.5, 12, 14.5].forEach((y, i) => {
          g.beginPath();
          g.moveTo(2, y);
          g.lineTo(i % 2 ? 15 : 19, y);
          g.stroke();
        });
      }, o).mesh,
    );
  }

  // Toy car: a GLB model (loaded lazily); a simple block stands in until it arrives, and drives if it never does.
  // The group sits on the rear axle (the point the driving model turns about); the model is set forward of it.
  const car = object('car', W(START.x, START.y, 76));
  const carYaw = new THREE.Group();
  const carBody = new THREE.Group();
  car.group.add(carYaw);
  carYaw.add(carBody);
  const sim = new CarSim(opts.reduced);
  let carModel: CarStatus['model'] = 'loading';
  let rig: CarRig | null = null;
  const carListeners = new Set<(s: CarStatus) => void>();
  let carKey = '';
  let carSentAt = 0;
  /** Headlight beams on the desk (colour render only). */
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(12, 8));
  const beamMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 128;
    const g = cv.getContext('2d');
    if (g) {
      // Two soft pools that widen away from the lamps (left edge = the car's nose).
      [40, 88].forEach((y) => {
        const gr = g.createRadialGradient(0, y, 2, 40, y, 150);
        gr.addColorStop(0, 'rgba(255,233,190,0.9)');
        gr.addColorStop(0.5, 'rgba(255,225,170,0.28)');
        gr.addColorStop(1, 'rgba(255,225,170,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 128);
      });
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    beamMat.map = tex;
    beam.material = beamMat;
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(CAR.FRONT + 5.4, 0.12, 0);
    beam.userData.renderOnly = true;
    beam.raycast = () => {};
    beam.visible = false;
    carYaw.add(beam);
    disposables.push(tex, beamMat, beam.geometry);
  }
  {
    // Stand-in: a block the size of the car, its middle ahead of the rear axle.
    const ph = box([-6.6, 6.6, -3, 3, 0, 7], '#3a4262');
    ph.position.set(CAR.MID, 3.5, 0);
    carBody.add(ph);
    new GLTFLoader().load(
      '/models/desk-car.glb',
      (gltf) => {
        if (disposed) return;
        carBody.remove(ph);
        ph.geometry.dispose();
        // Collected first: registering adds ink lines and outlines under each mesh, which a live traverse would visit.
        const meshes: THREE.Mesh[] = [];
        gltf.scene.traverse((n) => (n as THREE.Mesh).isMesh && meshes.push(n as THREE.Mesh));
        meshes.forEach((m) => {
          const src = m.material as THREE.MeshStandardMaterial;
          const name = src.name;
          const glass = name === 'Windows';
          const light = name === 'Front_lights' || name === 'Brake_lights' || name === 'Turn_lights';
          // Each mesh gets its own material, so every lamp can switch on its own.
          const mat = new THREE.MeshStandardMaterial({
            color: src.color.clone(),
            roughness: glass ? 0.1 : name === 'Chassis' ? 0.42 : name === 'Mirror' || name === 'material' ? 0.3 : 0.75,
            metalness: name === 'Mirror' || name === 'material' ? 0.6 : name === 'Chassis' ? 0.12 : 0,
            transparent: glass,
            opacity: glass ? 0.38 : 1,
            depthWrite: !glass,
            side: glass ? THREE.DoubleSide : THREE.FrontSide,
            emissive: name === 'Front_lights' ? '#fff1d6' : name === 'Brake_lights' ? '#ff2a1a' : name === 'Turn_lights' ? '#ffa31a' : '#000000',
            emissiveIntensity: 0,
            flatShading: true,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
          });
          mat.name = name;
          src.dispose();
          m.geometry.computeVertexNormals();
          m.material = mat;
          register(m, { line: paperBasic(), render: mat }, { edges: light ? false : 30, outline: !glass && !light, shadow: !glass });
          disposables.push(m.geometry);
        });
        rig = rigCar(gltf.scene);
        // The model faces +Z with its left at +X; turned a quarter so it faces +X (the desk heading 0), scaled to the
        // desk and set back so its rear axle sits on the group's origin, its tyres on the desk.
        const model = new THREE.Group();
        model.rotation.y = Math.PI / 2;
        model.scale.setScalar(CAR.SCALE);
        model.position.set(CAR.AXLE * CAR.SCALE, CAR.LIFT * CAR.SCALE, 0);
        model.add(gltf.scene);
        carBody.add(model);
        carModel = 'model';
        moved = true;
        applyMode();
        invalidate();
      },
      undefined,
      (err) => {
        // No model: the block stays and still drives (no wheels, doors or lights to work).
        console.warn('Desk car: the model did not load; a plain block stands in.', err);
        carModel = 'block';
        moved = true;
        invalidate();
      },
    );
  }
  const doorOpen = new Damp(0, 6);
  /** Indicators flash about 75 times a minute: a timer draws a frame at each change, not every frame. */
  let blinkFrom = 0;
  let blink: ReturnType<typeof setInterval> | 0 = 0;
  function syncBlink() {
    const want = !!sim.indicator && !instant && !disposed;
    if (want && !blink) {
      blinkFrom = performance.now();
      blink = setInterval(() => {
        moved = true;
        invalidate();
      }, 400);
    } else if (!want && blink) {
      clearInterval(blink);
      blink = 0;
      moved = true;
      invalidate();
    }
  }
  const carParts = (): CarParts => (rig ? rig.parts : NO_PARTS);
  function carStatus(): CarStatus {
    return sim.status(carModel, carParts());
  }
  /** Tell the page when the car's state changes (a few times a second while it moves). */
  function sendCar(now: number, force = false) {
    const s = carStatus();
    const k = `${s.model}|${s.ignition}|${s.lights}|${s.indicator}|${s.doors}|${s.auto}|${s.at}|${s.blocked}|${s.moving}|${Math.round(s.along * 50)}|${Math.round(s.steer * 4)}`;
    if (k === carKey) return;
    // While it moves, position updates go out at most every 120 ms; any other change (including stopping) at once.
    if (!force && s.moving && now - carSentAt < 120 && carKey.split('|').slice(0, 9).join('|') === k.split('|').slice(0, 9).join('|')) return;
    carKey = k;
    carSentAt = now;
    carListeners.forEach((f) => f(s));
  }

  // Desk lamp: a banker's lamp. Brass base and stem, a green glass shade that tilts, and a pull chain.
  // Switched on it throws a warm spot with soft shadows.
  const lamp = object('lamp', W(139, 16, 92));
  const spot = new THREE.SpotLight('#ffcf8a', 0, 260, 0.85, 0.7, 1.2);
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(1.2, 15, 4, 12), new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffd9a3', emissiveIntensity: 0 }));
  const glow = new THREE.Mesh(new THREE.ConeGeometry(17, 24, 36, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd9a3', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const coneLines: LineSegments2[] = [];
  const lampHead = new THREE.Group();
  const chain = new THREE.Group();
  const lampTilt = new Damp(0, 9);
  const shadeMat = lit('#1f6a4c', { rough: 0.18, emissive: '#3fae7c' });
  shadeMat.emissiveIntensity = 0;
  shadeMat.side = THREE.DoubleSide;
  {
    const o = lamp.group.position;
    const BRASS = '#b08d4a';
    const brass = { origin: o, rough: 0.28, metal: 0.7, seg: 44 };
    // Stepped round base, turned stem with collars, a short curved neck to the yoke.
    lamp.group.add(cyl(139, 14, 76, 1.3, 7.4, BRASS, { ...brass, r2: 7 }));
    lamp.group.add(cyl(139, 14, 77.3, 1.5, 6, BRASS, { ...brass, r2: 3 }));
    lamp.group.add(cyl(139, 14, 78.8, 1.6, 1.9, BRASS, { ...brass, r2: 1.3 }));
    lamp.group.add(cyl(139, 14, 80.4, 17, 0.75, BRASS, brass));
    lamp.group.add(cyl(139, 14, 87.5, 1.1, 1.35, BRASS, brass));
    lamp.group.add(cyl(139, 14, 96.6, 1.2, 1.3, BRASS, brass));
    const neckPts = [[14, 97.4], [14.2, 101], [16, 104.6], [19, 106.4], [22, 106.6]] as const;
    const neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(neckPts.map(([y, z]) => W(139, y, z).sub(o))), 24, 0.7, 10), lit(BRASS, { rough: 0.28, metal: 0.7 }));
    register(neck, { line: paperBasic(), render: neck.material as THREE.Material }, { edges: false, outline: true });
    lamp.group.add(neck);
    // Shade: a half pipe of green glass with closed ends, turning on the yoke.
    lampHead.position.copy(W(139, 22, 105.4).sub(o));
    lamp.group.add(lampHead);
    const len = 27, rad = 5.4;
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 28, 1, true, 0, Math.PI), shadeMat);
    shade.rotation.z = Math.PI / 2;
    shade.position.y = -4.6;
    register(shade, { line: Object.assign(paperBasic(), { side: THREE.DoubleSide }), render: shadeMat }, { edges: 30, outline: true });
    lampHead.add(shade);
    const capGeo = new THREE.CircleGeometry(rad, 24, 0, Math.PI);
    [-1, 1].forEach((s) => {
      const c = new THREE.Mesh(capGeo, shadeMat);
      c.rotation.y = Math.PI / 2;
      c.position.set((s * len) / 2, -4.6, 0);
      register(c, { line: Object.assign(paperBasic(), { side: THREE.DoubleSide }), render: shadeMat }, { edges: 30 });
      lampHead.add(c);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), lit(BRASS, { rough: 0.28, metal: 0.7 }));
      knob.position.set((s * (len + 1)) / 2, -2.6, 0);
      register(knob, { line: paperBasic(), render: knob.material as THREE.Material }, { edges: false, outline: true });
      lampHead.add(knob);
    });
    bulb.rotation.z = Math.PI / 2;
    bulb.position.set(0, -3.4, 0);
    lampHead.add(bulb);
    bulb.userData.mats = { line: null, render: bulb.material };
    all.push({ mesh: bulb, mats: bulb.userData.mats });
    // Pull chain with a brass pull.
    lamp.group.add(chain);
    chain.add(rod([149, 25, 101.5], [149, 25, 91.5], 0.14, BRASS, o));
    chain.add(cyl(149, 25, 89.6, 2, 0.55, BRASS, { ...brass, r2: 0.3, seg: 14 }));
    // Light: from under the shade towards the desk.
    spot.position.copy(W(137, 23, 100.5));
    spot.target.position.copy(W(120, 46, 76));
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0008;
    spot.shadow.radius = 6;
    scene.add(spot, spot.target);
    // Glow volume (render) and a dashed cone (drawing).
    glow.position.set(0, -4.6 - 12, 0);
    glow.scale.set(1.3, 1, 0.8);
    glow.raycast = () => {};
    glow.userData.renderOnly = true;
    lampHead.add(glow);
    disposables.push(bulb.geometry, bulb.material as THREE.Material, glow.geometry, glow.material as THREE.Material, shadeMat);
    const a = W(125.5, 27.4, 100.8), b = W(152.5, 27.4, 100.8), c = W(104, 60, 76.2), d = W(156, 60, 76.2);
    const seg = [a, c, b, d, c, d].flatMap((v) => [v.x, v.y, v.z]);
    const lg = new LineSegmentsGeometry().setPositions(seg);
    const cl = new LineSegments2(lg, dashLine.clone());
    cl.computeLineDistances();
    cl.userData.lineOnly = true;
    cl.userData.lamp = true;
    scene.add(cl);
    coneLines.push(cl);
  }

  /* ---------- fewer draws ---------- */
  // Ink lines and outlines that never move apart are joined: one draw for a whole object instead of dozens.
  {
    const loose = new Set<THREE.Object3D>([...turning.map((t) => t.mesh), ...mapCards.flat()]);
    const keyMeshes = new Set<THREE.Object3D>([...keys.values()].map((k) => k.mesh));
    const join = <T extends THREE.Object3D>(list: T[], skip: Set<THREE.Object3D>, make: (parent: THREE.Object3D, part: T[]) => T): T[] => {
      const by = new Map<THREE.Object3D, T[]>(), keep: T[] = [];
      for (const l of list) {
        const mesh = l.parent!, group = mesh.parent;
        if (!group || skip.has(mesh)) keep.push(l);
        else by.set(group, [...(by.get(group) ?? []), l]);
      }
      by.forEach((part, group) => {
        if (part.length < 2) keep.push(...part);
        else {
          const one = make(group, part);
          group.add(one);
          keep.push(one);
        }
      });
      return keep;
    };
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    const lines = join(edgeLines, new Set([...loose, ...keyMeshes]), (_, part) => {
      const seg: number[] = [];
      for (const l of part) {
        const mesh = l.parent!;
        mesh.updateMatrix();
        const a = l.geometry.getAttribute('instanceStart'), b = l.geometry.getAttribute('instanceEnd');
        for (let i = 0; i < a.count; i++) for (const p of [a, b]) seg.push(...v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrix).toArray());
        mesh.remove(l);
        l.geometry.dispose();
      }
      const one = new LineSegments2(new LineSegmentsGeometry().setPositions(seg), inkLine);
      one.userData.edge = true;
      one.raycast = () => {};
      return one;
    });
    edgeLines.splice(0, edgeLines.length, ...lines);
    const hullsOf = join(outlines, loose, (_, part) => {
      const pos: number[] = [], nor: number[] = [], idx: number[] = [];
      for (const o of part) {
        const mesh = o.parent!, g = o.geometry, base = pos.length / 3;
        mesh.updateMatrix();
        nm.getNormalMatrix(mesh.matrix);
        const p = g.getAttribute('position'), n = g.getAttribute('normal');
        for (let i = 0; i < p.count; i++) {
          pos.push(...v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrix).toArray());
          nor.push(...v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray());
        }
        if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
        else for (let i = 0; i < p.count; i++) idx.push(base + i);
        mesh.remove(o);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setIndex(idx);
      disposables.push(g);
      const one = new THREE.Mesh(g, outline05);
      one.userData.outline = true;
      one.raycast = () => {};
      return one;
    });
    outlines.splice(0, outlines.length, ...hullsOf);
  }

  /* ---------- mode ---------- */
  function applyMode() {
    for (const { mesh, mats } of all) {
      const m = mesh as THREE.Mesh;
      const want = mode === 'line' ? mats.line : (m.userData.multi as THREE.Material[] | null) ?? mats.render;
      if (!want) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.material = want as THREE.Material;
    }
    for (const l of edgeLines) l.material = mode === 'line' ? inkLine : inkLineSoft;
    for (const o of outlines) o.visible = mode === 'line';
    scene.traverse((n) => {
      if (n.userData.lineOnly) n.visible = mode === 'line' && (!n.userData.lamp || st.lamp > 0.01);
      if (n.userData.renderOnly) n.visible = mode === 'render';
    });
    renderer.shadowMap.enabled = mode === 'render';
    hemi.intensity = mode === 'render' ? 1.55 : 0;
    sun.intensity = mode === 'render' ? 1.9 : 0;
  }

  /* ---------- view ---------- */
  let view: [number, number, number, number] = [0, 0, 1, 1];
  let pxPerUnit = 1;
  function fit() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    // At most about 2.4 million pixels, so the zoom into the monitor stays light on any screen.
    renderer.setPixelRatio(Math.min(Math.min(2, window.devicePixelRatio || 1) * pixelBoost, Math.max(1, Math.sqrt(2.4e6 / (w * h)))));
    renderer.setSize(w, h, false);
    const [vx, vy, vw, vh] = view;
    const s = Math.min(w / vw, h / vh);
    pxPerUnit = s;
    const ew = w / s, eh = h / s;
    const ex = vx - (ew - vw) / 2, ey = vy - (eh - vh) / 2;
    camera.left = ex / U;
    camera.right = (ex + ew) / U;
    camera.top = -ey / U;
    camera.bottom = -(ey + eh) / U;
    camera.updateProjectionMatrix();
    persp.aspect = w / h;
    placeCamera();
    const res = new THREE.Vector2(w, h);
    for (const m of [inkLine, inkLineSoft, dashLine, ...coneLines.map((c) => c.material as LineMaterial)]) m.resolution.copy(res);
    invalidate();
  }
  const ISO_DIR = new THREE.Vector3(1, 1, 1).normalize();
  const ISO_RIGHT = new THREE.Vector3(1, 0, -1).normalize();
  const ISO_UP = new THREE.Vector3(-1, 2, -1).normalize();
  const pivot = new THREE.Vector3();
  /** Place the active camera for the current 3D amount (0 = the drawing's own view). */
  function placeCamera() {
    const t = cam3d.v;
    const cx = (camera.left + camera.right) / 2, cy = (camera.top + camera.bottom) / 2;
    const hgt = camera.top - camera.bottom;
    pivot.copy(ISO_RIGHT).multiplyScalar(cx).addScaledVector(ISO_UP, cy);
    if (t <= 0.0005) {
      cam = camera;
      // The drawing's view: centred on the origin, offset through the frustum.
      camera.position.copy(ISO_DIR).multiplyScalar(900);
      camera.lookAt(0, 0, 0);
      return;
    }
    const e = t * t * (3 - 2 * t);
    // Turn from the isometric corner (45°) towards the front of the desk, and lower the eye.
    const az = THREE.MathUtils.degToRad(45 - 23 * e);
    const el = THREE.MathUtils.degToRad(35.264 - 9 * e);
    const dir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const fov = 0.6 + 29.4 * e;
    const d = (hgt * (1 + 0.1 * e)) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    // Pivot on the desk's middle as the view turns, so the desk stays framed.
    const mid = W(92, 30, 66);
    const target = pivot.clone().lerp(mid, e * 0.6);
    persp.fov = fov;
    persp.position.copy(target).addScaledVector(dir, d);
    persp.near = Math.max(1, d - 700);
    persp.far = d + 700;
    persp.up.set(0, 1, 0);
    persp.lookAt(target);
    persp.updateProjectionMatrix();
    cam = persp;
  }
  const ro = new ResizeObserver(fit);
  ro.observe(host);

  disposables.push(opts.set.keys, opts.set.calendar, opts.set.calendarLine);

  /* ---------- frame loop ---------- */
  let raf = 0;
  let last = 0;
  let disposed = false;
  let hullsDirty = true;
  let screenNow = 1, powerNow = 1;
  // Nothing is drawn while the desk is off the screen, or before its shaders are ready.
  let onScreen = true, warm = false;
  /** Something on the desk moved (not only the camera or the screen's picture). */
  let moved = true;
  let hullsAt = 0;
  function invalidate() {
    if (!raf && !disposed && onScreen && warm) raf = requestAnimationFrame(frame);
  }
  const seen = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen) invalidate();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }, { rootMargin: '80px' });
  seen.observe(host);
  /** Build the shaders for one look, with the lamp off or on (each needs its own), without holding up the page. */
  function build(m: DeskMode, lampOn: boolean) {
    const wantMode = mode, wantSpot = spot.castShadow;
    mode = m;
    spot.castShadow = lampOn;
    applyMode();
    const job = renderer.compileAsync(scene, camera).catch(() => {});
    mode = wantMode;
    spot.castShadow = wantSpot;
    applyMode();
    return Promise.race([job, new Promise((r) => setTimeout(r, 4000))]);
  }
  /** The drawing's shaders first, then the desk shows; the colour render's follow in the background, so neither the
   *  first frame, the first scroll nor the first switch of the lamp has to wait for them. */
  async function warmUp() {
    spot.castShadow = false;
    await build('line', false);
    warm = true;
    invalidate();
    setTimeout(async () => {
      if (disposed) return;
      await build('render', false);
      if (disposed) return;
      // One colour frame, unseen (the drawing is put straight back), so its first real one is ready.
      snapshot();
      const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500));
      setTimeout(() => idle(() => !disposed && void build('render', true)), 4000);
    }, 60);
  }

  const rest = new THREE.Vector3();
  function frame(t: number) {
    raf = 0;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    let more = false;

    // The 3D view follows the scroll.
    cam3d.t = st.view3d;
    const turning3d = cam3d.step(dt, instant);
    placeCamera();

    // Drawers: how far each is out. Under the pointer a closed one eases out a little.
    [st.openTop, st.openBottom, st.openLow].forEach((v, i) => {
      peek[i].t = st.hover === drawers[i].id ? 0.2 : 0;
      if (peek[i].step(dt, instant)) more = true;
      pull[i] = Math.max(v, peek[i].v);
    });

    // Entrance: each object drops in, back to front.
    const n = objs.size;
    for (const ob of objs.values()) {
      const e = st.intro >= 1 ? 1 : easeOut((st.intro - (ob.order / n) * 0.62) / 0.38);
      ob.lift.t = st.hover === ob.id && !(['desk', 'map', 'monitor', 'car'].includes(ob.id) || ob.id.startsWith('drawer')) ? 1.6 : 0;
      if (ob.lift.step(dt, instant)) more = true;
      rest.copy(ob.base);
      ob.group.position.set(rest.x, rest.y + ob.lift.v + (1 - e) * 4.4, rest.z);
      const shown = ob.shown ? ob.shown() : true;
      ob.group.visible = e > 0.02 && shown;
    }

    // Drawers slide along +y (world +Z) and carry what is inside.
    pull.forEach((v, i) => {
      for (const ob of [drawers[i], ...contents[i]]) ob.group.position.z += v * 32;
    });

    // Books: the hovered book lifts; the cover of the top book opens while the stack is open.
    bookMeshes.forEach((g, i) => {
      bookLift[i].t = st.hover === 'books' && st.part === String(i) ? 2.2 : 0;
      if (bookLift[i].step(dt, instant)) more = true;
      g.position.y = bookLift[i].v;
      g.rotation.z = bookLift[i].v * 0.02;
    });
    coverOpen.t = st.open === 'books' ? 1 : 0;
    if (coverOpen.step(dt, instant)) more = true;
    if (cover) cover.rotation.z = Math.min(1, coverOpen.v / 0.6) * 1.9;
    bookPages.forEach((p, i) => {
      // Pages follow the cover over, one after another.
      const k = Math.min(1, Math.max(0, (coverOpen.v - 0.35 - i * 0.15) / 0.35));
      p.rotation.z = k * k * (3 - 2 * k) * (1.8 - i * 0.12);
    });

    const awake = st.hover === 'phone';
    if (awake !== phoneAwake) {
      phoneAwake = awake;
      drawPhone();
    }

    // Folio cover opens on its left edge; the papers' top sheet slides out.
    folioOpen.t = st.open === 'folio' ? 1 : st.hover === 'folio' ? 0.12 : 0;
    if (folioOpen.step(dt, instant)) more = true;
    folioCover.rotation.z = folioOpen.v * 2.2;
    sheetOut.t = st.open === 'papers' ? 1 : st.hover === 'papers' ? 0.15 : 0;
    if (sheetOut.step(dt, instant)) more = true;
    topSheet.position.set(-sheetOut.v * 4, sheetOut.v * 2.4, sheetOut.v * 9);
    topSheet.rotation.y = sheetOut.v * 0.12;

    // Notebook: the cover swings up over the spiral, then the loose pages turn over one after another.
    nbOpen.t = st.open === 'notebook' ? 1 : st.hover === 'notebook' ? 0.08 : 0;
    if (nbOpen.step(dt, instant)) more = true;
    const nv = nbOpen.v;
    const ease = (x: number) => {
      const k = Math.min(1, Math.max(0, x));
      return k * k * (3 - 2 * k);
    };
    nbCover.rotation.x = -ease(nv / 0.4) * 1.55;
    nbPages.forEach((p, i) => {
      // The top page (last added) turns first; each settles a little in front of the one before.
      const order = nbPages.length - 1 - i;
      p.rotation.x = -ease((nv - 0.3 - order * 0.16) / 0.3) * (1.5 - order * 0.06);
    });
    const above = [...nbPages, nbCover];
    nbPrint.forEach((m, k) => (m.visible = above[k].rotation.x < -0.25));

    // Card holder: the front card rises out of the stack on hover.
    cardUp.t = st.hover === 'card' ? 1 : 0;
    if (cardUp.step(dt, instant)) more = true;
    cardFront.position.y = cardUp.v * 1.8;

    // The monitor's power light follows the picture.
    (led.material as THREE.MeshStandardMaterial).emissiveIntensity = mode === 'render' ? 0.15 + powerNow * 1.6 : 0;

    // Lead map: cards of the hovered stage lift out of the board.
    const col = st.hover === 'map' && st.part != null ? +st.part : -1;
    if (col !== hoverCol) {
      hoverCol = col;
      textures.find((x) => x.tex === ((mapDecal as THREE.Mesh)?.material as THREE.MeshBasicMaterial)?.map)?.draw();
    }
    mapCards.forEach((list, c) =>
      list.forEach((m, i) => {
        const goal = c === col ? 1.6 : 0;
        const cur = m.position.z - (m.userData.rest as THREE.Vector3).z;
        const nz = instant ? goal : cur + (goal - cur) * (1 - Math.exp(-dt * (16 - i * 2)));
        if (Math.abs(goal - nz) > 1e-3) more = true;
        m.position.z = (m.userData.rest as THREE.Vector3).z + nz;
      }),
    );

    // Calendar: the cubes, month bars and weekday block turn to the date.
    if (stepCalendar(dt)) more = true;
    if (stepClock(dt)) more = true;

    // Keys press while held, and spring back.
    const now = performance.now();
    for (const k of keys.values()) {
      if (k.until && now > k.until && !k.held) k.until = 0;
      k.d.t = k.held || k.until ? 1 : 0;
      if (k.d.step(dt, instant)) more = true;
      if (k.until) more = true;
      k.mesh.position.y = (k.mesh.userData.rest as number) - k.d.v * 0.7;
      (k.mesh.material as THREE.MeshStandardMaterial).color.set(k.d.v > 0.5 ? (mode === 'render' ? '#e3b9a6' : '#cfc8bc') : '#ffffff');
    }

    // Car: the driving model moves it; the wheels roll and the front ones steer; lights follow their switches.
    if (sim.step(dt)) more = true;
    {
      const p = sim.pose;
      car.group.position.x = p.x;
      car.group.position.z = p.y;
      // Picked up for a reset (on top of the entrance and the hover lift).
      car.group.position.y += sim.lift * 5;
      // Desk heading → rotation about world Y (desk y is world Z, so the sign flips).
      carYaw.rotation.y = -p.h;
      // Doors swing over about half a second (at once with reduced motion); the car waits until they are shut.
      doorOpen.t = sim.doors ? 1 : 0;
      if (doorOpen.step(dt, instant)) more = true;
      sim.doorAmount = doorOpen.v;
      // A drive waiting for the doors needs one more frame to set off.
      if (sim.queueDrive) more = true;
      if (rig) {
        const roll = sim.rolled / CAR.SCALE;
        for (const w of rig.wheels) {
          w.node.rotation.y = w.front ? sim.steer : 0;
          w.node.rotation.x = roll / w.r;
        }
        // The steering wheel turns about its column, about two and a half times the road wheels.
        rig.steering?.node.quaternion.setFromAxisAngle(rig.steering.axis, -sim.steer * 2.4);
        const e = doorOpen.v * doorOpen.v * (3 - 2 * doorOpen.v);
        for (const d of rig.doors) d.node.rotation.y = d.sign * d.max * e;
        const glow = mode === 'render';
        const on = (now - blinkFrom) % 800 < 420 || instant;
        const ind = sim.indicator;
        rig.head.forEach((m) => (m.emissiveIntensity = glow && sim.lights ? 2.2 : 0));
        rig.brake.forEach((m) => (m.emissiveIntensity = !glow ? 0 : sim.ignition && sim.braking ? 2.6 : sim.lights ? 0.8 : 0));
        rig.left.forEach((m) => (m.emissiveIntensity = glow && on && (ind === 'left' || ind === 'hazard') ? 2.4 : 0));
        rig.right.forEach((m) => (m.emissiveIntensity = glow && on && (ind === 'right' || ind === 'hazard') ? 2.4 : 0));
      }
      syncBlink();
      const beamOn = mode === 'render' && sim.lights && !!rig?.parts.headlights;
      beamMat.opacity = beamOn ? 0.55 : 0;
      beam.visible = beamOn;
    }
    sendCar(t);

    // Lamp light, bulb and glow; the shade tilts, and the chain dips as the lamp switches.
    lampTilt.t = st.lampTilt;
    if (lampTilt.step(dt, instant)) more = true;
    lampHead.rotation.x = -lampTilt.v * 0.45;
    chain.position.y = -Math.sin(Math.PI * Math.min(1, st.lamp)) * 1.6;
    spot.target.position.copy(W(120, 46 + lampTilt.v * 16, 76));
    spot.intensity = st.lamp * 420;
    (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = st.lamp * 2.2;
    shadeMat.emissiveIntensity = st.lamp * 0.55;
    (glow.material as THREE.MeshBasicMaterial).opacity = st.lamp * 0.1;
    spot.castShadow = st.lamp > 0.05;
    coneLines.forEach((c) => {
      c.visible = mode === 'line' && st.lamp > 0.01;
      (c.material as LineMaterial).opacity = 0.55 * st.lamp;
    });

    drawScreen(screenNow, powerNow);
    if (moved || more) renderer.shadowMap.needsUpdate = true;
    moved = more;
    renderer.render(scene, cam);
    hullsDirty = true;
    // The clickable outlines follow a few times a second while things move, and exactly once they stop.
    if (more || turning3d) {
      if (t - hullsAt > 160) {
        hullsAt = t;
        opts.onHulls();
      }
      invalidate();
    } else {
      hullsAt = t;
      opts.onHulls();
    }
  }

  /* ---------- hulls (clickable outlines, in drawing units, without the hover lift) ---------- */
  const tmpBox = new THREE.Box3();
  const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
  let hullCache = new Map<string, Pt[]>();
  function hulls() {
    if (!hullsDirty) return hullCache;
    hullsDirty = false;
    const out = new Map<string, Pt[]>();
    scene.updateMatrixWorld();
    for (const ob of objs.values()) {
      if (ob.id === 'desk') continue;
      // Things in a drawer can be picked once it is properly open; the ease-out under the pointer is left out
      // of a drawer's outline, so it stays under the pointer.
      const slot = contents.findIndex((c) => c.includes(ob)), own = drawers.indexOf(ob);
      const opened = [st.openTop, st.openBottom, st.openLow];
      if (slot >= 0 && opened[slot] < 0.5) continue;
      const extra = own >= 0 ? (pull[own] - opened[own]) * 32 : 0;
      const pts: Pt[] = [];
      const lift = ob.lift.v;
      const list = ob.hit ?? [ob.group];
      for (const root of list)
        root.traverse((n) => {
          const m = n as THREE.Mesh;
          if (!m.isMesh || m.userData.outline || m.userData.edge || m.userData.renderOnly || m === glow) return;
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          tmpBox.copy(m.geometry.boundingBox!);
          const { min, max } = tmpBox;
          let i = 0;
          for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) corners[i++].set(x, y, z).applyMatrix4(m.matrixWorld);
          for (const c of corners) {
            c.y -= lift;
            c.z -= extra;
            pts.push(toView(c));
          }
        });
      if (pts.length >= 3) out.set(ob.id, convexHull(pts));
    }
    hullCache = out;
    return out;
  }

  /** World point → drawing units (the SVG overlay's coordinates), through the active camera. */
  const pv = new THREE.Vector3();
  function toView(v: THREE.Vector3): Pt {
    pv.copy(v).project(cam);
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    const s = pxPerUnit;
    const [vx, vy, vw, vh] = view;
    const ex = vx - (w / s - vw) / 2, ey = vy - (h / s - vh) / 2;
    return [ex + ((pv.x + 1) / 2) * (w / s), ey + ((1 - pv.y) / 2) * (h / s)];
  }

  /* ---------- picking (sub-parts under the pointer) ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX: number, clientY: number): DeskPart {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hits = ray.intersectObjects(scene.children, true);
    for (const h of hits) {
      let n: THREE.Object3D | null = h.object;
      let vis = true;
      h.object.traverseAncestors((a) => (vis = vis && a.visible));
      if (!n.visible || !vis) continue;
      let part: string | undefined;
      let id: string | undefined;
      if (n.userData.screen && h.uv) {
        // The tab under the pointer, from the texture position.
        const x = h.uv.x * 60, y = (1 - h.uv.y) * 34;
        const tab = SCREEN_TABS.find((tb) => x >= tb.x && x < tb.x + tb.w && y >= 7.6 && y <= 12.4);
        if (tab) part = tab.app;
      }
      while (n) {
        if (part == null && n.userData.part != null) part = n.userData.part as string;
        if (n.userData.id) {
          id = n.userData.id as string;
          break;
        }
        n = n.parent;
      }
      if (id) return { id, part };
    }
    return null;
  }

  /* ---------- snapshot of the colour render, for the mosaic ---------- */
  function snapshot(): HTMLCanvasElement | null {
    // A hidden or collapsed host has a 0-size canvas, which can't be copied.
    if (!canvas.width || !canvas.height) return null;
    const prev = mode;
    const prevIntro = st.intro;
    mode = 'render';
    st.intro = 1;
    applyMode();
    drawScreen(screenNow, powerNow);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    c.getContext('2d')?.drawImage(canvas, 0, 0);
    mode = prev;
    st.intro = prevIntro;
    applyMode();
    renderer.render(scene, cam);
    return c;
  }

  applyMode();
  // Redraw printed surfaces once the web fonts are ready.
  document.fonts?.ready.then(() => {
    if (disposed) return;
    textures.forEach((t) => t.draw());
    screenKey = '';
    invalidate();
  });

  return {
    canvas,
    set(next: Partial<Desk3DState>) {
      const lampBefore = st.lamp;
      const changed = (Object.keys(next) as (keyof Desk3DState)[]).filter((k) => st[k] !== next[k]);
      if (!changed.length) return;
      if (changed.some((k) => k !== 'view3d')) moved = true;
      Object.assign(st, next);
      if ((lampBefore > 0.01) !== (st.lamp > 0.01)) applyMode();
      invalidate();
    },
    setMode(m: DeskMode) {
      if (m === mode) return;
      mode = m;
      applyMode();
      moved = true;
      invalidate();
    },
    setView(v: readonly [number, number, number, number]) {
      if (v.every((x, i) => Math.abs(x - view[i]) < 1e-6)) return;
      view = [...v] as [number, number, number, number];
      fit();
    },
    /** Screen content: chart build-up (0–1) and power-on (0–1). */
    setScreen(screen: number, power: number) {
      if (Math.abs(screen - screenNow) < 0.002 && Math.abs(power - powerNow) < 0.002) return;
      screenNow = screen;
      powerNow = power;
      invalidate();
    },
    /** Extra canvas resolution while the page magnifies the drawing (the zoom into the monitor). */
    setBoost(b: number) {
      // One step up as the zoom starts: resizing the canvas over and over is what stutters.
      const q = b > 1.05 ? 3 : 1;
      if (q === pixelBoost) return;
      pixelBoost = q;
      fit();
    },
    /** A desk point in drawing units through the current camera (for labels and the car's area). */
    toView: (x: number, y: number, z: number) => toView(W(x, y, z)),
    /** The point on a horizontal desk plane (height z) under the pointer, in desk units. */
    deskPoint(clientX: number, clientY: number, z = 76) {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hit = new THREE.Vector3();
      if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -z), hit)) return null;
      return { x: hit.x, y: hit.z };
    },
    /** How far the view has turned into 3D (0–1). */
    view3d: () => cam3d.v,
    /** Pixels per drawing unit (for moving the canvas with the pointer lean). */
    scale: () => pxPerUnit,
    hulls,
    pick,
    snapshot,
    /** Press a key on the desk keyboard: held until release, or a short tap. */
    key(label: string, down: boolean | 'tap') {
      const k = keys.get(label.length === 1 ? label.toUpperCase() : label);
      if (!k) return false;
      if (down === 'tap') {
        k.until = performance.now() + 140;
        k.held = false;
      } else k.held = down;
      moved = true;
      invalidate();
      return true;
    },
    /** The toy car (driven from the car controls, the keyboard and by hand). */
    car: {
      status: carStatus,
      subscribe(fn: (s: CarStatus) => void) {
        carListeners.add(fn);
        fn(carStatus());
        return () => void carListeners.delete(fn);
      },
      /** Held controls: forward (1) or reverse (-1), steering left (1) or right (-1). Taking over stops the lane run. */
      input(o: { throttle?: -1 | 0 | 1; steer?: -1 | 0 | 1 }) {
        if (sim.auto && ((o.throttle ?? 0) !== 0 || (o.steer ?? 0) !== 0)) sim.stop();
        if (o.throttle !== undefined) sim.throttle = o.throttle;
        if (o.steer !== undefined) sim.steerIn = o.steer;
        kick();
      },
      /** Let go of everything held (pointer up, focus lost, window hidden). */
      release() {
        sim.throttle = 0;
        sim.steerIn = 0;
        sim.push = null;
        kick();
      },
      ignition(on = !sim.ignition) {
        sim.ignition = on;
        if (!on) sim.stop();
        kick();
        return on;
      },
      /** Headlights (and the taillights with them); false when the model has none. */
      lights(on = !sim.lights) {
        if (!carParts().headlights) return false;
        sim.lights = on;
        kick();
        return on;
      },
      /** Left or right indicator, or the hazard lights (both); the same again switches it off. */
      indicator(k: 'left' | 'right' | 'hazard') {
        if (!carParts().indicators) return null;
        const r = sim.setIndicator(k);
        kick();
        return r;
      },
      /** Open or close all four doors (only standing still, and where they have room to swing out). */
      doors(open = !sim.doors): 'open' | 'closed' | 'moving' | 'no-room' | null {
        if (!carParts().doors) return null;
        const r = sim.setDoors(open);
        kick();
        return r;
      },
      /** Drive the lane to the other endpoint; from anywhere else it is first set back on the start. Again to stop. */
      drive(): 'started' | 'stopped' | 'ignition' | 'doors' | 'from-start' {
        if (sim.auto || sim.queueDrive) {
          sim.stop();
          kick();
          return 'stopped';
        }
        if (!sim.ignition) return 'ignition';
        if (sim.doors) return 'doors';
        let r: 'started' | 'from-start' = 'started';
        if (sim.doorsOut && sim.at) {
          // The doors are still swinging shut: go as soon as they are closed.
          sim.queueDrive = true;
        } else if (sim.resetting) {
          // Already being put back on the start: go as soon as it is down.
          sim.queueDrive = true;
          r = 'from-start';
        } else if (!sim.drive()) {
          sim.reset();
          // With reduced motion the reset is instant, so the run can go at once.
          if (!sim.drive()) sim.queueDrive = true;
          r = 'from-start';
        }
        kick();
        return r;
      },
      reset() {
        sim.reset();
        kick();
      },
      /** The page scroll: 0 parks it at A, 1 at B; in between it is that share of the way along the lane. */
      scroll(k: number) {
        if (sim.scrollTo(k)) kick();
      },
      /** The middle of the car on the desk (for moving it by hand). */
      mid() {
        const p = sim.pose;
        return { x: p.x + CAR.MID * Math.cos(p.h), y: p.y + CAR.MID * Math.sin(p.h) };
      },
      /** Move it by hand: where its middle should go (desk units), or null to let go. */
      push(to: { x: number; y: number } | null) {
        if (to && sim.auto) sim.stop();
        sim.push = to;
        kick();
      },
    },
    invalidate,
    warmUp,
    dispose() {
      disposed = true;
      if (blink) clearInterval(blink);
      cancelAnimationFrame(raf);
      ro.disconnect();
      seen.disconnect();
      scene.traverse((n) => {
        const m = n as THREE.Mesh;
        if (m.geometry) m.geometry.dispose?.();
        const mats = m.userData?.mats as Mats | undefined;
        for (const mm of [mats?.line, mats?.render, ...((m.userData?.multi as THREE.Material[] | null) ?? [])]) {
          if (mm && !Array.isArray(mm)) mm.dispose();
        }
      });
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      canvas.remove();
    },
  };

  function kick() {
    moved = true;
    invalidate();
    sendCar(performance.now(), true);
  }

  function ob0(o: DeskObj) {
    return o;
  }
}

function easeOut(t: number) {
  const k = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - k, 3);
}

function convexHull(points: Pt[]): Pt[] {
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

