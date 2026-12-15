// Mengambil jadwal sholat resmi dari API publik Aladhan (metode 20 = Kementerian Agama RI).
// Yang dikirim hanya tanggal dan koordinat masjid; tidak ada data pengguna.
import { PRAYERS } from '../config/prayer-times.js';

const ENDPOINT = 'https://api.aladhan.com/v1/timings';
const KEMENAG_METHOD_ID = 20;
const TIMEOUT_MS = 6000;

/** "03:42" atau "03:42 (WIB)" -> 3.7 */
function parseClock(text) {
  const match = /(\d{1,2}):(\d{2})/.exec(text ?? '');
  return match ? Number(match[1]) + Number(match[2]) / 60 : null;
}

/**
 * @param {{year: number, month: number, day: number}} date
 * @param {typeof import('../config/location.js').MOSQUE_LOCATION} location
 * @returns {Promise<Record<string, number>>}  Jam desimal per id waktu (subuh, terbit, ...).
 * @throws bila jaringan gagal, respons tidak valid, atau urutan waktu tidak masuk akal.
 */
export async function fetchPrayerTimes(date, location) {
  const pad = (n) => String(n).padStart(2, '0');
  const params = new URLSearchParams({
    latitude: location.latitude,
    longitude: location.longitude,
    method: KEMENAG_METHOD_ID,
    timezonestring: location.timeZone,
  });
  const url = `${ENDPOINT}/${pad(date.day)}-${pad(date.month)}-${date.year}?${params}`;

  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { data } = await response.json();

  const hours = {};
  for (const prayer of PRAYERS) {
    const hour = parseClock(data?.timings?.[prayer.apiKey]);
    if (hour === null) throw new Error(`Waktu ${prayer.label} tidak ada di respons`);
    hours[prayer.id] = hour;
  }

  // Penjaga: urutannya harus menaik sepanjang hari, kalau tidak berarti datanya salah.
  const ordered = PRAYERS.every((prayer, i) => i === 0 || hours[prayer.id] > hours[PRAYERS[i - 1].id]);
  if (!ordered) throw new Error('Urutan waktu sholat tidak valid');
  return hours;
}
