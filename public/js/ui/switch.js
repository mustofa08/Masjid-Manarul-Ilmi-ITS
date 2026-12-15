// Saklar (tombol role="switch") dengan penyimpanan pilihan di browser.
import { $ } from './dom.js';
import { storage } from '../services/storage.js';

/**
 * @param {string} id  id tombol di HTML.
 * @param {Object} options
 * @param {boolean} options.initial
 * @param {string} [options.storageKey]  Bila ada, pilihan diingat dan dipulihkan saat halaman dibuka lagi.
 * @param {(value: boolean) => void} options.onChange  Dipanggil saat awal dan setiap kali nilai berubah.
 */
export function createSwitch(id, { initial, storageKey, onChange }) {
  const button = $(id);
  let value = initial;

  function set(next, { persist = true } = {}) {
    value = next;
    button.setAttribute('aria-checked', next);
    if (persist && storageKey) storage.set(storageKey, next);
    onChange(next);
  }

  button.onclick = () => set(!value);
  set(storageKey ? storage.getBoolean(storageKey, initial) : initial, { persist: false });

  return {
    get value() { return value; },
    set,
  };
}
