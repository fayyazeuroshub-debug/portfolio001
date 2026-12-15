import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glassMaterial, MAT, type Stage } from './engine';
import { gardenTexture, panelTexture, woodTexture } from './textures';

/** Stage 01 → 03 hero: a cinematic architectural workspace. Walnut desk, glass walls
 *  onto a garden, warm late-afternoon light, a monitor and floating glass dashboards
 *  that drift forward as the visitor scrolls. */
export type HeroSceneOptions = {
  lampOn: boolean;
  /** A desk object was clicked or tapped. */
  onPick: (id: string) => void;
  /** The pointer moved onto (id) or off (null) a desk object. */
  onHover: (id: string | null) => void;
  /** Screen position of every desk object (0..1 of the canvas), once per frame. */
  onAnchors: (anchors: readonly DeskAnchor[]) => void;
};
export type DeskAnchor = { id: string; x: number; y: number; on: boolean };

type Hotspot = { root: THREE.Object3D; anchor: THREE.Object3D; lift: number; baseY: number; mode: 'lift' | 'scale' };

export function buildHeroScene(stage: Stage, opts: HeroSceneOptions) {
  const { scene, camera, quality, reducedMotion } = stage;

  // Desk objects are hotspots: tagged roots that the raycaster maps back to an id.
  const hotspots = new Map<string, Hotspot>();
  const tag = (o: THREE.Object3D, id: string) => {
    o.userData.hotspot = id;
    return o;
  };
  const register = (id: string, root: THREE.Object3D, anchor: [number, number, number], mode: Hotspot['mode'] = 'lift') => {
    tag(root, id);
    const a = new THREE.Object3D();
    a.position.set(...anchor);
    root.add(a);
    hotspots.set(id, { root, anchor: a, lift: 0, baseY: root.position.y, mode });
  };
  scene.fog = new THREE.Fog('#e8dfcc', 7, 16);

  // Lights: warm key from the window, soft sky fill, lamp practical.
  const hemi = new THREE.HemisphereLight('#fff4de', '#5b4a36', 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffd9a0', 2.6);
  sun.position.set(3.5, 5, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  sun.shadow.camera.left = -4;
  sun.shadow.camera.right = 4;
  sun.shadow.camera.top = 4;
  sun.shadow.camera.bottom = -4;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 4;
  scene.add(sun);

  // Floor: warm polished stone.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#d8ccb6', roughness: 0.55, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Architecture: back wall of glass with walnut mullions, garden beyond.
  const garden = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: gardenTexture(), fog: false }));
  garden.position.set(0, 2.6, -5);
  scene.add(garden);
  const wallGlass = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.2), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, roughness: 0.02, metalness: 0, envMapIntensity: 2 }));
  wallGlass.position.set(0, 2.1, -2.6);
  scene.add(wallGlass);
  const wood = woodTexture();
  const mullionMat = new THREE.MeshStandardMaterial({ color: '#4b3322', roughness: 0.5, map: wood });
  for (let i = -3; i <= 3; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.2, 0.12), mullionMat);
    m.position.set(i * 1.9, 2.1, -2.6);
    m.castShadow = true;
    scene.add(m);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(12, 0.16, 0.5), mullionMat);
  beam.position.set(0, 4.2, -2.4);
  scene.add(beam);
  // Side wall: warm plaster with a walnut slatted panel.
  const side = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.4), new THREE.MeshStandardMaterial({ color: '#e7dcc8', roughness: 0.9 }));
  side.position.set(-3.6, 2.2, 0.2);
  side.rotation.y = Math.PI / 2;
  side.receiveShadow = true;
  scene.add(side);
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.2, 0.06), mullionMat);
    s.position.set(-3.55, 1.8, -1.6 + i * 0.13);
    scene.add(s);
  }

  // Desk: walnut top, brushed brass frame.
  const deskMat = new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  wood.repeat.set(1, 1);
  const desk = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.07, 1.15, 4, 0.03), deskMat);
  desk.position.set(0, 0.76, 0);
  desk.castShadow = desk.receiveShadow = true;
  scene.add(desk);
  const brass = MAT.brass();
  [[-1.2, -0.48], [1.2, -0.48], [-1.2, 0.48], [1.2, 0.48]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.74, 16), brass);
    leg.position.set(x, 0.37, z);
    leg.castShadow = true;
    scene.add(leg);
  });

  // Monitor with live-looking dashboard (verified figures only).
  const graphite = MAT.graphite();
  const mon = new THREE.Group();
  const frame = new THREE.Mesh(new RoundedBoxGeometry(1.12, 0.66, 0.035, 3, 0.015), graphite);
  frame.castShadow = true;
  mon.add(frame);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.07, 0.61), new THREE.MeshBasicMaterial({ map: panelTexture('overview', { opaque: true }), toneMapped: false }));
  screen.position.z = 0.019;
  mon.add(screen);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 12), brass);
  neck.position.set(0, -0.42, -0.04);
  mon.add(neck);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.015, 32), brass);
  foot.position.set(0, -0.57, -0.04);
  mon.add(foot);
  mon.position.set(0, 1.37, -0.28);
  scene.add(mon);
  register('monitor', mon, [0, 0.36, 0], 'scale');

  // Keyboard, notebook, pen, coffee cup.
  const kb = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.016, 0.15, 2, 0.006), new THREE.MeshStandardMaterial({ color: '#d9d2c4', roughness: 0.5 }));
  kb.position.set(-0.05, 0.805, 0.2);
  kb.castShadow = true;
  scene.add(kb);
  const book = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.025, 0.34, 2, 0.006), new THREE.MeshStandardMaterial({ color: '#5e6a37', roughness: 0.7 }));
  book.position.set(0.62, 0.81, 0.15);
  book.rotation.y = -0.25;
  book.castShadow = true;
  scene.add(book);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 8), brass);
  pen.rotation.set(Math.PI / 2, 0, 0.6);
  pen.position.set(0.66, 0.83, 0.15);
  scene.add(pen);
  register('keyboard', kb, [0, 0.03, 0]);
  register('notebook', book, [0, 0.04, 0]);
  tag(pen, 'notebook');
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.1, 32), MAT.ceramic());
  cup.position.set(0.92, 0.845, -0.15);
  cup.castShadow = true;
  scene.add(cup);

  const walnutMat = new THREE.MeshStandardMaterial({ color: '#5b3f2a', roughness: 0.45, map: wood });
  const paperMat = new THREE.MeshStandardMaterial({ color: '#f6f1e7', roughness: 0.8 });

  // Phone lying on the desk (follow-ups).
  const phone = new THREE.Group();
  const phoneBody = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.009, 0.15, 2, 0.004), graphite);
  phoneBody.castShadow = true;
  phone.add(phoneBody);
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.138), new THREE.MeshStandardMaterial({ color: '#2b3a31', roughness: 0.08, metalness: 0.3, emissive: '#3e4724', emissiveIntensity: 0.6 }));
  phoneScreen.rotation.x = -Math.PI / 2;
  phoneScreen.position.y = 0.0051;
  phone.add(phoneScreen);
  phone.position.set(0.32, 0.8, 0.26);
  phone.rotation.y = -0.35;
  scene.add(phone);
  register('phone', phone, [0, 0.03, 0]);

  // Framed photo on a small easel (profile ops).
  const frameG = new THREE.Group();
  const frameBox = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.21, 0.014, 2, 0.004), walnutMat);
  frameBox.castShadow = true;
  frameG.add(frameBox);
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.17), new THREE.MeshStandardMaterial({ color: '#8c9660', roughness: 0.6 }));
  photo.position.z = 0.008;
  frameG.add(photo);
  const easel = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.012), walnutMat);
  easel.position.set(0, -0.01, -0.05);
  easel.rotation.x = 0.45;
  frameG.add(easel);
  frameG.position.set(0.78, 0.9, -0.36);
  frameG.rotation.set(-0.18, -0.4, 0);
  scene.add(frameG);
  register('frame', frameG, [0, 0.14, 0]);

  // Tent-style desk calendar (projects & tasks).
  const cal = new THREE.Group();
  [-1, 1].forEach((sgn) => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.004), paperMat);
    leaf.position.set(0, 0.05, sgn * 0.022);
    leaf.rotation.x = sgn * -0.38;
    leaf.castShadow = true;
    cal.add(leaf);
  });
  const calBand = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.022, 0.006), new THREE.MeshStandardMaterial({ color: '#8f7138', roughness: 0.5 }));
  calBand.position.set(0, 0.093, 0.04);
  calBand.rotation.x = 0.38;
  cal.add(calBand);
  cal.position.set(-0.42, 0.795, -0.08);
  cal.rotation.y = 0.35;
  scene.add(cal);
  register('calendar', cal, [0, 0.15, 0]);

  // Stack of case-study folders.
  const folders = new THREE.Group();
  ['#5e6a37', '#c2a165', '#5b3f2a'].forEach((c, i) => {
    const f = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.014, 0.24, 2, 0.004), new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    f.position.y = 0.007 + i * 0.015;
    f.rotation.y = (i - 1) * 0.09;
    f.castShadow = f.receiveShadow = true;
    folders.add(f);
  });
  folders.position.set(-0.98, 0.795, 0.3);
  folders.rotation.y = 0.2;
  scene.add(folders);
  register('folders', folders, [0, 0.06, 0]);

  // Letter tray with envelopes (invitations).
  const tray = new THREE.Group();
  const trayBase = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.012, 0.17, 2, 0.004), walnutMat);
  trayBase.position.y = 0.006;
  trayBase.castShadow = trayBase.receiveShadow = true;
  tray.add(trayBase);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.006), brass);
  rim.position.set(0, 0.02, -0.082);
  tray.add(rim);
  [0, 1, 2].forEach((i) => {
    const env = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.004, 0.13), paperMat);
    env.position.set((i - 1) * 0.006, 0.015 + i * 0.005, (1 - i) * 0.004);
    env.rotation.y = (i - 1) * 0.06;
    env.castShadow = true;
    tray.add(env);
  });
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.003, 20), new THREE.MeshStandardMaterial({ color: '#8f7138', metalness: 0.4, roughness: 0.4 }));
  seal.position.set(0, 0.027, 0);
  tray.add(seal);
  tray.position.set(-0.72, 0.795, -0.33);
  tray.rotation.y = 0.25;
  scene.add(tray);
  register('tray', tray, [0, 0.07, 0]);

  // Brass card holder with business cards (contact).
  const cards = new THREE.Group();
  const holder = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.025, 0.055, 2, 0.006), brass);
  holder.position.y = 0.0125;
  holder.castShadow = true;
  cards.add(holder);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.054, 0.0015), paperMat);
    c.position.set(0, 0.045, -0.008 + i * 0.004);
    c.rotation.x = -0.25;
    cards.add(c);
  }
  cards.position.set(1.02, 0.795, 0.3);
  cards.rotation.y = -0.4;
  scene.add(cards);
  register('cards', cards, [0, 0.1, 0]);

  // Brass desk lamp with warm practical light.
  const lamp = new THREE.Group();
  const lbase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.02, 32), brass);
  lamp.add(lbase);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.55, 12), brass);
  arm.position.set(0.08, 0.27, 0);
  arm.rotation.z = -0.3;
  lamp.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.14, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#c2a165', metalness: 1, roughness: 0.3, side: THREE.DoubleSide }));
  shade.position.set(0.22, 0.54, 0);
  shade.rotation.z = -0.9;
  lamp.add(shade);
  const bulb = new THREE.PointLight('#ffcf8a', 1.4, 2.2, 2);
  bulb.position.set(0.25, 0.48, 0);
  lamp.add(bulb);
  const bulbGlow = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffe2b0', toneMapped: false }));
  bulbGlow.position.set(0.25, 0.49, 0);
  lamp.add(bulbGlow);
  const setLamp = (on: boolean) => {
    bulb.intensity = on ? 1.8 : 0;
    bulbGlow.visible = on;
  };
  setLamp(opts.lampOn);
  lamp.position.set(-1.0, 0.8, -0.25);
  lamp.traverse((o) => (o.castShadow = true));
  bulbGlow.castShadow = false;
  scene.add(lamp);
  register('lamp', lamp, [0.22, 0.7, 0], 'scale');

  // Sculpture: polished gold sphere on a walnut plinth.
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 48, 48), new THREE.MeshStandardMaterial({ color: '#d9bd84', metalness: 1, roughness: 0.12 }));
  orb.position.set(-0.6, 0.9, 0.36);
  orb.castShadow = true;
  scene.add(orb);
  register('orb', orb, [0, 0.13, 0]);

  // Plant: ceramic planter with olive leaves.
  const plant = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.5, 40), MAT.ceramic());
  pot.position.y = 0.25;
  pot.castShadow = true;
  plant.add(pot);
  const leafGeo = new THREE.SphereGeometry(1, 16, 10);
  leafGeo.scale(0.05, 0.22, 0.012);
  const leafMat = MAT.leaf();
  let s = 5;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const a = r() * Math.PI * 2;
    const h = 0.55 + r() * 1.1;
    const rad = 0.05 + r() * 0.35;
    leaf.position.set(Math.cos(a) * rad, h, Math.sin(a) * rad);
    leaf.rotation.set((r() - 0.5) * 1.6, a, (r() - 0.5) * 1.2 + (Math.cos(a) > 0 ? -0.6 : 0.6));
    leaf.castShadow = true;
    plant.add(leaf);
  }
  plant.position.set(1.85, 0, -0.9);
  scene.add(plant);
  register('plant', plant, [-0.45, 1.1, 0.25], 'scale');

  // Floating glass dashboards.
  const panels: { g: THREE.Group; base: THREE.Vector3; phase: number; hudMat: THREE.MeshBasicMaterial; glowMat: THREE.MeshBasicMaterial }[] = [];
  const panelDefs: [Parameters<typeof panelTexture>[0], number, number, number, number][] = [
    ['bids', -1.35, 1.65, -0.35, 0.35],
    ['pipeline', 1.4, 1.75, -0.45, -0.35],
    ['invites', -0.95, 2.25, -0.85, 0.18],
    ['analytics', 1.0, 2.3, -0.9, -0.2],
  ];
  const glass = glassMaterial(quality, '#fff8ea', 0.12);
  panelDefs.forEach(([kind, x, y, z, ry], i) => {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.49, 0.018, 3, 0.008), glass);
    g.add(slab);
    const hudMat = new THREE.MeshBasicMaterial({ map: panelTexture(kind), transparent: true, toneMapped: false, depthWrite: false });
    const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.475), hudMat);
    hud.position.z = 0.011;
    g.add(hud);
    // Stage 03 rim glow behind the glass.
    const glowMat = holoMat(0);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.59), glowMat);
    glow.position.z = -0.014;
    noPick(glow);
    g.add(glow);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    scene.add(g);
    panels.push({ g, base: g.position.clone(), phase: i * 1.3, hudMat, glowMat });
    register(`panel-${kind}`, g, [-0.3, -0.19, 0.02], 'scale');
  });

  // Stage 03 holographic layer: floor grid, orbit rings, a ring behind the monitor, rising gold dust.
  const holo = new THREE.Group();
  holo.visible = false;
  scene.add(holo);
  const grid = new THREE.GridHelper(10, 40, '#8f7138', '#a8823e');
  const gridMat = grid.material as THREE.LineBasicMaterial;
  gridMat.transparent = true;
  gridMat.depthWrite = false;
  gridMat.opacity = 0;
  grid.position.y = 0.004;
  holo.add(noPick(grid));
  const rings = [1.7, 2.3, 2.9].map((rad, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.005 + i * 0.002, 6, 160), holoMat(0));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    holo.add(noPick(ring));
    return ring;
  });
  const halos = [
    [0.5, Math.PI * 1.35, 0.004],
    [0.57, Math.PI * 0.7, 0.0025],
  ].map(([rad, arc, tube]) => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 6, 120, arc), holoMat(0));
    h.position.set(0, 1.37, -0.33);
    holo.add(noPick(h));
    return h;
  });
  const DUST = quality === 'high' ? 280 : 120;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (r() - 0.5) * 5;
    dustPos[i * 3 + 1] = 0.8 + r() * 2.4;
    dustPos[i * 3 + 2] = (r() - 0.5) * 3 - 0.2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: '#b08a45', size: 0.014, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const dust = new THREE.Points(dustGeo, dustMat);
  holo.add(noPick(dust));

  const bg = scene.background as THREE.Color;
  const fog = scene.fog as THREE.Fog;
  const BG_DAY = new THREE.Color('#e8dfcc');
  const BG_DUSK = new THREE.Color('#d6c3a0');
  const SUN_DAY = new THREE.Color('#ffd9a0');
  const SUN_DUSK = new THREE.Color('#ffae5c');

  // Camera choreography: scroll progress dollies in and lifts the dashboards.
  let progress = 0;
  const look = new THREE.Vector3(0, 1.25, -0.3);
  const camFrom = new THREE.Vector3(0.35, 1.7, 4.3);
  const camTo = new THREE.Vector3(-0.15, 1.55, 2.6);
  const p = new THREE.Vector2();
  const lookShifted = new THREE.Vector3();
  camera.position.copy(camFrom);
  camera.lookAt(look);

  stage.onFrame((t, dt) => {
    p.lerp(stage.pointer, reducedMotion ? 1 : Math.min(1, dt * 3));
    // On wide screens, frame the desk to the right of the editorial headline.
    const shift = camera.aspect > 1.25 ? -1.15 * Math.min(1, (camera.aspect - 1.25) / 0.45) : 0;
    const target = camFrom.clone().lerp(camTo, progress);
    target.x += p.x * 0.25 + shift;
    target.y += p.y * 0.12;
    camera.position.lerp(target, reducedMotion ? 1 : Math.min(1, dt * 4));
    lookShifted.set(look.x + shift, look.y, look.z);
    camera.lookAt(lookShifted);
    panels.forEach(({ g, base, phase }) => {
      const bob = reducedMotion ? 0 : Math.sin(t * 0.8 + phase) * 0.03;
      g.position.set(base.x * (1 + progress * 0.15), base.y + bob + progress * 0.15, base.z + progress * 0.35);
    });
    if (!reducedMotion) orb.rotation.y = t * 0.3;

    // Render stages: 01 Editorial (faint dashboards) → 02 Operations (dashboards live) → 03 Futuristic (holo layer, dusk).
    const ops = smooth(0.2, 0.45, progress);
    const fut = smooth(0.6, 0.85, progress);
    panels.forEach(({ hudMat, glowMat }) => {
      hudMat.opacity = 0.22 + 0.78 * ops;
      glowMat.opacity = 0.3 * fut;
    });
    sun.intensity = 2.6 - 0.9 * fut;
    sun.color.copy(SUN_DAY).lerp(SUN_DUSK, fut);
    hemi.intensity = 0.55 - 0.15 * fut;
    bg.copy(BG_DAY).lerp(BG_DUSK, fut);
    fog.color.copy(bg);
    holo.visible = fut > 0.01;
    if (holo.visible) {
      gridMat.opacity = 0.42 * fut;
      rings.forEach((ring, i) => {
        (ring.material as THREE.MeshBasicMaterial).opacity = (0.55 - i * 0.12) * fut;
        if (!reducedMotion) ring.rotation.z = t * (0.05 + i * 0.03) * (i % 2 ? -1 : 1);
      });
      halos.forEach((h, i) => {
        (h.material as THREE.MeshBasicMaterial).opacity = 0.7 * fut;
        if (!reducedMotion) h.rotation.z = t * (i ? -0.35 : 0.22);
      });
      dustMat.opacity = 0.85 * fut;
      if (!reducedMotion) {
        for (let i = 0; i < DUST; i++) {
          const y = dustPos[i * 3 + 1] + dt * (0.04 + (i % 7) * 0.008);
          dustPos[i * 3 + 1] = y > 3.2 ? 0.8 : y;
        }
        dustGeo.attributes.position.needsUpdate = true;
      }
    }

    // Hover: resolve the pointer at most once per frame, then ease each object's lift.
    if (pendingPointer) {
      const id = pickAt(pendingPointer.x, pendingPointer.y);
      pendingPointer = null;
      if (id !== hovered) {
        hovered = id;
        canvas.style.cursor = id ? 'pointer' : '';
        opts.onHover(id);
      }
    }
    const k = reducedMotion ? 1 : Math.min(1, dt * 10);
    hotspots.forEach((h, id) => {
      const want = id === hovered || id === highlighted ? 1 : 0;
      h.lift += (want - h.lift) * k;
      if (h.mode === 'lift') h.root.position.y = h.baseY + h.lift * 0.03;
      else h.root.scale.setScalar(1 + h.lift * 0.05);
    });

    // Screen anchors for the HTML marker buttons.
    camera.updateMatrixWorld();
    anchors.forEach((a) => {
      hotspots.get(a.id)!.anchor.getWorldPosition(v3);
      v3.project(camera);
      a.x = (v3.x + 1) / 2;
      a.y = (1 - v3.y) / 2;
      a.on = v3.z < 1 && a.x > 0.02 && a.x < 0.98 && a.y > 0.12 && a.y < 0.94;
    });
    opts.onAnchors(anchors);
  });

  // Pointer picking on the canvas.
  const canvas = stage.renderer.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const v3 = new THREE.Vector3();
  const anchors: DeskAnchor[] = [...hotspots.keys()].map((id) => ({ id, x: 0, y: 0, on: false }));
  let hovered: string | null = null;
  let highlighted: string | null = null;
  let pendingPointer: { x: number; y: number } | null = null;

  function pickAt(clientX: number, clientY: number): string | null {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    const first = ray.intersectObjects(scene.children, true)[0];
    for (let o: THREE.Object3D | null = first?.object ?? null; o; o = o.parent) {
      if (o.userData.hotspot) return o.userData.hotspot as string;
    }
    return null;
  }
  const onMove = (e: PointerEvent) => {
    pendingPointer = { x: e.clientX, y: e.clientY };
  };
  const onLeave = () => {
    pendingPointer = null;
    if (hovered) {
      hovered = null;
      canvas.style.cursor = '';
      opts.onHover(null);
    }
  };
  const onClick = (e: MouseEvent) => {
    const id = pickAt(e.clientX, e.clientY);
    if (id) opts.onPick(id);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onClick);

  return {
    setProgress: (v: number) => {
      progress = Math.max(0, Math.min(1, v));
    },
    setLamp,
    /** Highlight an object from outside, e.g. when its marker button is hovered or focused. */
    setHighlight: (id: string | null) => {
      highlighted = id;
    },
    dispose: () => {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
    },
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Gold line material for the holographic layer (normal blending stays gold on the light set). */
function holoMat(opacity: number) {
  return new THREE.MeshBasicMaterial({ color: '#a8823e', transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
}

/** Decorative objects never catch the pointer. */
function noPick<T extends THREE.Object3D>(o: T): T {
  o.raycast = () => {};
  return o;
}
