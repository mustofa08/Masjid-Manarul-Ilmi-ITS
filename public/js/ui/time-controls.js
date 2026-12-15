// Kontrol waktu: penggeser jam, tombol preset sholat, jalankan/jeda, dan kecepatan.
import { $, $$ } from './dom.js';
import { formatHour, parseHour } from '../config/prayer-times.js';
import { CLOCK_SPEEDS, DEFAULT_SPEED_INDEX, REAL_TIME_SPEED_INDEX, describeSpeed } from '../services/clock.js';
import { getLocalNow } from '../services/local-time.js';

/**
 * @param {Object} options
 * @param {ReturnType<typeof import('../services/clock.js').createClock>} options.clock
 * @param {ReturnType<typeof import('../services/adhan-player.js').createAdhanPlayer>} options.adhan
 * @param {ReturnType<typeof import('../services/prayer-schedule.js').createPrayerSchedule>} options.schedule
 * @param {typeof import('../config/location.js').MOSQUE_LOCATION} options.location
 * @returns {{ renderHour(hour: number): void, renderSchedule(): void, syncToRealTime(): void }}
 */
export function initTimeControls({ clock, adhan, schedule, location }) {
  // Tombol preset dibuat dari jadwal sholat hari ini; dibuat ulang bila jadwal berubah (ganti hari / data online tiba).
  function renderSchedule() {
    $('time-presets').replaceChildren(...schedule.times.map((prayer) => {
      const time = formatHour(prayer.hour);
      const button = document.createElement('button');
      button.dataset.hour = prayer.hour;
      button.title = `${prayer.label} ${time}`;
      button.innerHTML = `${prayer.label}<small>${time}</small>`;
      button.onclick = () => {
        clock.setHour(prayer.hour);
        if (prayer.adhan) adhan.play(prayer.label, { force: true });
      };
      return button;
    }));
    $('schedule-note').textContent = `Jadwal ${schedule.label} · ${schedule.sourceLabel}`;
    highlightPreset(clock.hour);
  }

  function highlightPreset(hour) {
    $$('#time-presets button').forEach((button) => {
      button.classList.toggle('active', Number(button.dataset.hour) === hour);
    });
  }

  /** Jam = waktu Surabaya sekarang, berjalan 1:1 dan terus mengikuti. */
  function syncToRealTime() {
    clock.setHour(getLocalNow(location.timeZone).hour);
    $('speed-slider').value = REAL_TIME_SPEED_INDEX;
    applySpeed();
    setRunning(true);
  }
  $('time-now').onclick = syncToRealTime;

  $('time-slider').oninput = (event) => clock.setHour(Number(event.target.value));

  // Jam juga bisa diketik: Enter atau klik di luar kolom untuk menerapkan; Esc membatalkan. Isian tak valid dikembalikan.
  const timeInput = $('time-input');
  function commitTypedHour() {
    const hour = parseHour(timeInput.value);
    if (hour === null) timeInput.classList.add('invalid');
    else clock.setHour(hour);
    timeInput.value = formatHour(clock.hour); // tampilkan versi yang sudah dirapikan, atau jam lama bila tak valid
  }
  timeInput.onkeydown = (event) => {
    if (event.key === 'Enter') timeInput.blur();
    if (event.key === 'Escape') { timeInput.value = formatHour(clock.hour); timeInput.blur(); }
  };
  timeInput.onfocus = () => { timeInput.classList.remove('invalid'); timeInput.select(); };
  timeInput.onblur = commitTypedHour;

  function setRunning(running) {
    clock.setRunning(running);
    $('time-toggle').setAttribute('aria-pressed', running);
    $('time-toggle').textContent = running ? '❚❚ Jeda waktu' : '▶ Jalankan waktu';
  }
  $('time-toggle').onclick = () => setRunning(!clock.running);

  const speedSlider = $('speed-slider');
  speedSlider.max = CLOCK_SPEEDS.length - 1;
  speedSlider.value = DEFAULT_SPEED_INDEX;
  function applySpeed() {
    const index = Number(speedSlider.value);
    clock.setSpeedIndex(index);
    $('speed-label').textContent = describeSpeed(CLOCK_SPEEDS[index]);
  }
  speedSlider.oninput = applySpeed;
  applySpeed();
  renderSchedule();

  return {
    /** Memperbarui tampilan (penggeser, teks jam, preset aktif) agar sesuai dengan jam sekarang. */
    renderHour(hour) {
      $('time-slider').value = hour;
      // Jangan menimpa teks yang sedang diketik pengguna.
      if (document.activeElement !== timeInput) timeInput.value = formatHour(hour);
      highlightPreset(hour);
    },
    renderSchedule,
    syncToRealTime,
  };
}
