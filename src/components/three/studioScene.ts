import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { profile } from '@/data/profile';
import { dailyLog, REPORT_PERIOD } from '@/data/report';
import type { Stage } from './engine';

/** "The Dealflow Studio": one daylit architectural studio, rendered on demand (no idle motion).
 *  Sunlight falls through a steel-framed window; the travertine desk carries the monitor, proposal
 *  folio, calendar and card stand, and the lead map hangs above the credenza. Each is a shortcut. */

export type StudioAnchor = { id: string; x: number; y: number; on: boolean };
export type StudioMood = 'day' | 'evening';
export type DrawerId = 'drawer-top' | 'drawer-bottom';
export type StudioSceneOptions = {
  mood?: StudioMood;
  /** Scroll stage progress, 0 = the room, 0.5 = the desk, 1 = the screen. */
  progress?: number;
  lamp?: boolean;
  onPick: (id: string) => void;
  onHover: (id: string | null) => void;
  onAnchors: (anchors: readonly StudioAnchor[]) => void;
};

const C = { paper: '#f7f5f0', ink: '#16181b', ink2: '#24272b', mute: '#77726a', line: 'rgba(22,24,27,0.14)', oxide: '#9a3a20' };
const WALL_Z = -1.6;

export function buildStudioScene(stage: Stage, opts: StudioSceneOptions) {
  const { scene, camera, quality, reducedMotion } = stage;
  scene.environmentIntensity = 0.5;

  // Light: low afternoon sun through the window (the only shadow caster), soft sky fill.
  const hemi = new THREE.HemisphereLight('#eef0f0', '#9d958a', 0.75);
  scene.add(hemi);
  const fill = new THREE.DirectionalLight('#e3e9f0', 0.35);
  fill.position.set(2, 2.5, 4);
  scene.add(fill);
  const sun = new THREE.DirectionalLight('#ffe9cc', 4.6);
  sun.position.set(-6.2, 4.4, 4.6);
  sun.target.position.set(-0.2, 0.2, -2.2);
  sun.castShadow = true;
  const sm = quality === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  // Materials.
  const plaster = new THREE.MeshStandardMaterial({ color: '#e6e1d8', roughness: 0.95 });
  const travertine = new THREE.MeshStandardMaterial({ map: stoneTexture(), color: '#e4dccd', roughness: 0.62 });
  const steel = new THREE.MeshStandardMaterial({ color: '#1d1f22', metalness: 0.55, roughness: 0.42 });
  const oak = new THREE.MeshStandardMaterial({ color: '#b89a76', roughness: 0.7 });
  const paperMat = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.85 });

  // Shell: polished concrete floor, a plaster back wall with one large steel window.
  const concrete = concreteTexture();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshStandardMaterial({ map: concrete, color: '#d0c9bd', roughness: 0.5, metalness: 0.02 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  // Solid back wall; the steel window sits in the left side wall, mostly out of frame, so the sun
  // rakes its pattern across the back wall, the desk and the floor.
  box(12, 4, 0.14, plaster, 0, 2, WALL_Z - 0.07);
  const SX = -2.7, Z0 = -0.2, Z1 = 2.6, Y0 = 0.25, Y1 = 2.8;
  const side = (z0: number, z1: number, y0: number, y1: number) => box(0.14, y1 - y0, z1 - z0, plaster, SX - 0.07, (y0 + y1) / 2, (z0 + z1) / 2);
  side(WALL_Z, 5, 0, Y0);
  side(WALL_Z, 5, Y1, 4);
  side(WALL_Z, Z0, Y0, Y1);
  side(Z1, 5, Y0, Y1);
  for (let i = 0; i <= 5; i++) box(0.08, Y1 - Y0, 0.03, steel, SX - 0.07, (Y0 + Y1) / 2, Z0 + (i * (Z1 - Z0)) / 5);
  box(0.08, 0.03, Z1 - Z0, steel, SX - 0.07, 2.15, (Z0 + Z1) / 2);
  const outsideMat = new THREE.MeshBasicMaterial({ map: outsideTexture(), toneMapped: false, color: '#e9e6df' });
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), outsideMat);
  outside.rotation.y = Math.PI / 2;
  outside.position.set(-5, 1.9, 0.2);
  scene.add(outside);
  box(12, 0.06, 0.02, steel, 0, 0.03, WALL_Z + 0.01).castShadow = false; // shadow-gap skirting

  // Oak slat feature behind the desk.
  for (let i = 0; i < 14; i++) box(0.045, 2.3, 0.03, oak, -0.72 + i * 0.085, 1.4, WALL_Z + 0.015);

  // Desk: travertine slab on a stone pedestal and a thin steel frame.
  const TOP = 0.76;
  const slab = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.05, 0.76, 2, 0.008), travertine);
  slab.position.set(-0.15, TOP - 0.025, -0.78);
  slab.castShadow = slab.receiveShadow = true;
  scene.add(slab);
  // Drawer pedestal: a travertine carcass with two oak drawers. Each drawer holds a file.
  const PED_FRONT = -0.5;
  box(0.4, TOP - 0.05, 0.62, travertine, -0.9, (TOP - 0.05) / 2, PED_FRONT - 0.31);
  const drawerParts = (h: number, y: number) => {
    const g = new THREE.Group();
    const front = new THREE.Mesh(new RoundedBoxGeometry(0.38, h - 0.012, 0.024, 2, 0.004), oak);
    front.position.z = 0.012;
    front.castShadow = front.receiveShadow = true;
    g.add(front);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.01, 0.014), steel);
    handle.position.set(0, h / 2 - 0.045, 0.031);
    g.add(handle);
    const inner = new THREE.MeshStandardMaterial({ color: '#cdbb9f', roughness: 0.8 });
    const floorD = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.008, 0.46), inner);
    floorD.position.set(0, -h / 2 + 0.03, -0.23);
    floorD.receiveShadow = true;
    g.add(floorD);
    [-0.17, 0.17].forEach((x) => {
      const sideD = new THREE.Mesh(new THREE.BoxGeometry(0.008, h * 0.6, 0.46), inner);
      sideD.position.set(x, -h / 2 + 0.03 + h * 0.3, -0.23);
      g.add(sideD);
    });
    const contents = new THREE.Group();
    contents.position.set(0, -h / 2 + 0.036, -0.17);
    g.add(contents);
    g.position.set(-0.9, y, PED_FRONT);
    scene.add(g);
    // The file rises to the drawer's rim as it opens, so it can be seen from the desk camera.
    return { g, contents, baseY: contents.position.y, rise: h + 0.02 };
  };
  const dTop = drawerParts(0.2, 0.58);
  const dBottom = drawerParts(0.3, 0.315);
  // Top drawer: the CV in a paper folder.
  const cvTex = labelTexture('CV', 'Experience · Skills', '#2b2e33', '#f7f5f0');
  const folderMat = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.7 });
  const cvFolder = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.01, 0.3), [folderMat, folderMat, new THREE.MeshStandardMaterial({ map: cvTex.tex, roughness: 0.85 }), folderMat, folderMat, folderMat]);
  cvFolder.rotation.y = 0.06;
  cvFolder.castShadow = true;
  dTop.contents.add(cvFolder);
  // Bottom drawer: three case files, the top one labelled.
  const caseTex = labelTexture('Case files', 'Evidence first');
  const caseFiles = new THREE.Group();
  ['#7c3a26', '#2b2e33', '#b9ab95'].forEach((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
    const mats = i === 2 ? [m, m, new THREE.MeshStandardMaterial({ map: caseTex.tex, roughness: 0.8 }), m, m, m] : m;
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.014, 0.31), mats);
    f.position.y = i * 0.016;
    f.rotation.y = (i - 1) * 0.07;
    f.castShadow = true;
    caseFiles.add(f);
  });
  dBottom.contents.add(caseFiles);
  [-0.44, -1.12].forEach((z) => box(0.03, TOP - 0.05, 0.03, steel, 0.78, (TOP - 0.05) / 2, z));
  box(0.03, 0.03, 0.68, steel, 0.78, 0.05, -0.78);

  // Monitor: slim graphite display with the overview dashboard (verified figures only).
  const monitor = new THREE.Group();
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.5, 0.022, 3, 0.008), steel);
  bezel.castShadow = true;
  monitor.add(bezel);
  const screenTex = monitorTexture();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.836, 0.476), new THREE.MeshBasicMaterial({ map: screenTex.tex, toneMapped: false, color: '#e9e7e2' }));
  screen.position.z = 0.0115;
  monitor.add(screen);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.3, 0.02), steel);
  neck.position.set(0, -0.36, -0.03);
  neck.castShadow = true;
  monitor.add(neck);
  const foot = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.01, 0.15, 2, 0.004), steel);
  foot.position.set(0, -0.505, 0);
  foot.castShadow = true;
  monitor.add(foot);
  monitor.position.set(-0.25, TOP + 0.51, -0.98);
  scene.add(monitor);

  const kb = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.012, 0.12, 2, 0.004), new THREE.MeshStandardMaterial({ color: '#d9d4cb', roughness: 0.55 }));
  kb.position.set(-0.27, TOP + 0.006, -0.6);
  kb.castShadow = true;
  scene.add(kb);

  // Credenza with a few objects, and the lead map above it.
  box(1.7, 0.46, 0.4, travertine, 1.6, 0.23, WALL_Z + 0.2);
  const vessel = new THREE.Mesh(
    new THREE.LatheGeometry([0.0, 0.07, 0.11, 0.1, 0.05, 0.045, 0.06].map((r, i) => new THREE.Vector2(r || 0.001, i * 0.05)), 40),
    new THREE.MeshPhysicalMaterial({ color: '#cbbfae', roughness: 0.75, clearcoat: 0.15 }),
  );
  vessel.position.set(2.2, 0.46, WALL_Z + 0.2);
  vessel.castShadow = true;
  scene.add(vessel);
  ['#2b2e33', '#b9ab95', '#7c4b33'].forEach((c, i) => box(0.3 - i * 0.02, 0.035, 0.22, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), 1.05, 0.478 + i * 0.035, WALL_Z + 0.2).rotateY(i * 0.08 - 0.06));

  const map = new THREE.Group();
  const mapTex = mapTexture();
  const mapFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.92, 0.025), steel);
  mapFrame.castShadow = true;
  map.add(mapFrame);
  const mapFace = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.88), new THREE.MeshStandardMaterial({ map: mapTex.tex, roughness: 0.9 }));
  mapFace.position.z = 0.0131;
  map.add(mapFace);
  map.position.set(1.55, 1.5, WALL_Z + 0.03);
  scene.add(map);

  // Proposal folio: oxblood leather with a sheet showing.
  const folio = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.004, 0.29), paperMat);
  sheet.position.set(0.03, 0.006, -0.02);
  sheet.castShadow = true;
  folio.add(sheet);
  const folioTex = folioTexture();
  const leather = new THREE.MeshStandardMaterial({ color: '#4e2419', roughness: 0.6 });
  const cover = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.012, 0.32, 2, 0.004), [leather, leather, new THREE.MeshStandardMaterial({ map: folioTex.tex, roughness: 0.55 }), leather, leather, leather]);
  cover.position.y = 0.014;
  cover.castShadow = true;
  folio.add(cover);
  folio.position.set(0.25, TOP, -0.55);
  folio.rotation.y = 0.32;
  scene.add(folio);

  // Calendar: a month card on a thin steel easel.
  const calendar = new THREE.Group();
  const calTex = calendarTexture();
  const calCard = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.21, 0.004), [paperMat, paperMat, paperMat, paperMat, new THREE.MeshStandardMaterial({ map: calTex.tex, roughness: 0.85 }), paperMat]);
  calCard.position.set(0, 0.12, 0);
  calCard.rotation.x = -0.18;
  calCard.castShadow = true;
  calendar.add(calCard);
  const easel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.006, 0.08), steel);
  easel.position.set(0, 0.003, 0.01);
  easel.castShadow = true;
  calendar.add(easel);
  calendar.position.set(-0.88, TOP, -0.92);
  calendar.rotation.y = 0.35;
  scene.add(calendar);

  // Card stand: a travertine block holding a business card.
  const card = new THREE.Group();
  const block = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.03, 0.05, 2, 0.004), travertine);
  block.position.y = 0.015;
  block.castShadow = true;
  card.add(block);
  const cardTex = cardTexture();
  const cardFace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.002), [paperMat, paperMat, paperMat, paperMat, new THREE.MeshStandardMaterial({ map: cardTex.tex, roughness: 0.8 }), paperMat]);
  cardFace.position.set(0, 0.058, 0);
  cardFace.rotation.x = -0.2;
  cardFace.castShadow = true;
  card.add(cardFace);
  card.position.set(0.52, TOP, -0.8);
  card.rotation.y = -0.4;
  scene.add(card);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.08, 32), new THREE.MeshPhysicalMaterial({ color: '#f1ede5', roughness: 0.35, clearcoat: 0.4 }));
  cup.position.set(0.12, TOP + 0.04, -0.82);
  cup.castShadow = true;
  scene.add(cup);

  // Notebook with a pencil, left of the keyboard.
  const notebook = new THREE.Group();
  const nbTex = labelTexture('Notes', '', '#24272b', 'rgba(247,245,240,0.8)');
  const nbMat = new THREE.MeshStandardMaterial({ color: '#24272b', roughness: 0.7 });
  const nb = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.016, 0.21, 2, 0.004), [nbMat, nbMat, new THREE.MeshStandardMaterial({ map: nbTex.tex, roughness: 0.7 }), nbMat, nbMat, nbMat]);
  nb.position.y = 0.008;
  nb.castShadow = true;
  notebook.add(nb);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.018, 0.212), new THREE.MeshStandardMaterial({ color: '#9a3a20', roughness: 0.6 }));
  band.position.set(0.05, 0.009, 0);
  notebook.add(band);
  const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 8), new THREE.MeshStandardMaterial({ color: '#c9a25b', roughness: 0.5 }));
  pencil.rotation.set(Math.PI / 2, 0, 0.1);
  pencil.position.set(0.1, 0.004, 0);
  pencil.castShadow = true;
  notebook.add(pencil);
  notebook.position.set(-0.68, TOP, -0.6);
  notebook.rotation.y = 0.22;
  scene.add(notebook);

  // Desk lamp: a steel arm with a shade; its warm spot falls on the desk when switched on.
  const deskLamp = new THREE.Group();
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.016, 32), steel);
  lampBase.position.y = 0.008;
  lampBase.castShadow = true;
  deskLamp.add(lampBase);
  const armPts = [new THREE.Vector3(0, 0.015, 0), new THREE.Vector3(0.01, 0.2, 0), new THREE.Vector3(-0.04, 0.38, 0), new THREE.Vector3(-0.2, 0.44, 0)];
  const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 32, 0.006, 8), steel);
  arm.castShadow = true;
  deskLamp.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#1d1f22', metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }));
  shade.position.set(-0.23, 0.41, 0);
  shade.rotation.z = 0.5;
  shade.castShadow = true;
  deskLamp.add(shade);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#5a554d', toneMapped: false });
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.046, 24), bulbMat);
  bulb.position.set(-0.252, 0.368, 0);
  bulb.rotation.set(Math.PI / 2, 0, -0.5);
  deskLamp.add(bulb);
  deskLamp.position.set(0.72, TOP, -1.04);
  deskLamp.rotation.y = 0.4;
  scene.add(deskLamp);
  const deskSpot = new THREE.SpotLight('#ffd3a0', 0, 2.4, 0.8, 0.65, 1.3);
  deskLamp.updateMatrixWorld();
  bulb.getWorldPosition(deskSpot.position);
  deskSpot.target.position.set(0.25, TOP, -0.68);
  scene.add(deskSpot, deskSpot.target);
  const bulbOff = new THREE.Color('#5a554d');
  const bulbOn = new THREE.Color('#fff1d6');

  // An olive tree in the sunlit corner: its leaves throw soft shadows on the plaster.
  scene.add(oliveTree(travertine));

  // Linear pendant over the desk.
  const pendant = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.022, 0.045), steel);
  pendant.add(bar);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fff3df', toneMapped: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.03), glowMat);
  glow.rotation.x = Math.PI / 2;
  glow.position.y = -0.012;
  pendant.add(glow);
  [-0.6, 0.6].forEach((x) => {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 1.6, 6), steel);
    wire.position.set(x, 0.8, 0);
    pendant.add(wire);
  });
  pendant.position.set(-0.15, 2.08, -0.8);
  scene.add(pendant);
  // Warm task light from the pendant: off by day, the main light in the evening.
  const lamp = new THREE.PointLight('#ffc98f', 0, 4.5, 1.6);
  lamp.position.set(-0.15, 1.95, -0.75);
  scene.add(lamp);

  /* Lighting moods. Every value is a target the frame loop eases toward (instant with reduced motion). */
  type Mood = { sun: string; sunI: number; sunY: number; hemiSky: string; hemiGround: string; hemiI: number; fillI: number; lampI: number; envI: number; exposure: number; glow: string; outside: string; bg: string };
  const MOODS: Record<StudioMood, Mood> = {
    day: { sun: '#ffe9cc', sunI: 4.6, sunY: 4.4, hemiSky: '#eef0f0', hemiGround: '#9d958a', hemiI: 0.75, fillI: 0.35, lampI: 0, envI: 0.5, exposure: 1, glow: '#fff3df', outside: '#e9e6df', bg: '#e9e4dc' },
    evening: { sun: '#ff9a5c', sunI: 2.2, sunY: 1.7, hemiSky: '#6f7590', hemiGround: '#4a3f36', hemiI: 0.32, fillI: 0.06, lampI: 3.2, envI: 0.1, exposure: 0.92, glow: '#ffe0b0', outside: '#b9745a', bg: '#3b3631' },
  };
  const col = { sun: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), glow: new THREE.Color(), outside: new THREE.Color(), bg: new THREE.Color() };
  let moodFrom: Mood = MOODS.day;
  let moodTo: Mood = MOODS[opts.mood ?? 'day'];
  let moodT = 0; // 0 → 1 progress of the current change
  function applyMood(t: number) {
    const e = t * t * (3 - 2 * t); // smoothstep
    const num = (a: number, b: number) => a + (b - a) * e;
    const c = (k: keyof typeof col, a: string, b: string) => col[k].set(a).lerp(new THREE.Color(b), e);
    sun.color.copy(c('sun', moodFrom.sun, moodTo.sun));
    sun.intensity = num(moodFrom.sunI, moodTo.sunI);
    sun.position.y = num(moodFrom.sunY, moodTo.sunY);
    hemi.color.copy(c('hemiSky', moodFrom.hemiSky, moodTo.hemiSky));
    hemi.groundColor.copy(c('hemiGround', moodFrom.hemiGround, moodTo.hemiGround));
    hemi.intensity = num(moodFrom.hemiI, moodTo.hemiI);
    fill.intensity = num(moodFrom.fillI, moodTo.fillI);
    lamp.intensity = num(moodFrom.lampI, moodTo.lampI);
    scene.environmentIntensity = num(moodFrom.envI, moodTo.envI);
    stage.renderer.toneMappingExposure = num(moodFrom.exposure, moodTo.exposure);
    glowMat.color.copy(c('glow', moodFrom.glow, moodTo.glow));
    outsideMat.color.copy(c('outside', moodFrom.outside, moodTo.outside));
    if (scene.background instanceof THREE.Color) scene.background.copy(c('bg', moodFrom.bg, moodTo.bg));
  }
  moodFrom = moodTo;
  applyMood(1);
  moodT = 1;


  // Hotspots.
  type Hot = { root: THREE.Object3D; anchor: THREE.Object3D; baseY: number; baseScale: number; lift: number; mode: 'lift' | 'scale' | 'drawer'; inside?: DrawerId };
  const hot = new Map<string, Hot>();
  const register = (id: string, root: THREE.Object3D, anchor: [number, number, number], mode: Hot['mode'], inside?: DrawerId) => {
    root.userData.hotspot = id;
    const a = new THREE.Object3D();
    a.position.set(...anchor);
    root.add(a);
    hot.set(id, { root, anchor: a, baseY: root.position.y, baseScale: root.scale.x, lift: 0, mode, inside });
  };
  register('monitor', monitor, [0, 0.3, 0], 'scale');
  register('map', map, [-0.56, 0.5, 0.02], 'scale');
  register('folio', folio, [0, 0.03, 0], 'lift');
  register('calendar', calendar, [0, 0.25, 0], 'lift');
  register('card', card, [0, 0.11, 0], 'lift');
  register('keyboard', kb, [0.12, 0.02, 0], 'lift');
  register('notebook', notebook, [0, 0.03, 0], 'lift');
  register('lamp', deskLamp, [-0.1, 0.48, 0], 'scale');
  register('drawer-top', dTop.g, [0.19, -0.02, 0.03], 'drawer');
  register('drawer-bottom', dBottom.g, [0.19, -0.02, 0.03], 'drawer');
  register('cv', cvFolder, [-0.08, 0.1, -0.1], 'lift', 'drawer-top');
  register('casefiles', caseFiles, [-0.08, 0.12, -0.1], 'lift', 'drawer-bottom');
  const drawers: Record<DrawerId, { g: THREE.Group; contents: THREE.Group; baseY: number; rise: number; open: number; want: number }> = {
    'drawer-top': { ...dTop, open: 0, want: 0 },
    'drawer-bottom': { ...dBottom, open: 0, want: 0 },
  };
  dTop.contents.visible = dBottom.contents.visible = false;
  let lampOn = !!opts.lamp;
  let lampT = lampOn ? 1 : 0;
  const applyLamp = () => {
    deskSpot.intensity = lampT * 7;
    bulbMat.color.copy(bulbOff).lerp(bulbOn, lampT);
  };
  applyLamp();

  // Camera: three scroll stages (room → desk → screen); pulls back on narrow frames; faint parallax.
  const KEYS = [
    { cam: new THREE.Vector3(0.25, 1.5, 2.75), look: new THREE.Vector3(-0.35, 1.2, -0.95) },
    { cam: new THREE.Vector3(0.45, 1.6, 1.7), look: new THREE.Vector3(-0.32, 0.74, -0.72) },
    { cam: new THREE.Vector3(-0.25, 1.32, 0.16), look: new THREE.Vector3(-0.25, 1.27, -0.98) },
  ];
  let progress = Math.min(1, Math.max(0, opts.progress ?? 0));
  const look = new THREE.Vector3();
  const camBase = new THREE.Vector3();
  const keyAt = (pr: number) => {
    const seg = pr < 0.5 ? 0 : 1;
    const t0 = Math.min(1, Math.max(0, (pr - seg * 0.5) * 2));
    const e = t0 * t0 * (3 - 2 * t0);
    camBase.lerpVectors(KEYS[seg].cam, KEYS[seg + 1].cam, e);
    look.lerpVectors(KEYS[seg].look, KEYS[seg + 1].look, e);
  };
  const target = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const p = new THREE.Vector2();
  const lookNow = new THREE.Vector3();
  let first = true;

  const canvas = stage.renderer.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const v3 = new THREE.Vector3();
  const anchors: StudioAnchor[] = [...hot.keys()].map((id) => ({ id, x: 0, y: 0, on: false }));
  let hovered: string | null = null;
  let highlighted: string | null = null;
  let pendingPointer: { x: number; y: number } | null = null;

  stage.onFrame((_t, dt) => {
    let busy = false;
    const a = camera.aspect;
    keyAt(progress);
    const zoom = a < 1 ? 1.6 : a < 1.5 ? 1.36 : a < 1.95 ? 1.1 : 1;
    const wide = Math.max(0, 1 - progress * 2); // the lead-map shift only matters in the room view
    aim.copy(look).setX(look.x + (a < 1.5 ? 0.3 : a < 1.95 ? 0.12 : 0) * wide); // keep the lead map in narrow frames
    target.copy(camBase).sub(look).multiplyScalar(zoom).add(aim);
    if (!reducedMotion) {
      p.lerp(stage.pointer, first ? 1 : Math.min(1, dt * 4));
      target.x += p.x * 0.08;
      target.y += p.y * 0.03;
      busy ||= p.distanceTo(stage.pointer) > 0.002;
    }
    if (first || reducedMotion) camera.position.copy(target);
    else camera.position.lerp(target, Math.min(1, dt * 4));
    busy ||= camera.position.distanceTo(target) > 0.0005;
    lookNow.lerp(aim, first || reducedMotion ? 1 : Math.min(1, dt * 4));
    busy ||= lookNow.distanceTo(aim) > 0.0005;
    camera.lookAt(lookNow);
    first = false;

    if (pendingPointer) {
      const id = pickAt(pendingPointer.x, pendingPointer.y);
      pendingPointer = null;
      if (id !== hovered) {
        hovered = id;
        canvas.style.cursor = id ? 'pointer' : '';
        opts.onHover(id);
      }
    }
    if (moodT < 1) {
      moodT = reducedMotion ? 1 : Math.min(1, moodT + dt / 0.9);
      applyMood(moodT);
      busy ||= moodT < 1;
    }
    const k = reducedMotion ? 1 : Math.min(1, dt * 12);
    const kd = reducedMotion ? 1 : Math.min(1, dt * 7);
    (Object.values(drawers)).forEach((d) => {
      d.open += (d.want - d.open) * kd;
      if (Math.abs(d.want - d.open) < 0.001) d.open = d.want;
      else busy = true;
      d.contents.visible = d.open > 0.02;
      const lift = Math.max(0, (d.open - 0.5) * 2); // rise during the second half of the slide
      d.contents.position.y = d.baseY + lift * lift * (3 - 2 * lift) * d.rise;
    });
    if (lampT !== (lampOn ? 1 : 0)) {
      lampT += ((lampOn ? 1 : 0) - lampT) * kd;
      if (Math.abs((lampOn ? 1 : 0) - lampT) < 0.002) lampT = lampOn ? 1 : 0;
      else busy = true;
      applyLamp();
    }
    hot.forEach((h, id) => {
      const want = id === hovered || id === highlighted ? 1 : 0;
      h.lift += (want - h.lift) * k;
      if (Math.abs(want - h.lift) < 0.001) h.lift = want;
      else busy = true;
      if (h.mode === 'lift') h.root.position.y = h.baseY + h.lift * 0.022;
      else if (h.mode === 'drawer') h.root.position.z = PED_FRONT + drawers[id as DrawerId].open * 0.44 + h.lift * 0.012;
      else h.root.scale.setScalar(h.baseScale * (1 + h.lift * 0.015));
    });

    camera.updateMatrixWorld();
    anchors.forEach((an) => {
      hot.get(an.id)!.anchor.getWorldPosition(v3);
      v3.project(camera);
      an.x = (v3.x + 1) / 2;
      an.y = (1 - v3.y) / 2;
      const inside = hot.get(an.id)!.inside;
      an.on = v3.z < 1 && an.x > 0.03 && an.x < 0.97 && an.y > 0.06 && an.y < 0.97 && (!inside || drawers[inside].open > 0.9);
    });
    opts.onAnchors(anchors);
    return busy;
  });

  function pickAt(clientX: number, clientY: number): string | null {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    for (let o: THREE.Object3D | null = ray.intersectObjects(scene.children, true)[0]?.object ?? null; o; o = o.parent) {
      if (o.userData.hotspot) return o.userData.hotspot as string;
    }
    return null;
  }
  const onMove = (e: PointerEvent) => {
    pendingPointer = { x: e.clientX, y: e.clientY };
    stage.invalidate();
  };
  const onLeave = () => {
    pendingPointer = null;
    if (hovered) {
      hovered = null;
      canvas.style.cursor = '';
      opts.onHover(null);
      stage.invalidate();
    }
  };
  const onClick = (e: MouseEvent) => {
    const id = pickAt(e.clientX, e.clientY);
    if (id) opts.onPick(id);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onClick);

  document.fonts?.ready.then(() => {
    [screenTex, mapTex, folioTex, calTex, cardTex, cvTex, caseTex, nbTex].forEach((t) => t.paint());
    stage.invalidate();
  });

  return {
    setMood: (m: StudioMood) => {
      // Start from wherever the light is now, so a quick double toggle reverses smoothly.
      const now: Mood = { ...moodTo };
      if (moodT < 1) {
        const e = moodT * moodT * (3 - 2 * moodT);
        (Object.keys(now) as (keyof Mood)[]).forEach((k) => {
          const a = moodFrom[k], b = moodTo[k];
          (now as Record<string, string | number>)[k] = typeof a === 'number' ? a + ((b as number) - a) * e : '#' + new THREE.Color(a).lerp(new THREE.Color(b as string), e).getHexString();
        });
      }
      moodFrom = now;
      moodTo = MOODS[m];
      moodT = 0;
      stage.invalidate();
    },
    setProgress: (v: number) => {
      progress = Math.min(1, Math.max(0, v));
      stage.invalidate();
    },
    /** Open one drawer (closing the other), or close both with null. */
    setDrawer: (id: DrawerId | null) => {
      (Object.keys(drawers) as DrawerId[]).forEach((k) => (drawers[k].want = k === id ? 1 : 0));
      stage.invalidate();
    },
    setLamp: (on: boolean) => {
      lampOn = on;
      stage.invalidate();
    },
    setHighlight: (id: string | null) => {
      highlighted = id;
      stage.invalidate();
    },
    dispose: () => {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
    },
  };
}

