// Sutradara kamera: berpindah antar sudut pandang dengan animasi halus.
import * as THREE from 'three';
import { requestRender } from './render-loop.js';

const TRANSITION_MS = 1400;
const DEFAULT_FOV = 50;

// easeInOutCubic
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * @param {Object} options
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {import('three/addons/controls/OrbitControls.js').OrbitControls} options.controls
 * @param {import('../config/camera-views.js').CameraView[]} options.views
 * @param {{sync(position: THREE.Vector3): void}} options.floorGuard
 */
export function createCameraDirector({ camera, controls, views, floorGuard }) {
  const listeners = [];
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeIndex = 0;
  let transition = null;

  // Di layar sempit (portrait), kamera luar dimundurkan agar bangunan tetap muat.
  function resolvePose(view) {
    const position = new THREE.Vector3(...view.position);
    const target = new THREE.Vector3(...view.target);
    if (!view.fixed && position.distanceTo(target) > 40 && camera.aspect < 1.3) {
      position.sub(target).multiplyScalar(Math.min(1.3 / camera.aspect, 2.2)).add(target);
    }
    return { position, target };
  }

  /** Pindah ke sudut pandang `index`. `instant` = langsung tanpa animasi. */
  function select(index, { instant = false } = {}) {
    activeIndex = index;
    const view = views[index];
    const { position, target } = resolvePose(view);
    const fov = view.fov ?? DEFAULT_FOV;

    if (instant || prefersReducedMotion.matches) {
      camera.position.copy(position);
      floorGuard.sync(position); // lompatan langsung bukan gerakan yang perlu diperiksa lantai
      controls.target.copy(target);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      transition = null;
    } else {
      transition = {
        startedAt: performance.now(),
        fromPosition: camera.position.clone(),
        fromTarget: controls.target.clone(),
        fromFov: camera.fov,
        position,
        target,
        fov,
      };
    }

    listeners.forEach((listener) => listener(view, index));
    requestRender();
  }

  /** Dipanggil tiap frame. */
  function update() {
    if (!transition) return;
    const t = Math.min(1, (performance.now() - transition.startedAt) / TRANSITION_MS);
    const k = ease(t);
    camera.position.lerpVectors(transition.fromPosition, transition.position, k);
    controls.target.lerpVectors(transition.fromTarget, transition.target, k);
    camera.fov = THREE.MathUtils.lerp(transition.fromFov, transition.fov, k);
    camera.updateProjectionMatrix();
    if (t === 1) {
      transition = null;
      requestRender();
    }
  }

  // Jika pengguna mulai menggeser kamera sendiri, animasi dibatalkan.
  controls.addEventListener('start', () => { transition = null; });

  return {
    views,
    select,
    update,
    isAnimating: () => transition !== null,
    get activeIndex() { return activeIndex; },
    /** Didaftarkan oleh UI untuk memperbarui teks dan tombol aktif. */
    onSelect(listener) { listeners.push(listener); },
  };
}
