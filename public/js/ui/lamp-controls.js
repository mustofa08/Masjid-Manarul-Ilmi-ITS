// Kontrol lampu: saklar manual dan mode otomatis (menyala saat gelap, yaitu Magrib sampai Terbit).
import { $ } from './dom.js';
import { storage } from '../services/storage.js';
import { requestRender } from '../core/render-loop.js';

/**
 * @param {Object} options
 * @param {ReturnType<typeof import('../systems/environment.js').createEnvironment>} options.environment
 * @param {{isDark(hour: number): boolean}} options.schedule
 * @param {number} options.initialHour
 * @returns {{ applyForHour(hour: number): void }}
 */
export function initLampControls({ environment, schedule, initialHour }) {
  let hour = initialHour;
  let auto = false;

  function setLamps(on) {
    if ($('lamp-switch').getAttribute('aria-checked') === String(on)) return;
    $('lamp-switch').setAttribute('aria-checked', on);
    $('lamp-state').textContent = on ? 'Nyala' : 'Mati';
    environment.setLampsOn(on);
    requestRender();
  }

  function setAuto(on) {
    auto = on;
    $('lamp-auto').setAttribute('aria-checked', on);
    storage.set('lamp-auto', on);
    if (on) setLamps(schedule.isDark(hour));
  }

  $('lamp-auto').onclick = () => setAuto(!auto);
  // Menekan saklar lampu secara manual berarti pengguna mengambil alih: mode otomatis dimatikan.
  $('lamp-switch').onclick = () => {
    setAuto(false);
    setLamps($('lamp-switch').getAttribute('aria-checked') !== 'true');
  };
  setAuto(storage.getBoolean('lamp-auto', false));

  return {
    applyForHour(value) {
      hour = value;
      if (auto) setLamps(schedule.isDark(hour));
    },
  };
}