/* ---------- procedural pieces ---------- */

function oliveTree(potMat: THREE.Material) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.48, 40), potMat);
  pot.position.y = 0.24;
  pot.castShadow = pot.receiveShadow = true;
  g.add(pot);
  const bark = new THREE.MeshStandardMaterial({ color: '#6d6252', roughness: 0.9 });
  const limb = (pts: [number, number, number][], r: number) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 24, r, 8), bark);
    m.castShadow = true;
    g.add(m);
  };
  limb([[0, 0.44, 0], [0.04, 0.9, 0.02], [-0.03, 1.3, 0], [0.02, 1.6, -0.02]], 0.03);
  limb([[0.0, 1.15, 0], [0.22, 1.45, 0.05], [0.38, 1.7, 0.02]], 0.014);
  limb([[0.0, 1.3, 0], [-0.25, 1.55, -0.04], [-0.4, 1.8, 0.0]], 0.013);
  limb([[0.02, 1.55, 0], [0.08, 1.85, 0.1], [0.1, 2.05, 0.06]], 0.011);
  const leafGeo = new THREE.SphereGeometry(1, 8, 6);
  leafGeo.scale(0.011, 0.055, 0.003);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: '#7e8966', roughness: 0.7, side: THREE.DoubleSide }), 420);
  const r = rand(21);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const centres: [number, number, number, number][] = [
    [0.36, 1.72, 0.02, 0.26],
    [-0.36, 1.78, 0, 0.27],
    [0.06, 1.98, 0.05, 0.28],
    [0, 1.5, 0, 0.2],
  ];
  for (let i = 0; i < 420; i++) {
    const [cx, cy, cz, rad] = centres[i % centres.length];
    const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), d = rad * Math.cbrt(r());
    q.setFromEuler(e.set(r() * Math.PI, r() * Math.PI, r() * Math.PI));
    m4.compose(new THREE.Vector3(cx + d * Math.sin(b) * Math.cos(a), cy + d * Math.cos(b) * 0.8, cz + d * Math.sin(b) * Math.sin(a)), q, new THREE.Vector3(1, 1, 1));
    leaves.setMatrixAt(i, m4);
  }
  leaves.castShadow = true;
  g.add(leaves);
  g.position.set(-2.05, 0, -1.05);
  return g;
}

