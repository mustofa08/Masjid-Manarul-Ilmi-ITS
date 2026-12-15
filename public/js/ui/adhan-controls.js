// Kontrol adzan: saklar suara, kecepatan putar (terpisah dari kecepatan waktu), dan label "sedang adzan".
import { $ } from './dom.js';
import { storage } from '../services/storage.js';
import { createAdhanPlayer } from '../services/adhan-player.js';
import { createSwitch } from './switch.js';

/** @returns {ReturnType<typeof createAdhanPlayer>} */
export function initAdhanControls({ src }) {
  const player = createAdhanPlayer({
    src,
    onStatusChange(prayerName) {
      $('adhan-status').hidden = prayerName === null;
      if (prayerName) $('adhan-status').textContent = `🔊 Adzan ${prayerName}`;
    },
  });

  createSwitch('adhan-switch', {
    initial: true,
    storageKey: 'adhan',
    onChange(on) {
      player.setEnabled(on);
      $('adhan-state').textContent = on ? 'Nyala' : 'Mati';
    },
  });

  function applyRate(rate) {
    player.setRate(rate);
    $('adhan-rate').value = rate;
    $('adhan-rate-label').textContent = `${rate}x`;
  }
  $('adhan-rate').oninput = (event) => {
    applyRate(Number(event.target.value));
    storage.set('adhan-rate', event.target.value);
  };
  applyRate(storage.getNumber('adhan-rate', 1) || 1);

  return player;
}
