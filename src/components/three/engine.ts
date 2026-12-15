import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type Stage = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pointer: THREE.Vector2; // -1..1, smoothed by consumers
  quality: 'high' | 'low';
  reducedMotion: boolean;
  /** A frame callback may return true to ask for another frame (on-demand mode). */
  onFrame: (fn: (t: number, dt: number) => void | boolean) => void;
  /** On-demand mode: render the next frames (e.g. after input). No-op cost in continuous mode. */
  invalidate: (frames?: number) => void;
  dispose: () => void;
};

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

/** Shared renderer setup: filmic tone mapping, environment reflections, shadows,
 *  DPR cap, pause when off-screen or tab hidden, and full disposal. */
export function createStage(
  container: HTMLElement,
  opts: { fov?: number; exposure?: number; background?: THREE.ColorRepresentation | null; demand?: boolean } = {},
): Stage {
  const isMobile = window.matchMedia('(max-width: 768px)').matches || navigator.maxTouchPoints > 1;
  const quality: Stage['quality'] = isMobile ? 'low' : 'high';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: quality === 'high', alpha: opts.background == null, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality === 'high' ? 1.75 : 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  if (opts.background != null) scene.background = new THREE.Color(opts.background);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(opts.fov ?? 35, 1, 0.1, 200);

  const frames: ((t: number, dt: number) => void | boolean)[] = [];
  let visible = true;
  let raf = 0;
  let pending = 2; // on-demand: frames still owed
  function invalidate(n = 1) {
    pending = Math.max(pending, n);
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop);
  }

  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    invalidate();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  const pointer = new THREE.Vector2();
  const onMove = (e: PointerEvent) => {
    const r = container.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    if (opts.demand) invalidate();
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  const clock = new THREE.Clock();
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) loop();
  });
  io.observe(container);
  const onVis = () => {
    if (!document.hidden && visible && !raf) loop();
  };
  document.addEventListener('visibilitychange', onVis);

  function loop() {
    raf = 0;
    if (!visible || document.hidden) {
      clock.getDelta();
      return;
    }
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    let more = false;
    frames.forEach((f) => {
      if (f(t, dt) === true) more = true;
    });
    renderer.render(scene, camera);
    pending = Math.max(0, pending - 1);
    if (!opts.demand || more || pending > 0) raf = requestAnimationFrame(loop);
  }
  if (!raf) raf = requestAnimationFrame(loop);

  return {
    renderer,
    scene,
    camera,
    pointer,
    quality,
    reducedMotion,
    onFrame: (fn) => {
      frames.push(fn);
    },
    invalidate,
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((mat) => {
          Object.values(mat).forEach((v) => v instanceof THREE.Texture && v.dispose());
          mat.dispose();
        });
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** Physically based glass. Low quality falls back to cheap transparency. */
export function glassMaterial(quality: Stage['quality'], tint = '#ffffff', opacity = 0.25) {
  if (quality === 'low') {
    return new THREE.MeshStandardMaterial({ color: tint, transparent: true, opacity, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.5 });
  }
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    transmission: 1,
    thickness: 0.4,
    roughness: 0.06,
    ior: 1.45,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 1,
  });
}

export const MAT = {
  brass: () => new THREE.MeshStandardMaterial({ color: '#c2a165', metalness: 1, roughness: 0.28 }),
  graphite: () => new THREE.MeshStandardMaterial({ color: '#1e1f22', metalness: 0.6, roughness: 0.35 }),
  ceramic: () => new THREE.MeshPhysicalMaterial({ color: '#efe8da', roughness: 0.45, clearcoat: 0.4 }),
  leaf: () => new THREE.MeshStandardMaterial({ color: '#5e6a37', roughness: 0.6, side: THREE.DoubleSide }),
};
