import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glassMaterial, type Stage } from './engine';
import { glowTexture, panelTexture } from './textures';

import { ECO_EDGES, ECO_NODES } from './ecoData';

/** Stage 03: photoreal automation ecosystem — transmissive glass cubes holding
 *  lit cores, connected by glowing conduits with data pulses, over a dark
 *  reflective floor, with holographic analytics panels. */
export function buildEcosystemScene(stage: Stage, onSelect: (id: string | null) => void) {
  const { scene, camera, renderer, quality, reducedMotion } = stage;
  scene.fog = new THREE.FogExp2('#121315', 0.06);

  scene.add(new THREE.AmbientLight('#ffffff', 0.15));
  const key = new THREE.SpotLight('#ffe2b0', 60, 20, 0.6, 0.6, 1.6);
  key.position.set(2, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#9fb27a', 0.8);
  rim.position.set(-5, 3, -6);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: '#141517', metalness: 0.85, roughness: 0.32 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  // Fine inlay rings on the floor.
  for (let i = 1; i <= 4; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(i * 1.6, i * 1.6 + 0.008, 128), new THREE.MeshBasicMaterial({ color: '#c2a165', transparent: true, opacity: 0.22 - i * 0.03 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    scene.add(ring);
  }

  // Central core: brushed gold dodecahedron.
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: '#c2a165', metalness: 1, roughness: 0.22, flatShading: true }));
  core.position.set(0.2, 1.7, 0.2);
  core.castShadow = true;
  scene.add(core);

  const glow = glowTexture();
  const nodeMeshes: THREE.Mesh[] = [];
  const nodeGroups = new Map<string, THREE.Group>();
  const glassMat = glassMaterial(quality, '#ffffff', 0.18);
  const cubeGeo = new RoundedBoxGeometry(0.62, 0.62, 0.62, 4, 0.06);
  ECO_NODES.forEach((n, i) => {
    const g = new THREE.Group();
    g.position.set(...n.pos);
    const cube = new THREE.Mesh(cubeGeo, glassMat);
    cube.castShadow = true;
    cube.userData.id = n.id;
    g.add(cube);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: n.color, emissive: n.color, emissiveIntensity: 1.6, roughness: 0.3 }));
    inner.rotation.set(0.6, 0.6 + i, 0);
    g.add(inner);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: n.color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(1.1);
    g.add(halo);
    g.userData = { inner, halo, base: g.position.clone(), phase: i * 0.9 };
    scene.add(g);
    nodeMeshes.push(cube);
    nodeGroups.set(n.id, g);
  });

  // Conduits + pulses.
  const pulses: { curve: THREE.CatmullRomCurve3; sprite: THREE.Sprite; speed: number; off: number }[] = [];
  const conduitMat = new THREE.MeshStandardMaterial({ color: '#c2a165', emissive: '#c2a165', emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.3, transparent: true, opacity: 0.75 });
  ECO_EDGES.forEach(([a, b], i) => {
    const pa = nodeGroups.get(a)!.position;
    const pb = nodeGroups.get(b)!.position;
    const mid = pa.clone().lerp(pb, 0.5);
    mid.y += 0.6;
    const curve = new THREE.CatmullRomCurve3([pa.clone(), mid, pb.clone()]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.012, 8, false), conduitMat);
    scene.add(tube);
    for (let k = 0; k < 2; k++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffe2b0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sprite.scale.setScalar(0.22);
      scene.add(sprite);
      pulses.push({ curve, sprite, speed: 0.18 + (i % 3) * 0.05, off: k * 0.5 + i * 0.13 });
    }
  });

  // Holographic analytics panels (verified data).
  const holos: THREE.Group[] = [];
  const holoDefs: [Parameters<typeof panelTexture>[0], number, number, number, number][] = [
    ['bids', -2.6, 3.4, -3.2, 0.35],
    ['analytics', 2.9, 3.5, -3.0, -0.4],
    ['ai', 0.0, 4.6, -4.2, 0],
  ];
  holoDefs.forEach(([kind, x, y, z, ry]) => {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(new RoundedBoxGeometry(1.9, 1.19, 0.03, 3, 0.02), glassMaterial(quality, '#fff6e2', 0.1));
    g.add(slab);
    const hud = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.16), new THREE.MeshBasicMaterial({ map: panelTexture(kind, { dark: true }), transparent: true, toneMapped: false, depthWrite: false }));
    hud.position.z = 0.017;
    g.add(hud);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    scene.add(g);
    holos.push(g);
  });

  // Dust motes for depth.
  const dustGeo = new THREE.BufferGeometry();
  const N = quality === 'high' ? 500 : 180;
  const arr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    arr[i * 3] = (Math.random() - 0.5) * 14;
    arr[i * 3 + 1] = Math.random() * 6;
    arr[i * 3 + 2] = (Math.random() - 0.5) * 10;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#e2cc9c', size: 0.02, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(dust);

  // Camera: orbit with drag, auto drift, fly-to on select.
  let yaw = 0.2;
  let pitch = 0.28;
  let dist = 9;
  let dragging = false;
  let moved = 0;
  let lx = 0;
  let ly = 0;
  const target = new THREE.Vector3(0, 1.7, 0);
  const desiredTarget = target.clone();
  let desiredDist = 9;
  let selected: string | null = null;
  let hovered: string | null = null;
  const el = renderer.domElement;
  el.style.touchAction = 'pan-y';
  el.style.cursor = 'grab';

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pick = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(nodeMeshes, false)[0];
    return hit ? (hit.object.userData.id as string) : null;
  };
  const onDown = (e: PointerEvent) => {
    dragging = true;
    moved = 0;
    lx = e.clientX;
    ly = e.clientY;
    if (e.pointerType === 'mouse') el.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (dragging && e.pointerType === 'mouse') {
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      moved += Math.abs(dx) + Math.abs(dy);
      yaw -= dx * 0.005;
      pitch = Math.max(0.05, Math.min(0.9, pitch + dy * 0.003));
      lx = e.clientX;
      ly = e.clientY;
    } else if (dragging) {
      const dx = e.clientX - lx;
      moved += Math.abs(dx);
      yaw -= dx * 0.006;
      lx = e.clientX;
    }
    hovered = pick(e);
    el.style.cursor = hovered ? 'pointer' : dragging ? 'grabbing' : 'grab';
  };
  const onUp = (e: PointerEvent) => {
    dragging = false;
    if (moved < 6) select(pick(e));
  };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);

  function select(id: string | null) {
    selected = id;
    if (id) {
      const g = nodeGroups.get(id)!;
      desiredTarget.copy(g.userData.base as THREE.Vector3);
      desiredDist = 4.2;
    } else {
      desiredTarget.set(0, 1.7, 0);
      desiredDist = 9;
    }
    onSelect(id);
  }

  stage.onFrame((t, dt) => {
    const k = reducedMotion ? 1 : Math.min(1, dt * 2.5);
    if (!dragging && !selected && !reducedMotion) yaw += dt * 0.05;
    target.lerp(desiredTarget, k);
    dist += (desiredDist - dist) * k;
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(target);

    if (!reducedMotion) {
      core.rotation.y = t * 0.25;
      core.rotation.x = t * 0.1;
      dust.rotation.y = t * 0.01;
    }
    nodeGroups.forEach((g, id) => {
      const { inner, halo, base, phase } = g.userData as { inner: THREE.Mesh; halo: THREE.Sprite; base: THREE.Vector3; phase: number };
      g.position.y = base.y + (reducedMotion ? 0 : Math.sin(t * 0.9 + phase) * 0.06);
      if (!reducedMotion) inner.rotation.y += dt * 0.6;
      const on = id === selected || id === hovered;
      const s = on ? 1.12 : 1;
      g.scale.lerp(new THREE.Vector3(s, s, s), Math.min(1, dt * 8));
      (halo.material as THREE.SpriteMaterial).opacity = on ? 0.95 : 0.5;
    });
    pulses.forEach((p) => {
      const u = reducedMotion ? p.off % 1 : (t * p.speed + p.off) % 1;
      p.sprite.position.copy(p.curve.getPointAt(u));
    });
    holos.forEach((h, i) => (h.position.y += reducedMotion ? 0 : Math.sin(t * 0.6 + i) * 0.0008));
  });

  return {
    select,
    dispose: () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
    },
  };
}
