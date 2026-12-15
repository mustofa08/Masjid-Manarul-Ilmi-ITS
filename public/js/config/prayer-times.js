// Daftar waktu sholat dan pembantu format jam. Jam sebenarnya diambil/dihitung per hari oleh
// services/prayer-schedule.js (berdasarkan lokasi di config/location.js).

/**
 * Urutan waktu dalam sehari. `adhan: false` berarti tidak ada adzan (Terbit).
 * `id` = kunci hasil kalkulator; `apiKey` = nama kolom di API Aladhan.
 */
export const PRAYERS = [
  { id: 'subuh', apiKey: 'Fajr', label: 'Subuh', adhan: true },
  { id: 'terbit', apiKey: 'Sunrise', label: 'Terbit', adhan: false },
  { id: 'zuhur', apiKey: 'Dhuhr', label: 'Zuhur', adhan: true },
  { id: 'asar', apiKey: 'Asr', label: 'Asar', adhan: true },
  { id: 'magrib', apiKey: 'Maghrib', label: 'Magrib', adhan: true },
  { id: 'isya', apiKey: 'Isha', label: 'Isya', adhan: true },
];

/**
 * Teks jam yang diketik pengguna -> jam desimal, atau null bila tidak valid.
 * Menerima "14.30", "14:30", "1430", "9", "9.5" (= 09.05), dst.
 */
export function parseHour(text) {
  const match = /^\s*(\d{1,2})(?:[.:]?(\d{1,2}))?\s*$/.exec(text);
  if (!match) return null;
  const [, hours, minutes] = match;
  const h = Number(hours);
  const m = minutes === undefined ? 0 : Number(minutes);
  return h < 24 && m < 60 ? h + m / 60 : null;
}

/** Jam desimal -> "HH.MM". Toleransi kecil mencegah 03.40 terbaca 03.39 akibat pembulatan desimal. */
export function formatHour(hour) {
  const minutes = Math.floor(hour * 60 + 1e-6) % 1440;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(minutes / 60))}.${pad(minutes % 60)}`;
}
