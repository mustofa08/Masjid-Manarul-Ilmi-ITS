// Kontrol grafis & efek: kualitas, pohon, bayangan, awan, matahari & bulan.
// Semuanya untuk meringankan laptop yang lemah; pilihan diingat di browser.
import { $, $$ } from './dom.js';
import { storage } from '../services/storage.js';
import { requestRender } from '../core/render-loop.js';
import { QUALITY_PRESETS, DEFAULT_QUALITY } from '../config/quality-presets.js';
import { createSwitch } from './switch.js';

/**
 * @param {Object} options
 * @param {ReturnType<typeof import('../core/stage.js').createStage>} options.stage
 * @param {ReturnType<typeof import('../systems/environment.js').createEnvironment>} options.environment
 * @returns {{ attachTrees(group: THREE.Group): void }}
 */
export function initGraphicsControls({ stage, environment }) {
  // ---- Kualitas: resolusi gambar + ukuran peta bayangan ----
  function applyQuality(name) {
    const preset = QUALITY_PRESETS[name];
    stage.setPixelRatio(preset.pixelRatio);
    environment.setShadowMapSize(preset.shadowMapSize);
    $$('#quality-presets button').forEach((button) => button.classList.toggle('active', button.dataset.quality === name));
    requestRender();
  }
  $$('#quality-presets button').forEach((button) => {
    button.onclick = () => {
      storage.set('quality', button.dataset.quality);
      applyQuality(button.dataset.quality);
    };
  });
  const savedQuality = storage.getString('quality', DEFAULT_QUALITY);
  applyQuality(QUALITY_PRESETS[savedQuality] ? savedQuality : DEFAULT_QUALITY);

  // ---- Pohon: grup baru ada setelah model selesai dimuat ----
  let treesGroup = null;
  const treesSwitch = createSwitch('trees-switch', {
    initial: true,
    storageKey: 'trees',
    onChange(visible) {
      if (treesGroup) treesGroup.visible = visible;
      environment.invalidateShadows(); // bayangan pohon ikut hilang/muncul
      requestRender();
    },
  });

  // ---- Saklar lain ----
  createSwitch('shadows-switch', {
    initial: true,
    storageKey: 'shadows',
    onChange(enabled) {
      environment.setShadowsEnabled(enabled);
      requestRender();
    },
  });
  createSwitch('clouds-switch', {
    initial: true,
    storageKey: 'clouds',
    onChange(visible) {
      environment.setCloudsVisible(visible);
      requestRender();
    },
  });
  createSwitch('bodies-switch', {
    initial: true,
    storageKey: 'bodies',
    onChange(visible) {
      environment.setCelestialBodiesVisible(visible);
      requestRender();
    },
  });

  return {
    attachTrees(group) {
      treesGroup = group;
      group.visible = treesSwitch.value;
    },
  };
}
