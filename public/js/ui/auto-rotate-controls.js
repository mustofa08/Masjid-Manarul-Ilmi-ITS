// Putar otomatis: tombol menu dan penggeser kecepatannya.
import { $ } from './dom.js';
import { storage } from '../services/storage.js';
import { BASE_AUTO_ROTATE_SPEED } from '../core/stage.js';

/** @returns {{ toggle(): void }} */
export function initAutoRotateControls({ controls }) {
  function setRotating(on) {
    controls.autoRotate = on;
    $('btn-autorotate').setAttribute('aria-pressed', on);
  }

  function applyRate(rate) {
    controls.autoRotateSpeed = BASE_AUTO_ROTATE_SPEED * rate;
    $('rotate-speed').value = rate;
    $('rotate-speed-label').textContent = `${rate}x`;
  }

  $('btn-autorotate').onclick = () => setRotating(!controls.autoRotate);
  $('rotate-speed').oninput = (event) => {
    applyRate(Number(event.target.value));
    storage.set('rotate-speed', event.target.value);
    if (!controls.autoRotate) setRotating(true); // menggeser penggeser langsung memperlihatkan hasilnya
  };
  applyRate(storage.getNumber('rotate-speed', 1) || 1);

  return { toggle: () => setRotating(!controls.autoRotate) };
}
