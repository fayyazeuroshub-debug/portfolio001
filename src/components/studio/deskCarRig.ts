import * as THREE from 'three';
import { NO_PARTS, type CarParts } from './deskCar';

/**
 * The parts of the desk car that move or light up, found by their node names in the model (public/models/desk-car.glb,
 * named when it was packed: see _desk-models/_build/tesla.mjs). Its frame: +Z forward, +Y up, +X the car's left.
 * Each wheel node turns about its wheel centre (and a door node, in a model that has doors, about its hinge), so the
 * scene only sets their rotation.
 * A part only counts when its node is there; nothing is invented.
 */
export type CarRig = {
  parts: CarParts;
  /** Wheel nodes: rotation.y steers (front ones), rotation.x rolls; r = radius in model units. */
  wheels: { node: THREE.Object3D; front: boolean; r: number }[];
  /** Steering wheel and the axis of its column (in its own node's space). */
  steering: { node: THREE.Object3D; axis: THREE.Vector3 } | null;
  /** Door nodes: rotation.y opens them outward by `sign * max`. */
  doors: { node: THREE.Object3D; sign: 1 | -1; max: number }[];
  head: THREE.MeshStandardMaterial[];
  brake: THREE.MeshStandardMaterial[];
  left: THREE.MeshStandardMaterial[];
  right: THREE.MeshStandardMaterial[];
};

const mats = (o: THREE.Object3D | undefined) => {
  const out: THREE.MeshStandardMaterial[] = [];
  o?.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh && !m.userData.outline && !m.userData.edge && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) out.push(m.material as THREE.MeshStandardMaterial);
  });
  return out;
};

export function rigCar(root: THREE.Object3D): CarRig {
  const rig: CarRig = { parts: { ...NO_PARTS }, wheels: [], steering: null, doors: [], head: [], brake: [], left: [], right: [] };
  const get = (name: string) => root.getObjectByName(name);
  root.updateMatrixWorld(true);

  for (const name of ['FL_Wheel', 'FR_Wheel', 'RL_Wheel', 'RR_Wheel']) {
    const node = get(name);
    if (!node) continue;
    const size = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3());
    node.rotation.order = 'YXZ';
    rig.wheels.push({ node, front: name[0] === 'F', r: size.y / 2 });
  }
  rig.parts.wheels = rig.wheels.length === 4;
  rig.parts.steering = rig.wheels.filter((w) => w.front).length === 2;

  // The steering wheel's mesh lies flat in its child's XY plane, so its column is that child's Z axis.
  const sw = get('Steerwheel');
  const tilt = sw?.children[0];
  if (sw && tilt) {
    rig.steering = { node: sw, axis: new THREE.Vector3(0, 0, 1).applyQuaternion(tilt.quaternion).normalize() };
    rig.parts.steeringWheel = true;
  }

  // Doors swing out about their front edge: left ones (+X side) turn negative about Y, right ones positive.
  for (const [name, sign, max] of [['FL_Door', -1, 1.05], ['RL_Door', -1, 0.96], ['FR_Door', 1, 1.05], ['RR_Door', 1, 0.96]] as const) {
    const node = get(name);
    if (node) rig.doors.push({ node, sign, max });
  }
  rig.parts.doors = rig.doors.length === 4;

  rig.head = mats(get('Front_Lights'));
  rig.brake = mats(get('Brake_Lights'));
  rig.left = mats(get('Turn_Lights_l'));
  rig.right = mats(get('Turn_Lights_r'));
  rig.parts.headlights = rig.head.length > 0;
  rig.parts.taillights = rig.brake.length > 0;
  rig.parts.indicators = rig.left.length > 0 && rig.right.length > 0;
  // No bonnet node and no lit dashboard part in this model.
  return rig;
}
