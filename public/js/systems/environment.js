// Lingkungan: matahari/bulan sebagai sumber cahaya, warna langit dan kabut menurut jam,
// serta penyatuan sistem langit (sky.js) dan lampu (lamps.js) di balik satu antarmuka.
import * as THREE from 'three';
import { createLamps } from './lamps.js';
import { createSky } from './sky.js';

// Arah mata angin: mihrab menghadap kiblat (± barat) = -Z, jadi timur = +Z dan utara = +X.
const SKY_COLORS = {
  day: new THREE.Color(0xbcd6e8),
  dusk: new THREE.Color(0xe9a06c),
  night: new THREE.Color(0x0b1430),
};
const LIGHT_COLORS = {
  day: new THREE.Color(0xfff4e0),
  dusk: new THREE.Color(0xff8a3d),
  moon: new THREE.Color(0x8fa8e0),
};

const LIGHT_DISTANCE = 110;

/**
 * @param {Object} options
 * @param {THREE.Scene} options.scene
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {{sunrise: number, sunset: number}} options.schedule  Jam terbit/terbenam hari ini (berubah tiap hari).
 * @param {() => void} options.onChange  Dipanggil saat sesuatu berubah di luar setHour (mis. tekstur bulan selesai dimuat).
 */
export function createEnvironment({ scene, renderer, schedule, onChange }) {
  const skyColor = new THREE.Color();
  scene.background = skyColor;
  scene.fog = new THREE.Fog(skyColor, 180, 420);
  scene.fog.color = skyColor;

  const hemisphere = new THREE.HemisphereLight(0xddeeff, 0x8a7a60, 0.9);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); // pada malam hari berperan sebagai cahaya bulan
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 10, far: 220 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.08;
  scene.add(hemisphere, sun);

  const lamps = createLamps(scene);
  const sky = createSky(scene, onChange);
  const direction = new THREE.Vector3();

  // Bangunan diam, jadi bayangan hanya dihitung ulang bila perlu (jam berubah, model/pengaturan berubah).
  const invalidateShadows = () => { renderer.shadowMap.needsUpdate = true; };

  function setHour(hour) {
    // Pukul 00.00 s.d. terbit dihitung sebagai lanjutan malam kemarin agar tidak melompat.
    const { sunrise, sunset } = schedule;
    const dayHour = hour < sunrise ? hour + 24 : hour;
    const angle = ((dayHour - sunrise) / (sunset - sunrise)) * Math.PI;
    const height = Math.sin(angle);
    const brightness = THREE.MathUtils.smoothstep(height, -0.15, 0.4);
    const dusk = Math.max(0, 1 - Math.abs(height) / 0.4);

    skyColor.copy(SKY_COLORS.night).lerp(SKY_COLORS.day, brightness).lerp(SKY_COLORS.dusk, dusk * 0.8);

    // Matahari terbit di depan masjid (timur, +Z), terbenam di belakang (barat, -Z),
    // condong ke selatan (-X) supaya tidak tepat di atas kepala saat siang.
    direction.set(-0.65, 0.8 * height, Math.cos(angle)).normalize();
    sky.setTime(hour, direction, brightness, dusk);

    if (height > -0.02) {
      sun.position.set(direction.x, Math.max(direction.y, 0.08), direction.z).setLength(LIGHT_DISTANCE);
      sun.color.copy(LIGHT_COLORS.day).lerp(LIGHT_COLORS.dusk, dusk);
      sun.intensity = 2.4 * THREE.MathUtils.smoothstep(height, -0.02, 0.35);
    } else {
      sun.position.set(direction.x, Math.max(-direction.y, 0.08), -direction.z).setLength(LIGHT_DISTANCE); // cahaya bulan
      sun.color.copy(LIGHT_COLORS.moon);
      sun.intensity = 0.35 * THREE.MathUtils.smoothstep(-height, 0.02, 0.3);
    }

    hemisphere.intensity = 0.18 + 0.72 * brightness;
    scene.environmentIntensity = 0.1 + 0.45 * brightness;
    invalidateShadows();
  }

  return {
    setHour,
    invalidateShadows,

    setLampsOn: (on) => lamps.setOn(on),
    setCloudsVisible: (visible) => sky.setCloudsVisible(visible),
    setCelestialBodiesVisible: (visible) => sky.setBodiesVisible(visible),

    setShadowsEnabled(enabled) {
      sun.castShadow = enabled;
      invalidateShadows();
    },

    setShadowMapSize(pixels) {
      sun.shadow.mapSize.set(pixels, pixels);
      sun.shadow.map?.dispose();
      sun.shadow.map = null; // dibuat ulang dengan ukuran baru
      invalidateShadows();
    },

    /** Matahari, bulan, dan awan selalu berpusat di kamera agar terasa sangat jauh. */
    follow: (camera) => sky.follow(camera),

    /** Panggil SEBELUM mesh digabung: posisi tiap lampu masih terpisah. */
    registerModel(model) {
      lamps.registerModel(model);
      invalidateShadows();
    },
  };
}
