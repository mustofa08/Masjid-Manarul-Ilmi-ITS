// Waktu setempat di zona waktu tertentu, tidak bergantung pada zona waktu komputer pengguna.

/**
 * @param {string} timeZone  Nama zona IANA, mis. "Asia/Jakarta".
 * @param {Date} [now]
 * @returns {{year: number, month: number, day: number, hour: number}}  `hour` desimal termasuk detik (14.5 = 14:30).
 */
export function getLocalNow(timeZone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((part) => [part.type, Number(part.value)]),
  );
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour + parts.minute / 60 + parts.second / 3600,
  };
}
