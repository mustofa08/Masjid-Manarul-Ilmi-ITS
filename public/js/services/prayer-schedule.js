// Jadwal sholat hari ini untuk lokasi masjid.
//  1. Langsung tersedia: dari cache hari ini, atau dihitung sendiri (prayer-calculator.js).
//  2. Lalu diperbarui dengan jadwal resmi dari API (prayer-api.js) bila internet tersedia.
//  3. Dicek berkala (refresh): berganti hari -> jadwal baru; gagal online -> dicoba lagi.
import { PRAYERS } from '../config/prayer-times.js';
import { calculatePrayerTimes } from './prayer-calculator.js';
import { fetchPrayerTimes } from './prayer-api.js';
import { getLocalNow } from './local-time.js';
import { storage } from './storage.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const RETRY_MS = 5 * 60 * 1000;
const SOURCE_LABELS = { online: 'Kemenag (online)', cache: 'Kemenag (tersimpan)', calculated: 'dihitung otomatis' };

/**
 * @param {Object} options
 * @param {typeof import('../config/location.js').MOSQUE_LOCATION} options.location
 * @param {() => void} [options.onChange]  Dipanggil saat jadwal berubah setelah pembuatan awal (ganti hari / data online tiba).
 */
export function createPrayerSchedule({ location, onChange }) {
  let dateKey = null;
  let label = '';
  let source = 'calculated';
  let times = [];
  let nextAttemptAt = 0;

  const byId = (id) => times.find((prayer) => prayer.id === id).hour;

  function apply(hours, newSource, today) {
    times = PRAYERS.map((prayer) => ({ ...prayer, hour: hours[prayer.id] }));
    source = newSource;
    label = `${location.city} · ${today.day} ${MONTHS[today.month - 1]} ${today.year}`;
  }

  function readCache(key) {
    try {
      return JSON.parse(storage.getString(`schedule.${key}`, 'null'));
    } catch {
      return null;
    }
  }

  async function fetchOnline(today, key) {
    nextAttemptAt = Date.now() + RETRY_MS;
    try {
      const hours = await fetchPrayerTimes(today, location);
      if (dateKey !== key) return; // sementara itu tanggal sudah berganti
      storage.set(`schedule.${key}`, JSON.stringify(hours));
      apply(hours, 'online', today);
      onChange?.();
    } catch (error) {
      console.info('Jadwal online tidak tersedia, memakai hitungan sendiri:', error.message);
    }
  }

  /** Dipanggil berkala. Mengembalikan true bila jadwal berubah saat itu juga (ganti hari). */
  function refresh() {
    const today = getLocalNow(location.timeZone);
    const key = `${today.year}-${today.month}-${today.day}`;

    if (key === dateKey) {
      if (source === 'calculated' && Date.now() >= nextAttemptAt) fetchOnline(today, key);
      return false;
    }

    if (dateKey) storage.remove(`schedule.${dateKey}`); // buang cache hari kemarin
    dateKey = key;
    const cached = readCache(key);
    if (cached) {
      apply(cached, 'cache', today);
    } else {
      apply(calculatePrayerTimes(today, location), 'calculated', today);
      fetchOnline(today, key);
    }
    return true;
  }
  refresh();

  return {
    refresh,
    get times() { return times; },
    get adhanTimes() { return times.filter((prayer) => prayer.adhan); },
    get sunrise() { return byId('terbit'); },
    get sunset() { return byId('magrib'); },
    /** Mis. "Surabaya · 15 Des 2026". */
    get label() { return label; },
    /** Mis. "Kemenag (online)" atau "dihitung otomatis". */
    get sourceLabel() { return SOURCE_LABELS[source]; },
    /** Gelap = dari Magrib sampai Terbit. */
    isDark(hour) { return hour >= byId('magrib') || hour < byId('terbit'); },
  };
}
