// Render sesuai kebutuhan: layar hanya digambar ulang bila ada yang berubah, supaya laptop tetap adem.

let dirty = true;

/** Minta gambar ulang pada frame berikutnya. Dipanggil setiap kali ada perubahan yang terlihat. */
export function requestRender() {
  dirty = true;
}

/**
 * @param {Object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {THREE.Scene} options.scene
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {import('three/addons/controls/OrbitControls.js').OrbitControls} options.controls
 * @param {() => void} options.update            Dipanggil tiap frame sebelum kontrol (jam, animasi kamera).
 * @param {() => boolean} options.isAnimating    true selama kamera berpindah sudut pandang.
 * @param {{follow(camera: THREE.Camera, check: boolean): void}} options.floorGuard
 * @param {(camera: THREE.Camera) => void} options.beforeRender  Dipanggil tepat sebelum menggambar.
 */
export function startRenderLoop({ renderer, scene, camera, controls, update, isAnimating, floorGuard, beforeRender }) {
  renderer.setAnimationLoop(() => {
    update();
    const moved = controls.update();
    const animating = isAnimating();

    // Kamera tidak boleh menembus lantai. Saat berpindah sudut (animasi) pengecekan dilewati.
    floorGuard.follow(camera, moved && !animating);

    if (!moved && !animating && !dirty) return;
    beforeRender(camera);
    renderer.render(scene, camera);
    dirty = false;
  });
}
