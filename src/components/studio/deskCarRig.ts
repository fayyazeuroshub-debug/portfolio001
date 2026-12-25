import * as THREE from 'three';
import { NO_PARTS, type CarParts } from './deskCar';

/**
 * The parts of the desk car ("2018 Bmw M5 F90" by Res1n) that move or light up. The model's meshes are merged by
 * material, so they are split here from their actual geometry: four tyres (the four separate pieces of the tyre
 * mesh) with the rim piece inside each, the two headlight shells and the dashboard piece of the lamp mesh, and the
 * two taillights. Nothing is invented: a part only counts when its pieces are found where the model has them.
 * The model faces +X with its wheels' axles along Z.
 */
export type CarRig = {
  parts: CarParts;
  /** Wheel hubs: `steer` turns about the upright, `spin` rolls about the axle (Z); r = radius in model units. */
  wheels: { steer: THREE.Object3D; spin: THREE.Object3D; front: boolean; r: number }[];
  head: THREE.MeshStandardMaterial[];
  brake: THREE.MeshStandardMaterial[];
  dash: THREE.MeshStandardMaterial[];
};

type Tri = number[];
/** Triangles of a geometry, grouped into pieces that share corners (one piece = one connected part). */
function pieces(geo: THREE.BufferGeometry): Tri[] {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  const n = idx ? idx.count / 3 : pos.count / 3;
  const corner = (t: number, k: number) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
  const key = (v: number) => `${pos.getX(v).toFixed(3)},${pos.getY(v).toFixed(3)},${pos.getZ(v).toFixed(3)}`;
  const up = new Map<string, string>();
  const find = (a: string): string => {
    let r = a;
    while (up.get(r) !== r) r = up.get(r)!;
    up.set(a, r);
    return r;
  };
  const first: string[] = [];
  for (let t = 0; t < n; t++) {
    const ks = [0, 1, 2].map((k) => key(corner(t, k)));
    ks.forEach((k) => !up.has(k) && up.set(k, k));
    up.set(find(ks[1]), find(ks[0]));
    up.set(find(ks[2]), find(ks[0]));
    first.push(ks[0]);
  }
  const by = new Map<string, Tri>();
  for (let t = 0; t < n; t++) {
    const r = find(first[t]);
    by.set(r, [...(by.get(r) ?? []), t]);
  }
  return [...by.values()];
}

/** A new geometry from some triangles of another (flat, unindexed). */
function subset(geo: THREE.BufferGeometry, tris: Tri): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  const out = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const v = idx ? idx.getX(t * 3 + k) : t * 3 + k;
      out.set([pos.getX(v), pos.getY(v), pos.getZ(v)], i * 9 + k * 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.computeVertexNormals();
  g.computeBoundingBox();
  return g;
}

const centre = (g: THREE.BufferGeometry) => g.boundingBox!.getCenter(new THREE.Vector3());

/** `make(name, geo)` turns a piece into a mesh with the right materials (and ink lines) and returns it. */
export function rigCar(root: THREE.Object3D, make: (name: string, geo: THREE.BufferGeometry) => THREE.Mesh): CarRig {
  const rig: CarRig = { parts: { ...NO_PARTS }, wheels: [], head: [], brake: [], dash: [] };
  const meshes: THREE.Mesh[] = [];
  root.traverse((n) => (n as THREE.Mesh).isMesh && meshes.push(n as THREE.Mesh));
  const byName = (name: string) => meshes.find((m) => (m.material as THREE.Material).name === name);

  const swap = (m: THREE.Mesh, keep: Tri, add: THREE.Object3D[]) => {
    const parent = m.parent!;
    if (keep.length) parent.add(make((m.material as THREE.Material).name, subset(m.geometry, keep)));
    add.forEach((a) => parent.add(a));
    parent.remove(m);
  };

  // Wheels: tyres first, then each tyre's rim.
  const tyre = byName('tyre'), rim = byName('rim');
  if (tyre && rim) {
    const tp = pieces(tyre.geometry).map((t) => ({ t, g: subset(tyre.geometry, t) }));
    const rp = pieces(rim.geometry).map((t) => ({ t, g: subset(rim.geometry, t) }));
    const four = tp.filter(({ g }) => {
      const s = g.boundingBox!.getSize(new THREE.Vector3());
      return s.y > 1.5 && s.y < 2.6 && Math.abs(centre(g).z) > 1.6;
    });
    if (four.length === 4) {
      const used = new Set<Tri>();
      const hubs: THREE.Object3D[] = [];
      for (const { g } of four) {
        const c = centre(g);
        const r = g.boundingBox!.getSize(new THREE.Vector3()).y / 2;
        const steer = new THREE.Group();
        steer.position.copy(c);
        const spin = new THREE.Group();
        steer.add(spin);
        g.translate(-c.x, -c.y, -c.z);
        spin.add(make('tyre', g));
        for (const q of rp) {
          const rc = centre(q.g);
          if (Math.hypot(rc.x - c.x, rc.y - c.y) < r * 0.7 && Math.abs(rc.z - c.z) < 0.8) {
            q.g.translate(-c.x, -c.y, -c.z);
            spin.add(make('rim', q.g));
            used.add(q.t);
          }
        }
        hubs.push(steer);
        rig.wheels.push({ steer, spin, front: c.x > 0, r });
      }
      tp.forEach((q) => four.includes(q) || q.g.dispose());
      rp.forEach((q) => used.has(q.t) || q.g.dispose());
      swap(tyre, tp.filter((q) => !four.includes(q)).flatMap((q) => q.t), hubs);
      swap(rim, rp.filter((q) => !used.has(q.t)).flatMap((q) => q.t), []);
      rig.parts.wheels = true;
      rig.parts.steering = rig.wheels.filter((w) => w.front).length === 2;
    }
  }

  // Lights: separate pieces of the lamp and tail meshes, by where they sit on the body.
  const light = (name: string, pick: (c: THREE.Vector3, n: number) => 'head' | 'brake' | 'dash' | null) => {
    const m = byName(name);
    if (!m) return;
    const ps = pieces(m.geometry).map((t) => ({ t, g: subset(m.geometry, t) }));
    const lit: THREE.Mesh[] = [];
    const rest: Tri = [];
    for (const q of ps) {
      const kind = pick(centre(q.g), q.t.length);
      if (!kind) {
        rest.push(...q.t);
        q.g.dispose();
        continue;
      }
      const mesh = make(`${name}:${kind}`, q.g);
      lit.push(mesh);
      rig[kind].push(mesh.material as THREE.MeshStandardMaterial);
    }
    if (lit.length) swap(m, rest, lit);
    else ps.forEach((q) => q.g.dispose());
  };
  light('lamp', (c, n) => (n >= 20 && c.x > 5 && c.y < 2.5 ? 'head' : n >= 10 && c.x > 1.2 && c.x < 2.6 && c.y > 2.5 && Math.abs(c.z) < 0.6 ? 'dash' : null));
  light('tail', (c, n) => (n >= 20 && c.x < -5.5 && c.y > 2 ? 'brake' : null));
  rig.parts.headlights = rig.head.length === 2;
  rig.parts.taillights = rig.brake.length === 2;
  rig.parts.dash = rig.dash.length >= 1;
  // This model has no separate doors, bonnet, steering wheel or indicator lamps.
  return rig;
}
