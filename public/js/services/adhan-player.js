// Pemutar adzan. Tidak menyentuh DOM: status "sedang adzan" dikabarkan lewat callback.

/**
 * @param {Object} options
 * @param {string} options.src
 * @param {(playing: string | null) => void} options.onStatusChange  Nama sholat yang sedang berbunyi, atau null.
 */
export function createAdhanPlayer({ src, onStatusChange }) {
  const audio = new Audio(src);
  audio.preload = 'auto';
  audio.preservesPitch = true; // dipercepat tanpa membuat suara cempreng
  let enabled = true;

  audio.onended = () => onStatusChange(null);

  return {
    get enabled() { return enabled; },

    /** @param {boolean} force  true = mulai ulang walau adzan sedang berbunyi (klik preset). */
    play(prayerName, { force = false } = {}) {
      if (!enabled || (!force && !audio.paused)) return; // adzan yang sedang berbunyi tidak dipotong
      audio.currentTime = 0;
      audio.play()
        .then(() => onStatusChange(prayerName))
        .catch(() => {}); // browser menolak sebelum ada klik; adzan berikutnya dicoba lagi
    },

    setEnabled(value) {
      enabled = value;
      if (!value) {
        audio.pause();
        onStatusChange(null);
      }
    },

    setRate(rate) {
      audio.playbackRate = rate;
    },
  };
}