/* ---------- canvas textures ---------- */

function paintable(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const paint = () => {
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
    tex.needsUpdate = true;
  };
  paint();
  return { tex, paint };
}

const font = (weight: number, px: number, kind: 'sans' | 'mono' | 'name' | 'display' = 'sans', italic = false) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--font-${kind}`).trim();
  const fb = kind === 'mono' ? 'ui-monospace, monospace' : kind === 'display' ? 'Georgia, serif' : 'system-ui, sans-serif';
  return `${italic ? 'italic ' : ''}${weight} ${px}px ${v || fb}`;
};

const rand = (seed: number) => () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

/** Corner tick marks: the one "interface" flourish used across the studio's screens. */
function ticks(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s = 12) {
  ctx.beginPath();
  [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ].forEach(([px, py, dx, dy]) => {
    ctx.moveTo(px + dx * s, py);
    ctx.lineTo(px, py);
    ctx.lineTo(px, py + dy * s);
  });
  ctx.stroke();
}

function monitorTexture() {
  return paintable(1024, 584, (ctx, w, h) => {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.ink;
    ctx.font = font(400, 34, 'display');
    ctx.fillText('Overview', 44, 66);
    ctx.fillStyle = C.mute;
    ctx.font = font(400, 15, 'mono');
    ctx.textAlign = 'right';
    ctx.fillText(`VERIFIED · ${REPORT_PERIOD.toUpperCase()}`, w - 44, 62);
    ctx.textAlign = 'left';
    ctx.fillStyle = C.oxide;
    ctx.font = font(500, 15, 'mono');
    ctx.fillText('▸ SELECT TO OPEN DEALFLOW OS', 232, 62);
    ctx.fillStyle = C.line;
    ctx.fillRect(44, 88, w - 88, 1);
    const tiles: [string, string][] = [
      ['BIDS', '59'],
      ['FOLLOW-UPS', '160+'],
      ['IN DISCUSSION', '7+'],
      ['PROFILES', '9'],
    ];
    const tw = (w - 88) / 4;
    tiles.forEach(([k, v], i) => {
      const x = 44 + i * tw;
      if (i) {
        ctx.fillStyle = C.line;
        ctx.fillRect(x, 108, 1, 104);
      }
      ctx.fillStyle = C.mute;
      ctx.font = font(500, 14, 'mono');
      ctx.fillText(k, x + (i ? 22 : 0), 132);
      ctx.fillStyle = C.ink;
      ctx.font = font(300, 64, 'display');
      ctx.fillText(v, x + (i ? 20 : -2), 200);
    });
    ctx.fillStyle = C.line;
    ctx.fillRect(44, 232, w - 88, 1);
    ctx.fillStyle = C.mute;
    ctx.font = font(500, 14, 'mono');
    ctx.fillText('BIDS PER WORKING DAY', 44, 266);
    ctx.fillStyle = C.oxide;
    ctx.fillText('— FOLLOW-UPS', 260, 266);
    const max = Math.max(...dailyLog.map((d) => Math.max(d.bids, d.followUps)));
    const cw = (w - 88) / dailyLog.length;
    const base = 520;
    const sy = (v: number) => base - (v / max) * 210;
    ctx.strokeStyle = 'rgba(22,24,27,0.07)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      ctx.beginPath();
      ctx.moveTo(44, base - g * 52.5);
      ctx.lineTo(w - 44, base - g * 52.5);
      ctx.stroke();
    }
    dailyLog.forEach((d, i) => {
      ctx.fillStyle = C.ink2;
      ctx.fillRect(44 + i * cw + cw * 0.34, sy(d.bids), cw * 0.32, base - sy(d.bids));
      ctx.fillStyle = C.mute;
      ctx.font = font(400, 13, 'mono');
      ctx.textAlign = 'center';
      ctx.fillText(d.date, 44 + i * cw + cw / 2, 548);
      ctx.textAlign = 'left';
    });
    ctx.strokeStyle = C.oxide;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    dailyLog.forEach((d, i) => ctx[i ? 'lineTo' : 'moveTo'](44 + i * cw + cw / 2, sy(d.followUps)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(22,24,27,0.35)';
    ctx.lineWidth = 1.5;
    ticks(ctx, 16, 16, w - 32, h - 32);
  });
}

function mapTexture() {
  return paintable(1104, 704, (ctx, w, h) => {
    ctx.fillStyle = '#f3f0ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.ink;
    ctx.font = font(400, 40, 'display');
    ctx.fillText('Lead map', 48, 72);
    ctx.fillStyle = C.mute;
    ctx.font = font(500, 15, 'mono');
    ctx.textAlign = 'right';
    ctx.fillText('ILLUSTRATIVE · NO CLIENT DATA', w - 48, 70);
    ctx.textAlign = 'left';
    // Qualification matrix: fit (x) against budget and scope clarity (y).
    const x0 = 96, y0 = 112, mw = 640, mh = 500;
    ctx.strokeStyle = 'rgba(22,24,27,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, y0 + mh);
    ctx.lineTo(x0 + mw, y0 + mh);
    ctx.stroke();
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = 'rgba(22,24,27,0.25)';
    ctx.beginPath();
    ctx.moveTo(x0 + mw / 2, y0);
    ctx.lineTo(x0 + mw / 2, y0 + mh);
    ctx.moveTo(x0, y0 + mh / 2);
    ctx.lineTo(x0 + mw, y0 + mh / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.mute;
    ctx.font = font(500, 15, 'mono');
    [
      ['QUALIFY', x0 + 16, y0 + 28],
      ['PROPOSE', x0 + mw / 2 + 16, y0 + 28],
      ['PASS', x0 + 16, y0 + mh / 2 + 28],
      ['RESEARCH', x0 + mw / 2 + 16, y0 + mh / 2 + 28],
    ].forEach(([t, x, y]) => ctx.fillText(t as string, x as number, y as number));
    ctx.fillText('FIT WITH PROFILE →', x0 + mw - 190, y0 + mh + 34);
    ctx.save();
    ctx.translate(x0 - 26, y0 + mh);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('BUDGET & SCOPE CLARITY →', 0, 0);
    ctx.restore();
    const r = rand(11);
    for (let i = 0; i < 34; i++) {
      const fx = r(), fy = r();
      const x = x0 + 14 + fx * (mw - 28), y = y0 + 40 + fy * (mh - 54);
      const hot = fx > 0.5 && fy < 0.5;
      ctx.fillStyle = hot ? C.oxide : 'rgba(22,24,27,0.55)';
      ctx.beginPath();
      ctx.arc(x, y, hot ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (hot && r() > 0.5) {
        ctx.strokeStyle = C.oxide;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 13, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Pipeline stages, in order.
    const sx = 800;
    ctx.fillStyle = C.mute;
    ctx.font = font(500, 15, 'mono');
    ctx.fillText('PIPELINE', sx, y0 + 10);
    ['Research', 'Qualify', 'Propose', 'Follow up', 'Discussion'].forEach((s, i) => {
      const y = y0 + 60 + i * 92;
      ctx.fillStyle = 'rgba(22,24,27,0.15)';
      ctx.fillRect(sx, y + 24, w - sx - 48, 1);
      ctx.fillStyle = C.mute;
      ctx.font = font(400, 15, 'mono');
      ctx.fillText(`0${i + 1}`, sx, y);
      ctx.fillStyle = C.ink;
      ctx.font = font(400, 30, 'display');
      ctx.fillText(s, sx + 44, y + 4);
    });
    ctx.strokeStyle = 'rgba(22,24,27,0.35)';
    ctx.lineWidth = 1.5;
    ticks(ctx, 18, 18, w - 36, h - 36);
  });
}

function folioTexture() {
  return paintable(480, 640, (ctx, w, h) => {
    ctx.fillStyle = '#4e2419';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,225,200,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, w - 60, h - 60);
    ctx.fillStyle = 'rgba(255,228,205,0.55)';
    ctx.font = font(500, 26, 'mono');
    ctx.textAlign = 'center';
    ctx.fillText('PROPOSALS', w / 2, h / 2);
    ctx.font = font(400, 34, 'display', true);
    ctx.fillText('Dealflow', w / 2, h / 2 + 56);
  });
}

function calendarTexture() {
  return paintable(408, 504, (ctx, w) => {
    const now = new Date();
    ctx.fillStyle = '#f6f3ed';
    ctx.fillRect(0, 0, w, 504);
    ctx.fillStyle = C.ink;
    ctx.font = font(400, 46, 'display');
    ctx.fillText(now.toLocaleString('en-GB', { month: 'long' }), 32, 76);
    ctx.fillStyle = C.mute;
    ctx.font = font(500, 18, 'mono');
    ctx.fillText(String(now.getFullYear()), 32, 108);
    ctx.fillStyle = C.line;
    ctx.fillRect(32, 128, w - 64, 1.5);
    const first = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7; // Monday first
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const cw = (w - 64) / 7;
    ctx.textAlign = 'center';
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => ctx.fillText(d, 32 + cw * i + cw / 2, 162));
    ctx.font = font(400, 22, 'mono');
    for (let d = 1; d <= days; d++) {
      const i = d - 1 + first;
      const x = 32 + (i % 7) * cw + cw / 2;
      const y = 210 + Math.floor(i / 7) * 52;
      if (d === now.getDate()) {
        ctx.strokeStyle = C.oxide;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y - 8, 21, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = i % 7 > 4 ? C.mute : C.ink;
      ctx.fillText(String(d), x, y);
    }
  });
}

/** A plain printed label for folders and the notebook cover. */
function labelTexture(title: string, sub: string, bg = '#ece3d3', ink: string = C.ink) {
  return paintable(480, 600, (ctx, w) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, 600);
    ctx.fillStyle = ink;
    ctx.font = font(400, 64, 'display');
    ctx.fillText(title, 44, 140);
    if (sub) {
      ctx.globalAlpha = 0.65;
      ctx.font = font(500, 22, 'mono');
      ctx.fillText(sub.toUpperCase(), 46, 190);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = C.oxide;
    ctx.fillRect(44, 230, 60, 4);
  });
}

function cardTexture() {
  return paintable(660, 390, (ctx, w) => {
    ctx.fillStyle = '#f6f3ed';
    ctx.fillRect(0, 0, w, 390);
    ctx.fillStyle = C.ink;
    ctx.font = font(800, 46, 'name');
    ctx.fillText(profile.name, 44, 120);
    ctx.fillStyle = C.mute;
    ctx.font = font(400, 26, 'display', true);
    ctx.fillText('Business Development, Upwork', 44, 170);
    ctx.fillStyle = C.oxide;
    ctx.fillRect(44, 210, 56, 3);
    ctx.fillStyle = C.ink;
    ctx.font = font(400, 22, 'mono');
    ctx.fillText(profile.email, 44, 300);
  });
}

function stoneTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efe8dc';
  ctx.fillRect(0, 0, 512, 512);
  const r = rand(5);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(${150 + r() * 40},${130 + r() * 30},${100 + r() * 30},${0.05 + r() * 0.08})`;
    ctx.fillRect(0, r() * 512, 512, 1 + r() * 6);
  }
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(120,100,75,${0.1 + r() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(r() * 512, r() * 512, 1 + r() * 4, 0.6 + r() * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function concreteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d8d2c7';
  ctx.fillRect(0, 0, 512, 512);
  const r = rand(9);
  for (let i = 0; i < 2200; i++) {
    const v = 150 + r() * 80;
    ctx.fillStyle = `rgba(${v},${v - 6},${v - 14},${0.08 + r() * 0.12})`;
    ctx.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  return tex;
}

/** Soft, bright exterior: pale sky over a hazy line of trees. */
function outsideTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 288);
  g.addColorStop(0, '#f4f1ea');
  g.addColorStop(0.6, '#e6e8e3');
  g.addColorStop(1, '#cfd2c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 288);
  ctx.filter = 'blur(6px)';
  const r = rand(3);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(${120 + r() * 30},${135 + r() * 25},${115 + r() * 20},0.55)`;
    ctx.beginPath();
    ctx.ellipse(r() * 512, 200 + r() * 40, 20 + r() * 40, 30 + r() * 50, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
