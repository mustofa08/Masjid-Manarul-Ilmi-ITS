// Layar pemuatan dengan tagline "Masjid Manarul Ilmi 2026".
import { $ } from './dom.js';

const MIN_VISIBLE_MS = 2000; // tagline ditampilkan minimal sekian agar sempat terbaca
const FADE_MS = 600;

export function createLoaderScreen() {
  return {
    /** @param {number} fraction  0..1 */
    setProgress(fraction) {
      const percent = Math.round(fraction * 100);
      $('loader-bar').style.width = `${percent}%`;
      $('loader-text').textContent = `Memuat model… ${percent}%`;
    },

    showError(message) {
      $('loader-text').textContent = message;
    },

    hide() {
      setTimeout(() => {
        $('loader').classList.add('fade-out');
        setTimeout(() => { $('loader').hidden = true; }, FADE_MS);
      }, Math.max(0, MIN_VISIBLE_MS - performance.now()));
    },
  };
}
