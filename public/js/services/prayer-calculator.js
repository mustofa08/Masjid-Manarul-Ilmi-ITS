// Perhitungan waktu sholat dari posisi matahari (astronomi), tanpa internet dan tanpa DOM.
// Metode mengikuti Kemenag RI: Subuh 20°, Isya 18°, Asar bayangan 1x tinggi benda.
// Dipakai sebagai cadangan bila jadwal online tidak bisa diambil (lihat prayer-api.js).
// Rumus: PrayTimes.org (domain publik), disederhanakan untuk satu lokasi.

const DEG = Math.PI / 180;
const sin = (d) => Math.sin(d * DEG);
const cos = (d) => Math.cos(d * DEG);
const tan = (d) => Math.tan(d * DEG);
const arccos = (x) => Math.acos(Math.min(1, Math.max(-1, x))) / DEG;
const arccot = (x) => Math.atan(1 / x) / DEG;
const wrap = (value, max) => ((value % max) + max) % max;

/** Metode perhitungan Kemenag RI. */
export const KEMENAG_METHOD = {
  fajrAngle: 20,
  ishaAngle: 18,
  sunAngle: 0.833,   // refraksi + jari-jari matahari: dipakai untuk terbit dan terbenam
  asrShadowFactor: 1,
  ihtiyatMinutes: 0, // pengaman (menit): ditambah ke Subuh, Zuhur, Asar, Magrib, Isya dan dikurangi dari Terbit.
                     // 0 = sama dengan API Aladhan metode Kemenag, sehingga hitungan cadangan konsisten dengan data online.
};

function julianDay(year, month, day) {
  if (month <= 2) { year -= 1; month += 12; }
  const a = Math.floor(year / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + b - 1524.5;
}

/** Deklinasi matahari (derajat) dan persamaan waktu (jam) pada hari Julian tertentu. */
function sunPosition(jd) {
  const d = jd - 2451545.0;
  const g = wrap(357.529 + 0.98560028 * d, 360);
  const q = wrap(280.459 + 0.98564736 * d, 360);
  const l = wrap(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * d;
  const rightAscension = wrap(Math.atan2(cos(e) * sin(l), cos(l)) / DEG, 360) / 15;
  return {
    declination: Math.asin(sin(e) * sin(l)) / DEG,
    equationOfTime: q / 15 - rightAscension,
  };
}

/**
 * @param {{year: number, month: number, day: number}} date  Tanggal setempat.
 * @param {{latitude: number, longitude: number, utcOffset: number}} location  utcOffset dalam jam (WIB = 7).
 * @param {typeof KEMENAG_METHOD} [method]
 * @returns {{subuh: number, terbit: number, zuhur: number, asar: number, magrib: number, isya: number}}
 *   Jam desimal waktu setempat (mis. 11.35 = 11:21).
 */
export function calculatePrayerTimes(date, location, method = KEMENAG_METHOD) {
  const { latitude, longitude, utcOffset } = location;
  // Posisi matahari dihitung pada tengah hari setempat, cukup akurat untuk satu hari.
  const jd = julianDay(date.year, date.month, date.day) - longitude / (15 * 24);
  const { declination, equationOfTime } = sunPosition(jd + 0.5);
  const transit = 12 + utcOffset - longitude / 15 - equationOfTime;

  // Selisih jam antara tengah hari dan saat matahari berada pada sudut tertentu di bawah/atas ufuk.
  const hoursFromTransit = (angle) =>
    arccos((-sin(angle) - sin(declination) * sin(latitude)) / (cos(declination) * cos(latitude))) / 15;

  // Asar: tinggi matahari saat bayangan benda = (faktor + bayangan saat zuhur) kali tinggi benda.
  const asrAngle = -arccot(method.asrShadowFactor + tan(Math.abs(latitude - declination)));

  const margin = method.ihtiyatMinutes / 60;
  return {
    subuh: transit - hoursFromTransit(method.fajrAngle) + margin,
    terbit: transit - hoursFromTransit(method.sunAngle) - margin,
    zuhur: transit + margin,
    asar: transit + hoursFromTransit(asrAngle) + margin,
    magrib: transit + hoursFromTransit(method.sunAngle) + margin,
    isya: transit + hoursFromTransit(method.ishaAngle) + margin,
  };
}
