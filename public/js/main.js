// Titik masuk aplikasi: membuat semua bagian, menyambungkannya, lalu menjalankan loop render.
import { $ } from './ui/dom.js';
import { CAMERA_VIEWS } from './config/camera-views.js';
import { MOSQUE_LOCATION } from './config/location.js';
import { createStage } from './core/stage.js';
import { createCameraDirector } from './core/camera-director.js';
import { loadMosqueModel, prepareMosque } from './core/model-loader.js';
import { requestRender, startRenderLoop } from './core/render-loop.js';
import { createEnvironment } from './systems/environment.js';
import { createFloorGuard } from './systems/floor-guard.js';
import { createClock } from './services/clock.js';
import { createPrayerSchedule } from './services/prayer-schedule.js';
import { getLocalNow } from './services/local-time.js';
import { createLoaderScreen } from './ui/loader-screen.js';
import { initPanels } from './ui/panels.js';
import { initCameraPicker } from './ui/camera-picker.js';
import { initAutoRotateControls } from './ui/auto-rotate-controls.js';
import { initTimeControls } from './ui/time-controls.js';
import { initAdhanControls } from './ui/adhan-controls.js';
import { initLampControls } from './ui/lamp-controls.js';
import { initGraphicsControls } from './ui/graphics-controls.js';
import { initShortcuts } from './ui/shortcuts.js';

const MODEL_URL = 'assets/models/masjid-manarul-ilmi.glb';
const ADHAN_URL = 'assets/audio/adhan.ogg';
const SCHEDULE_CHECK_MS = 60 * 1000;

// ---- Jadwal sholat Surabaya (online, dengan cadangan hitungan sendiri) ----
const schedule = createPrayerSchedule({ location: MOSQUE_LOCATION, onChange: onScheduleChanged });
const INITIAL_HOUR = getLocalNow(MOSQUE_LOCATION.timeZone).hour; // awalnya mengikuti waktu Surabaya

// ---- 3D ----
const stage = createStage($('scene'));
const floorGuard = createFloorGuard();
const environment = createEnvironment({ scene: stage.scene, renderer: stage.renderer, schedule, onChange: requestRender });
const director = createCameraDirector({ camera: stage.camera, controls: stage.controls, views: CAMERA_VIEWS, floorGuard });

// ---- UI ----
const loader = createLoaderScreen();
const panels = initPanels();
initCameraPicker({ director });
const autoRotate = initAutoRotateControls({ controls: stage.controls });
const graphics = initGraphicsControls({ stage, environment });
const lamps = initLampControls({ environment, schedule, initialHour: INITIAL_HOUR });
const adhan = initAdhanControls({ src: ADHAN_URL });
initShortcuts({ director, panels, autoRotate });

// ---- Waktu: jam menggerakkan matahari/langit, lampu otomatis, dan adzan ----
const clock = createClock({
  initialHour: INITIAL_HOUR,
  getAdhanTimes: () => schedule.adhanTimes,
  onHourChange(hour) {
    timeControls.renderHour(hour);
    environment.setHour(hour);
    lamps.applyForHour(hour);
    requestRender();
  },
  onPrayerPassed: (prayer) => adhan.play(prayer.label),
});
const timeControls = initTimeControls({ clock, adhan, schedule, location: MOSQUE_LOCATION });
timeControls.syncToRealTime(); // jam = waktu Surabaya sekarang, langsung berjalan 1:1

/** Jadwal berubah (ganti hari / data online tiba): perbarui tombol preset, posisi matahari, dan lampu. */
function onScheduleChanged() {
  timeControls.renderSchedule();
  clock.setHour(clock.hour);
}
setInterval(() => { if (schedule.refresh()) onScheduleChanged(); }, SCHEDULE_CHECK_MS);

// ---- Mulai ----
director.select(0, { instant: true });

startRenderLoop({
  ...stage,
  update() {
    clock.update();
    director.update();
  },
  isAnimating: director.isAnimating,
  floorGuard,
  beforeRender: (camera) => environment.follow(camera),
});

loadMosqueModel(MODEL_URL, loader.setProgress)
  .then((root) => {
    const { building, trees } = prepareMosque(root, { environment, floorGuard });
    stage.scene.add(building, trees);
    graphics.attachTrees(trees);
    requestRender();
    loader.hide();
  })
  .catch((error) => {
    console.error(error);
    loader.showError('Model gagal dimuat. Jalankan lewat server lokal (python scripts/serve.py), bukan klik dua kali index.html.');
  });
