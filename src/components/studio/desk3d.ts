import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { processSteps } from '@/data/studio';
import { CALENDAR_START_COL, REPORT_DAYS } from './deskParts';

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
  /** Lamp brightness 0–1 (already eased). */
  lamp: number;
  /** Car position: rear end along the desk (x) and centre line across it (y). */
  carX: number;
  carY: number;
  /** Hovered or focused object id. */
  hover: string | null;
  /** Hovered part inside the object (a book, a key, a date, a card). */
  part: string | null;
  /** Desk object whose content is open (book cover, folio, papers, screen). */
  open: string | null;
  /** 0 → 1 staggered entrance. */
  intro: number;
  /** The car is being dragged. */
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

const KEY_ROWS = ['1234567890-=', 'QWERTYUIOP[]', "ASDFGHJKL;'", 'ZXCVBNM,./'];

export type Desk3D = ReturnType<typeof createDesk3D>;

export function createDesk3D(host: HTMLElement, opts: { onHulls: () => void; reduced: boolean }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
  const st: Desk3DState = { openTop: 0, openBottom: 0, lamp: 0, carX: 4, carY: 68, hover: null, part: null, open: null, intro: 1, dragging: false, view3d: 0 };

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

  // Plant in a stone pot (decor): the leaves sway when the pointer is over it.
  const plant = object('plant', W(-34, 24, 0));
  {
    const o = plant.group.position;
    plant.group.add(box([-44, -24, 14, 34, 0, 24], '#d8cfbf', { origin: o }));
    const stems = new THREE.Group();
    stems.position.copy(W(-34, 24, 24).sub(o));
    plant.group.add(stems);
    const tips: [number, number, number][] = [
      [-40, 22, 66],
      [-30, 26, 78],
      [-24, 18, 60],
      [-38, 30, 52],
      [-34, 22, 88],
    ];
    const leafGeo = new THREE.SphereGeometry(1, 14, 10);
    disposables.push(leafGeo);
    tips.forEach((t, i) => {
      const rel: [number, number, number] = [t[0] + 34, t[1] - 24, t[2] - 24];
      stems.add(rod([0, 0, 0], rel, 0.45, '#6d6252'));
      [-1, 1].forEach((s) => {
        const leaf = new THREE.Mesh(leafGeo, lit(i % 2 ? '#7e8966' : '#6f7a57', { rough: 0.9 }));
        leaf.scale.set(1.3, 4.4, 0.5);
        leaf.position.copy(W(rel[0] + s * 4, rel[1], rel[2] - 8));
        leaf.rotation.set(0.3, s * 0.4, s * (0.55 + i * 0.1));
        register(leaf, { line: paperBasic(), render: leaf.material as THREE.Material }, { edges: false, outline: true });
        stems.add(leaf);
      });
    });
    const sway = new Damp(0, 3);
    let t0 = 0;
    anims.push(() => {
      sway.t = st.hover === 'plant' ? 1 : 0;
      const moving = sway.step(1 / 60, instant);
      t0 += 1 / 60;
      stems.rotation.z = sway.v * Math.sin(t0 * 2.4) * 0.05;
      stems.rotation.x = sway.v * Math.cos(t0 * 1.9) * 0.04;
      return moving || sway.v > 0.001;
    });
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

  // Desk: steel legs on the right, an oak drawer pedestal, a travertine top. Not a button itself.
  const desk = object('desk', W(80, 40, 36));
  {
    const o = desk.group.position;
    const steel = { origin: o, rough: 0.4, metal: 0.5, r: 0.9 };
    // Right: a steel frame of two posts on a floor rail, braced under the top.
    desk.group.add(box([152, 156, 4, 8, 1.5, 72], STEEL, steel));
    desk.group.add(box([152, 156, 72, 76, 1.5, 72], STEEL, steel));
    desk.group.add(box([151, 157, 1, 79, 0, 2.2], STEEL, steel));
    desk.group.add(box([152.5, 155.5, 8, 72, 66, 69.5], STEEL, steel));
    // Plinth and the oak drawer pedestal.
    desk.group.add(box([7, 45, 8, 73, 0, 4], STEEL, steel));
    desk.group.add(box([4, 48, 6, 76, 4, 72], OAK, { origin: o, rough: 0.7, r: 1 }));
    // Modesty panel at the back, between the pedestal and the frame.
    desk.group.add(box([48, 152, 3, 4.5, 34, 71.5], OAK, { origin: o, rough: 0.72, r: 0.5 }));
    // Travertine top with a softened edge, and a cable grommet behind the monitor.
    desk.group.add(box([0, 160, 0, 80, 72, 76], STONE, { origin: o, rough: 0.55, r: 1.1 }));
    desk.group.add(cyl(84, 5.5, 75.9, 0.3, 2.2, STEEL, { origin: o, rough: 0.4, metal: 0.5 }));
  }
  // Dark openings in the pedestal behind pulled-out drawers.
  const holes = ([[42, 68], [8, 38]] as const).map(([z0, z1]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(38, z1 - z0 - 2), new THREE.MeshBasicMaterial({ color: '#2a241d', transparent: true, opacity: 0 }));
    m.position.copy(W(26, 76.08, (z0 + z1) / 2));
    m.renderOrder = 1;
    scene.add(m);
    disposables.push(m.geometry, m.material as THREE.Material);
    return m;
  });

  // Drawers: a front, an open tray behind it, and what is inside; they slide out along +y.
  const drawerObj = (id: 'drawer-top' | 'drawer-bottom', z0: number, z1: number, label: string) => {
    const ob = object(id, W(26, 77, (z0 + z1) / 2));
    const o = ob.group.position;
    const front = box([7, 45, 76, 77.5, z0, z1], OAK_LIGHT, { origin: o, rough: 0.65, r: 0.7 });
    ob.group.add(front);
    // Tray (hidden inside the pedestal when closed).
    const tray = new THREE.Group();
    ob.group.add(tray);
    tray.add(box([9, 43, 42, 76, z0 + 1, z0 + 2], '#8f7a5c', { origin: o }));
    tray.add(box([9, 10, 42, 76, z0 + 2, z1 - 6], '#b39468', { origin: o }));
    tray.add(box([42, 43, 42, 76, z0 + 2, z1 - 6], '#b39468', { origin: o }));
    tray.add(box([9, 43, 42, 43, z0 + 2, z1 - 6], '#b39468', { origin: o }));
    // A recessed panel, a bar handle on two standoffs, and a label.
    const panel = box([9.5, 42.5, 77.5, 77.9, z0 + 2, z1 - 2], OAK, { origin: o, rough: 0.7, r: 0.15 });
    ob.group.add(panel);
    const metal = { origin: o, rough: 0.3, metal: 0.7, r: 0.45 };
    const handle = box([19, 33, 79.2, 80.4, z1 - 5.8, z1 - 4.4], STEEL, metal);
    ob.group.add(handle, box([20, 21.2, 77.9, 79.4, z1 - 5.6, z1 - 4.6], STEEL, metal), box([30.8, 32, 77.9, 79.4, z1 - 5.6, z1 - 4.6], STEEL, metal));
    const tag = decal('front', [22, 77.9, z1 - 8.5], 8, 4, (g) => {
      g.fillStyle = SHEET;
      g.fillRect(0, 0, 8, 4);
      g.strokeStyle = INK;
      g.lineWidth = 0.15;
      g.strokeRect(0.1, 0.1, 7.8, 3.8);
      g.fillStyle = INK;
      g.font = `2.3px ${MONO()}`;
      g.textAlign = 'center';
      g.fillText(label, 4, 2.9);
    }, o).mesh;
    ob.group.add(tag);
    // The clickable outline is the front only (the tray stays inside the pedestal).
    ob.hit = [front, panel, handle, tag];
    return { ob, tray };
  };
  const dTop = drawerObj('drawer-top', 42, 68, 'CV');
  const dBot = drawerObj('drawer-bottom', 8, 38, 'CASES');
  // What is inside: the CV folder (top), the case files (bottom). They ride with their drawer.
  const cvObj = object('cv', W(26, 60, 70), { shown: () => st.openTop > 0.55 });
  {
    const o = cvObj.group.position;
    cvObj.group.add(box([12, 40, 46, 72, 69, 71], STEEL, { origin: o, rough: 0.5 }));
    cvObj.group.add(
      decal('top', [15, 49, 71], 16, 10, (g) => {
        g.fillStyle = SHEET;
        g.fillRect(0, 0, 16, 10);
        g.fillStyle = INK;
        g.font = `600 5.4px ${DISPLAY()}`;
        g.fillText('CV', 2, 7);
      }, o).mesh,
    );
  }
  const caseObj = object('casefiles', W(26, 60, 36), { shown: () => st.openBottom > 0.55 });
  {
    const o = caseObj.group.position;
    ['#2f5d47', STEEL, '#b9ab95'].forEach((c, i) => caseObj.group.add(box([12 + i, 40 + i, 46 - i, 72 - i, 33 + i * 1.8, 34.6 + i * 1.8], c, { origin: o })));
    caseObj.group.add(
      decal('top', [15, 47, 38.3], 20, 7, (g) => {
        g.fillStyle = SHEET;
        g.fillRect(0, 0, 20, 7);
        g.fillStyle = INK;
        g.font = `3.4px ${MONO()}`;
        g.fillText('CASES', 2, 4.8);
      }, o).mesh,
    );
  }

  // Book stack: three books; the hovered one lifts, and the top cover opens when the stack is opened.
  const books = object('books', W(21, 21, 81));
  const bookMeshes: THREE.Group[] = [];
  let cover: THREE.Group | null = null;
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
            gx.fillText('SKILLS · CV', 0.5, 3.6);
          }, c0).mesh,
        );
        cover = hinge;
      }
      bookMeshes.push(g);
    });
  }
  const bookLift = [new Damp(0, 14), new Damp(0, 14), new Damp(0, 14)];
  const coverOpen = new Damp(0, 7);

  // Calendar: August 2026 with the report period marked; dates highlight under the pointer.
  const calendar = object('calendar', W(27, 54.5, 84.5));
  let calHover = -1;
  const calDecal = (() => {
    const o = calendar.group.position;
    // A tent calendar: a base plate, a front leaf leaning back, a back leaf, wire rings over the top.
    calendar.group.add(box([17.4, 36.6, 50.6, 58.4, 76, 76.8], '#e7e0d3', { origin: o, rough: 0.85, r: 0.35 }));
    const frontPivot = W(27, 57, 76.4);
    const leaf = new THREE.Group();
    leaf.position.copy(frontPivot).sub(o);
    leaf.rotation.x = -0.15;
    calendar.group.add(leaf);
    leaf.add(box([18, 36, 56.4, 57, 76.4, 93.2], SHEET, { origin: frontPivot, rough: 0.9, r: 0.2 }));
    const backPivot = W(27, 51.2, 76.4);
    const back = new THREE.Group();
    back.position.copy(backPivot).sub(o);
    back.rotation.x = 0.2;
    calendar.group.add(back);
    back.add(box([18, 36, 50.9, 51.5, 76.4, 92.4], '#d9d1c2', { origin: backPivot, rough: 0.85, r: 0.2 }));
    const ringGeo = new THREE.TorusGeometry(0.62, 0.11, 6, 16);
    disposables.push(ringGeo);
    for (let i = 0; i < 7; i++) {
      const ring = new THREE.Mesh(ringGeo, lit(STEEL, { rough: 0.3, metal: 0.7 }));
      ring.rotation.y = Math.PI / 2;
      ring.position.copy(W(19.6 + i * 2.47, 56.7, 93.2).sub(frontPivot));
      ring.castShadow = true;
      leaf.add(ring);
    }
    const d = decal('front', [18.3, 57, 92.7], 17.4, 16.4, (g) => {
      g.fillStyle = INK;
      g.font = `600 1.8px ${MONO()}`;
      g.fillText('AUG 2026', 0.6, 2.3);
      g.font = `1.05px ${MONO()}`;
      g.fillStyle = OXIDE;
      g.textAlign = 'right';
      g.fillText('REPORT 15–27', 16.9, 2.2);
      g.textAlign = 'left';
      for (let day = 1; day <= 31; day++) {
        const idx = CALENDAR_START_COL + day - 1;
        const c = idx % 7, r = Math.floor(idx / 7);
        const x = 0.6 + c * 2.42, y = 3.6 + r * 2.1;
        const inPeriod = day >= 15 && day <= 27;
        const logged = REPORT_DAYS.has(day);
        if (day === calHover) {
          g.fillStyle = INK;
          g.fillRect(x - 0.15, y - 0.05, 2.25, 1.95);
        } else if (inPeriod) {
          g.fillStyle = logged ? 'rgba(154,58,32,0.85)' : 'rgba(154,58,32,0.22)';
          g.fillRect(x - 0.15, y - 0.05, 2.25, 1.95);
        }
        g.fillStyle = day === calHover || (inPeriod && logged) ? '#f9f7f2' : 'rgba(22,24,27,0.7)';
        g.font = `1.2px ${MONO()}`;
        g.textAlign = 'center';
        g.fillText(String(day), x + 0.98, y + 1.35);
        g.textAlign = 'left';
      }
    }, frontPivot, 40);
    leaf.add(d.mesh);
    d.mesh.userData.calendar = true;
    return d;
  })();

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
    const key = `${screen.toFixed(3)}|${power.toFixed(3)}`;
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
    g.fillText('Dealflow OS', 3, 6);
    g.fillStyle = OXIDE;
    g.font = `2.2px ${MONO()}`;
    g.fillText('▸ SELECT TO OPEN', 3, 10.4);
    BARS.forEach((b, i) => {
      const h = b * 2 * easeOut(screen * 1.7 - i * 0.07);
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
        const x = 5.2 + j * 5, y = 30 - v * 0.9;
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

  // Monitor: a rounded foot, a neck into a back housing, a slim panel with a power light on its chin.
  const monitor = object('monitor', W(70, 18, 109));
  let led: THREE.Mesh;
  {
    const o = monitor.group.position;
    const metal = { origin: o, rough: 0.35, metal: 0.55 };
    monitor.group.add(box([59, 81, 9, 25, 76, 77.4], STEEL, { ...metal, r: 0.65 }));
    monitor.group.add(box([67.5, 72.5, 12.6, 15.6, 77.2, 100], STEEL, { ...metal, r: 1 }));
    monitor.group.add(box([46, 94, 13.4, 16.4, 94, 124], '#2b2e33', { origin: o, rough: 0.45, metal: 0.25, r: 1.4 }));
    monitor.group.add(box([38, 102, 16, 20, 90, 128], '#24272b', { origin: o, rough: 0.3, metal: 0.2, r: 1.2 }));
    led = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshStandardMaterial({ color: '#8dbba5', emissive: '#8dbba5', emissiveIntensity: 0, roughness: 0.4 }));
    led.position.copy(W(98.4, 20.1, 91).sub(o));
    led.raycast = () => {};
    monitor.group.add(led);
    disposables.push(led.geometry, led.material as THREE.Material);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(60, 34), new THREE.MeshBasicMaterial({ map: screenTex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    scr.position.copy(W(70, 20.05, 109).sub(o));
    scr.userData.screen = true;
    monitor.group.add(scr);
    disposables.push(scr.geometry, scr.material as THREE.Material);
  }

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
  }

  // Keyboard: a low rounded case, a darker plate, and sculpted keycaps that press down one by one.
  const keyboard = object('keyboard', W(73, 48, 77));
  const keys = new Map<string, { mesh: THREE.Mesh; d: Damp; held: boolean; until: number }>();
  {
    const o = keyboard.group.position;
    keyboard.group.add(box([49.4, 96.6, 41.4, 55, 76, 77.3], '#d9d4cb', { origin: o, rough: 0.55, r: 0.8 }));
    keyboard.group.add(box([50.4, 95.6, 42.1, 54.3, 77.25, 77.45], '#bdb6aa', { origin: o, rough: 0.7, r: 0.06 }));
    const kw = 3.3, kd = 2.05, gap = 0.32;
    const capGeo = new RoundedBoxGeometry(kw, 1.1, kd, 2, 0.34);
    const capEdge = new THREE.BoxGeometry(kw, 1.1, kd);
    disposables.push(capGeo, capEdge);
    const addKey = (label: string, x: number, y: number, w = kw) => {
      const geo = w === kw ? capGeo : new RoundedBoxGeometry(w, 1.1, kd, 2, 0.34);
      const edge = w === kw ? capEdge : new THREE.BoxGeometry(w, 1.1, kd);
      const m = new THREE.Mesh(geo, lit('#f1eee8', { rough: 0.5 }));
      m.position.copy(W(x + w / 2, y + kd / 2, 77.95).sub(o));
      m.userData.part = label;
      m.userData.rest = m.position.y;
      register(m, { line: paperBasic(), render: m.material as THREE.Material }, { shadow: false, edgeGeo: edge });
      if (w !== kw) edge.dispose();
      keyboard.group.add(m);
      keys.set(label, { mesh: m, d: new Damp(0, 30), held: false, until: 0 });
    };
    KEY_ROWS.forEach((row, r) => {
      const x0 = 51.2 + r * 0.9;
      [...row].forEach((ch, i) => addKey(ch, x0 + i * (kw + gap), 42.6 + r * (kd + gap)));
    });
    addKey('Space', 60, 42.6 + 4 * (kd + gap), 22);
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
  }

  // Proposal folio: a cover hinged at the back edge over a printed sheet (the process).
  const folio = object('folio', W(112, 70, 76.7));
  let folioCover: THREE.Group;
  const folioOpen = new Damp(0, 7);
  {
    const o = folio.group.position;
    folio.group.add(box([98, 126, 63, 77, 76, 76.6], '#1d3a2d', { origin: o }));
    folio.group.add(
      decal('top', [99.5, 64, 76.6], 25, 12, (g) => {
        g.fillStyle = SHEET;
        g.fillRect(0, 0, 25, 12);
        g.fillStyle = INK;
        g.font = `1.7px ${MONO()}`;
        g.fillText('PROCESS', 1.2, 2.4);
        processSteps.forEach((s, i) => g.fillText(`${s.n} ${s.title}`, 1.2, 4.6 + i * 1.6));
      }, o).mesh,
    );
    folioCover = new THREE.Group();
    folioCover.position.copy(W(112, 63, 77).sub(o));
    folio.group.add(folioCover);
    const c0 = W(112, 63, 77);
    folioCover.add(box([98, 126, 63, 77, 76.6, 77.4], '#24473a', { origin: c0 }));
    folioCover.add(
      decal('top', [101, 65, 77.4], 22, 10, (g) => {
        g.strokeStyle = 'rgba(255,228,205,0.6)';
        g.lineWidth = 0.15;
        g.strokeRect(0.1, 0.1, 21.8, 9.8);
      }, c0).mesh,
    );
  }

  // Mug (decor): a wisp of steam rises while the pointer is over it.
  const mug = object('mug', W(140, 56, 81));
  const steam: THREE.Mesh[] = [];
  {
    const o = mug.group.position;
    // A turned ceramic body: foot ring, slightly flared wall, rolled lip, hollow inside.
    const profile = [
      [0, 0], [3.55, 0], [3.85, 0.15], [3.95, 0.55], [4.05, 5], [4.15, 9.6], [4.05, 10], [3.75, 10], [3.62, 9.6], [3.5, 1.3], [0, 1.3],
    ].map(([r, h]) => new THREE.Vector2(r, h));
    const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), lit('#f1ede5', { rough: 0.38 }));
    (body.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    body.position.copy(W(140, 56, 76).sub(o));
    register(body, { line: paperBasic(), render: body.material as THREE.Material }, { edges: 40, outline: true });
    mug.group.add(body);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), lit('#3a2a20', { rough: 0.2 }));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.copy(W(140, 56, 84.4).sub(o));
    coffee.userData.mats = { line: null, render: coffee.material };
    all.push({ mesh: coffee, mats: coffee.userData.mats });
    mug.group.add(coffee);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.62, 10, 22, Math.PI), lit('#f1ede5', { rough: 0.38 }));
    handle.position.copy(W(144, 56, 81).sub(o));
    handle.rotation.z = -Math.PI / 2;
    register(handle, { line: paperBasic(), render: handle.material as THREE.Material }, { edges: false, outline: true });
    mug.group.add(handle);
    const sg = new THREE.SphereGeometry(1.4, 10, 8);
    disposables.push(sg);
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
      s.userData.k = i / 3;
      s.raycast = () => {};
      mug.group.add(s);
      steam.push(s);
    }
  }
  const steamOn = new Damp(0, 4);
  let steamT = 0;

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

  // Toy car: a GLB model (loaded lazily); a simple block stands in until it arrives.
  const car = object('car', W(11, 68, 76));
  const carBody = new THREE.Group();
  car.group.add(carBody);
  let carLoaded = false;
  {
    const ph = box([-7, 7, -3, 3, 0, 4], '#b4462b');
    ph.position.set(0, 2, 0);
    carBody.add(ph);
    new GLTFLoader().load(
      '/models/desk-car.glb',
      (gltf) => {
        if (disposed) return;
        carBody.clear();
        const meshes: THREE.Mesh[] = [];
        gltf.scene.traverse((n) => {
          if ((n as THREE.Mesh).isMesh) meshes.push(n as THREE.Mesh);
        });
        meshes.forEach((m) => {
          const name = (m.material as THREE.Material).name;
          const src = m.material as THREE.MeshStandardMaterial;
          const glass = name === 'glass', lamp = name === 'lamp', rim = name === 'rim';
          const r = new THREE.MeshStandardMaterial({
            color: src.color,
            roughness: glass ? 0.15 : name === 'body' ? 0.35 : rim ? 0.3 : 0.7,
            metalness: rim ? 0.6 : name === 'body' ? 0.15 : 0,
            emissive: lamp ? '#ffe9c8' : '#000000',
            emissiveIntensity: lamp ? 0.4 : 0,
            flatShading: true,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
          });
          m.geometry.computeVertexNormals();
          m.material = r;
          register(m, { line: paperBasic(), render: r }, { edges: 50, outline: true });
          disposables.push(m.geometry, src);
        });
        // The model faces +X (forward), sits on its wheels at y = 0 and is centred.
        carBody.add(gltf.scene);
        carLoaded = true;
        applyMode();
        invalidate();
      },
      undefined,
      () => {},
    );
  }
  const heading = new Damp(0, 6);
  const carPos = { x: st.carX, y: st.carY };

  // Desk lamp: base, an arm, a shade with a bulb; switched on it throws a warm spot with soft shadows.
  const lamp = object('lamp', W(134, 22, 96));
  const spot = new THREE.SpotLight('#ffcf8a', 0, 260, 0.62, 0.65, 1.2);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.3, 16, 12), new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffd9a3', emissiveIntensity: 0 }));
  const glow = new THREE.Mesh(new THREE.ConeGeometry(30, 38, 36, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd9a3', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const coneLines: LineSegments2[] = [];
  let lampSwitch: THREE.Mesh | null = null;
  {
    const o = lamp.group.position;
    const hit: THREE.Object3D[] = [];
    const add = (m: THREE.Object3D) => {
      lamp.group.add(m);
      hit.push(m);
      return m;
    };
    // A weighted base in two steps, with a round switch that glows while the lamp is on.
    add(cyl(146, 14, 76, 1.6, 6.8, STEEL, { origin: o, rough: 0.35, metal: 0.55, r2: 6.4, seg: 40 }));
    add(cyl(146, 14, 77.6, 1.4, 3.4, STEEL, { origin: o, rough: 0.35, metal: 0.55, r2: 2.6 }));
    lampSwitch = add(cyl(150.6, 9.8, 77.5, 0.7, 1.05, '#d8d2c6', { origin: o, rough: 0.5 })) as THREE.Mesh;
    const arm: [number, number, number][] = [
      [146, 14, 78],
      [146, 14, 110],
      [130, 24, 124],
      [120, 31, 117],
    ];
    for (let i = 0; i < arm.length - 1; i++) add(rod(arm[i], arm[i + 1], 1.1, STEEL, o));
    // Ball joints at the elbow and the head.
    const jointGeo = new THREE.SphereGeometry(1.9, 18, 12);
    disposables.push(jointGeo);
    [arm[1], arm[2]].forEach((p) => {
      const j = new THREE.Mesh(jointGeo, lit(STEEL, { rough: 0.3, metal: 0.6 }));
      j.position.copy(W(...p).sub(o));
      register(j, { line: new THREE.MeshBasicMaterial({ color: INK }), render: j.material as THREE.Material }, { edges: false });
      add(j);
    });
    // Shade: an open cone around the bulb, aimed at the desk in front of the lamp.
    const head = new THREE.Group();
    head.position.copy(W(118, 31, 113).sub(o));
    lamp.group.add(head);
    const aim = W(112, 50, 76).sub(W(118, 31, 113)).normalize();
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(3, 7.5, 9, 28, 1, true), lit(STEEL, { rough: 0.4, metal: 0.4 }));
    (shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    register(shade, { line: paperBasic(), render: shade.material as THREE.Material }, { edges: 30, outline: true });
    head.add(shade);
    // A rolled rim on the open end and a cap at the back of the shade.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.38, 8, 40), lit(STEEL, { rough: 0.3, metal: 0.6 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, -4.5, 0);
    register(rim, { line: new THREE.MeshBasicMaterial({ color: INK }), render: rim.material as THREE.Material }, { edges: false });
    head.add(rim);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(3.05, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lit(STEEL, { rough: 0.35, metal: 0.5 }));
    cap.position.set(0, 4.5, 0);
    register(cap, { line: paperBasic(), render: cap.material as THREE.Material }, { edges: false, outline: true });
    head.add(cap);
    bulb.position.set(0, -2.2, 0);
    head.add(bulb);
    bulb.userData.mats = { line: paperBasic(), render: bulb.material };
    all.push({ mesh: bulb, mats: bulb.userData.mats });
    // Light: from the bulb towards the desk.
    spot.position.copy(W(118, 31, 111));
    spot.target.position.copy(W(112, 50, 76));
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0008;
    spot.shadow.radius = 6;
    scene.add(spot, spot.target);
    // Glow volume (render) and a dashed cone (drawing).
    glow.position.set(0, -4.5 - 19, 0);
    glow.rotation.x = 0;
    glow.raycast = () => {};
    glow.userData.renderOnly = true;
    head.add(glow);
    disposables.push(bulb.geometry, bulb.material as THREE.Material, glow.geometry, glow.material as THREE.Material);
    const a = W(112, 36, 108), b = W(124, 26, 108), c = W(96, 66, 76.2), d = W(140, 44, 76.2);
    const seg = [a, c, b, d, c, d].flatMap((v) => [v.x, v.y, v.z]);
    const lg = new LineSegmentsGeometry().setPositions(seg);
    const cl = new LineSegments2(lg, dashLine.clone());
    cl.computeLineDistances();
    cl.userData.lineOnly = true;
    cl.userData.lamp = true;
    scene.add(cl);
    coneLines.push(cl);
    lamp.hit = [...hit, shade];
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
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1) * pixelBoost);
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

  /* ---------- frame loop ---------- */
  let raf = 0;
  let last = 0;
  let disposed = false;
  let hullsDirty = true;
  let screenNow = 1, powerNow = 1;
  function invalidate() {
    if (!raf && !disposed) raf = requestAnimationFrame(frame);
  }

  const rest = new THREE.Vector3();
  function frame(t: number) {
    raf = 0;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    let more = false;

    // The 3D view follows the scroll.
    cam3d.t = st.view3d;
    if (cam3d.step(dt, instant)) more = true;
    placeCamera();

    // Entrance: each object drops in, back to front.
    const n = objs.size;
    for (const ob of objs.values()) {
      const e = st.intro >= 1 ? 1 : easeOut((st.intro - (ob.order / n) * 0.62) / 0.38);
      ob.lift.t = st.hover === ob.id && !['desk', 'map', 'monitor', 'plant', 'mug'].includes(ob.id) ? 1.6 : 0;
      if (ob.id === 'car' && st.dragging) ob.lift.t = 1.2;
      if (ob.lift.step(dt, instant)) more = true;
      rest.copy(ob.base);
      ob.group.position.set(rest.x, rest.y + ob.lift.v + (1 - e) * 4.4, rest.z);
      const shown = ob.shown ? ob.shown() : true;
      ob.group.visible = e > 0.02 && shown;
    }

    // Drawers slide along +y (world +Z) and carry what is inside.
    const openD = [st.openTop, st.openBottom];
    [dTop, dBot].forEach((d, i) => {
      d.ob.group.position.z += openD[i] * 34;
      holes[i].material.opacity = Math.min(1, openD[i] * 6) * (mode === 'line' ? 0.85 : 0.9);
      (holes[i].material as THREE.MeshBasicMaterial).color.set(mode === 'line' ? INK : '#2a241d');
    });
    cvObj.group.position.z += st.openTop * 34;
    caseObj.group.position.z += st.openBottom * 34;

    // Books: the hovered book lifts; the cover of the top book opens while the stack is open.
    bookMeshes.forEach((g, i) => {
      bookLift[i].t = st.hover === 'books' && st.part === String(i) ? 2.2 : 0;
      if (bookLift[i].step(dt, instant)) more = true;
      g.position.y = bookLift[i].v;
      g.rotation.z = bookLift[i].v * 0.02;
    });
    coverOpen.t = st.open === 'books' ? 1 : 0;
    if (coverOpen.step(dt, instant)) more = true;
    if (cover) cover.rotation.z = coverOpen.v * 2.1;

    // Folio cover lifts open on its back edge; the papers' top sheet slides out.
    folioOpen.t = st.open === 'folio' ? 1 : st.hover === 'folio' ? 0.12 : 0;
    if (folioOpen.step(dt, instant)) more = true;
    folioCover.rotation.x = -folioOpen.v * 1.9;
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
    nbCover.rotation.x = -ease(nv / 0.4) * 1.95;
    nbPages.forEach((p, i) => {
      // The top page (last added) turns first; each settles a little in front of the one before.
      const order = nbPages.length - 1 - i;
      p.rotation.x = -ease((nv - 0.3 - order * 0.16) / 0.3) * (1.9 - order * 0.06);
    });
    const above = [...nbPages, nbCover];
    nbPrint.forEach((m, k) => (m.visible = above[k].rotation.x < -0.25));

    // Card holder: the front card rises out of the stack on hover.
    cardUp.t = st.hover === 'card' ? 1 : 0;
    if (cardUp.step(dt, instant)) more = true;
    cardFront.position.y = cardUp.v * 1.8;

    // Monitor power light follows the power-on; the lamp switch glows while the lamp is on.
    (led.material as THREE.MeshStandardMaterial).emissiveIntensity = mode === 'render' ? 0.3 + powerNow * 1.4 : 0;
    if (lampSwitch) {
      const m = lampSwitch.material as THREE.MeshStandardMaterial;
      if (m.emissive) {
        m.emissive.set('#ffcf8a');
        m.emissiveIntensity = st.lamp * 0.9;
      }
      lampSwitch.position.y = (lampSwitch.userData.restY ??= lampSwitch.position.y) - st.lamp * 0.25;
    }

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

    // Calendar: redraw when the hovered date changes.
    const day = st.hover === 'calendar' && st.part ? +st.part : -1;
    if (day !== calHover) {
      calHover = day;
      calDecal.redraw();
    }

    // Keys press while held, and spring back.
    const now = performance.now();
    for (const k of keys.values()) {
      if (k.until && now > k.until && !k.held) k.until = 0;
      k.d.t = k.held || k.until ? 1 : 0;
      if (k.d.step(dt, instant)) more = true;
      if (k.until) more = true;
      k.mesh.position.y = (k.mesh.userData.rest as number) - k.d.v * 0.75;
      const mat = k.mesh.material as THREE.MeshStandardMaterial;
      if (mat.color) mat.color.set(mode === 'render' ? (k.d.v > 0.5 ? '#e8c3b4' : '#f1eee8') : k.d.v > 0.5 ? '#cfc8bc' : PAPER);
    }

    // Car: follow its position; turn to face where it goes (reversing keeps the heading).
    const tx = st.carX + 7, ty = st.carY;
    const dx = tx - carPos.x, dy = ty - carPos.y;
    const k = instant ? 1 : 1 - Math.exp(-dt * 14);
    const vx = dx * k, vy = dy * k;
    carPos.x += vx;
    carPos.y += vy;
    const speed = Math.hypot(vx, vy) / Math.max(dt, 1e-3);
    if (speed > 2) {
      let want = Math.atan2(vy, vx);
      if (Math.abs(angDiff(want, heading.v)) > (100 * Math.PI) / 180) want += Math.PI;
      heading.t = heading.v + angDiff(want, heading.v);
    } else if (Math.abs(dy) < 0.05 && Math.abs(angDiff(0, heading.v)) < 0.6 && !st.dragging) {
      // Settled near straight: straighten up.
      heading.t = heading.v + angDiff(Math.abs(angDiff(0, heading.v)) < Math.PI / 2 ? 0 : Math.PI, heading.v);
    }
    if (heading.step(dt, instant)) more = true;
    if (Math.abs(dx) + Math.abs(dy) > 0.01) more = true;
    car.group.position.x = carPos.x;
    car.group.position.z = carPos.y;
    // Desk heading → rotation about world Y (desk y is world Z, so the sign flips).
    carBody.rotation.y = -heading.v;
    carBody.rotation.z = st.dragging ? 0.03 : 0;

    // Lamp light, bulb and glow.
    spot.intensity = st.lamp * 420;
    (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = st.lamp * 2.2;
    (glow.material as THREE.MeshBasicMaterial).opacity = st.lamp * 0.12;
    spot.castShadow = st.lamp > 0.05;
    coneLines.forEach((c) => {
      c.visible = mode === 'line' && st.lamp > 0.01;
      (c.material as LineMaterial).opacity = 0.55 * st.lamp;
    });

    // Steam over the mug.
    steamOn.t = st.hover === 'mug' ? 1 : 0;
    if (steamOn.step(dt, instant)) more = true;
    if (steamOn.v > 0.001 && !instant) {
      steamT += dt;
      more = true;
    }
    steam.forEach((s) => {
      const ph = (steamT * 0.5 + (s.userData.k as number)) % 1;
      s.position.copy(W(140 + Math.sin(ph * 6 + (s.userData.k as number) * 4) * 1.2, 56, 86 + ph * 14).sub(W(140, 56, 81)));
      s.scale.setScalar(0.6 + ph * 1.4);
      (s.material as THREE.MeshBasicMaterial).opacity = steamOn.v * 0.5 * Math.sin(ph * Math.PI) * (mode === 'render' ? 1 : 0.6);
      (s.material as THREE.MeshBasicMaterial).color.set(mode === 'render' ? '#ffffff' : '#cfc9bf');
    });

    drawScreen(screenNow, powerNow);
    renderer.render(scene, cam);
    hullsDirty = true;
    opts.onHulls();
    if (more) invalidate();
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
      if (['desk', 'plant', 'mug'].includes(ob.id)) continue;
      if (ob.shown && !ob.shown()) continue;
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
      if (n.userData.calendar && h.uv) {
        // Date cell from the texture position.
        const u = h.uv.x * 17.4, v = (1 - h.uv.y) * 16.4;
        const c = Math.floor((u - 0.45) / 2.42), r2 = Math.floor((v - 3.55) / 2.1);
        const day = r2 * 7 + c - CALENDAR_START_COL + 1;
        if (c >= 0 && c < 7 && r2 >= 0 && day >= 1 && day <= 31) part = String(day);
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
      Object.assign(st, next);
      if ((lampBefore > 0.01) !== (st.lamp > 0.01)) applyMode();
      invalidate();
    },
    setMode(m: DeskMode) {
      if (m === mode) return;
      mode = m;
      applyMode();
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
      const q = Math.max(1, Math.min(3, Math.round(b * 2) / 2));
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
      invalidate();
      return true;
    },
    carLoaded: () => carLoaded,
    invalidate,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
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

  function ob0(o: DeskObj) {
    return o;
  }
}

function easeOut(t: number) {
  const k = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - k, 3);
}

function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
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

