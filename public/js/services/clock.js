// Jam simulasi masjid. Tidak menyentuh DOM: UI dan adegan 3D diberi tahu lewat callback.

/** Pilihan kecepatan = menit waktu masjid per detik nyata. Yang pertama 1:1 (waktu nyata). */
export const CLOCK_SPEEDS = [1 / 60, 5, 15, 30, 60, 120, 240];
export const REAL_TIME_SPEED_INDEX = 0;
export const DEFAULT_SPEED_INDEX = REAL_TIME_SPEED_INDEX; // awalnya mengikuti waktu nyata

/** Teks kecepatan untuk ditampilkan, mis. "30 menit/detik". */
export function describeSpeed(minutesPerSecond) {
  if (minutesPerSecond < 1) return '1:1 (waktu nyata)';
  if (minutesPerSecond < 60) return `${minutesPerSecond} menit/detik`;
  return `${minutesPerSecond / 60} jam/detik`;
}

/**
 * @param {Object} options
 * @param {number} options.initialHour
 * @param {() => {id: string, label: string, hour: number}[]} options.getAdhanTimes  Waktu adzan hari ini (dibaca ulang tiap pembaruan, karena jadwal berganti tiap hari).
 * @param {(hour: number) => void} options.onHourChange
 * @param {(prayer: {id: string, label: string}) => void} options.onPrayerPassed
 */
export function createClock({ initialHour, getAdhanTimes, onHourChange, onPrayerPassed }) {
  let hour = initialHour;
  let running = false;
  let lastTick = 0;
  let speedIndex = DEFAULT_SPEED_INDEX;

  function setHour(value) {
    hour = value;
    onHourChange(hour);
  }

  function update() {
    if (!running) return;
    const now = performance.now();
    const elapsed = now - lastTick;
    const minutesPerSecond = CLOCK_SPEEDS[speedIndex];
    // Bayangan dihitung ulang tiap pembaruan jam, jadi batasi frekuensinya (±16 kali/detik; 1 kali/detik jika lambat).
    const threshold = minutesPerSecond < 5 ? 1000 : 60;
    if (elapsed < threshold) return;
    lastTick = now;

    // elapsed dibatasi agar waktu tidak melompat setelah tab lama tidak aktif.
    const before = hour;
    const after = (before + (Math.min(elapsed, threshold + 250) / 1000) * (minutesPerSecond / 60)) % 24;
    setHour(after);

    for (const prayer of getAdhanTimes()) {
      const passed = before <= after
        ? prayer.hour > before && prayer.hour <= after
        : prayer.hour > before || prayer.hour <= after; // melewati tengah malam
      if (passed) onPrayerPassed(prayer);
    }
  }

  return {
    get hour() { return hour; },
    get running() { return running; },
    setHour,
    update,
    setSpeedIndex(index) { speedIndex = index; },
    get speedIndex() { return speedIndex; },
    setRunning(value) {
      running = value;
      lastTick = performance.now();
    },
  };
}
