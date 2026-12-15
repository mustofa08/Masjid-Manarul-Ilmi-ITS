// Tiga panel (pengaturan, sudut kamera, penjelasan) yang dibuka/ditutup lewat tombol menu.
// Pilihan diingat di browser; bila belum ada, bawaannya menyesuaikan lebar layar.
import { $, $$ } from './dom.js';
import { storage } from '../services/storage.js';
import { requestRender } from '../core/render-loop.js';
import { showToast } from './toast.js';

const PANELS = {
  settings: { panel: 'settings-panel', button: 'btn-settings' },
  views: { panel: 'camera-picker', button: 'btn-views' },
  info: { panel: 'info-frame', button: 'btn-info' },
};

const BREAKPOINT_PHONE = 720;
const BREAKPOINT_WIDE = 1100;
const SHORT_SCREEN_HEIGHT = 900;
const INSET = 16; // jarak panel ke tepi layar

export function initPanels() {
  const isPhone = window.matchMedia(`(max-width: ${BREAKPOINT_PHONE}px)`);

  // Panel kiri dan kanan dibatasi tingginya agar berhenti di atas panel sudut kamera (lihat --bottom-inset di CSS).
  function updateBottomInset() {
    const bar = $(PANELS.views.panel);
    document.documentElement.style.setProperty('--bottom-inset', bar.hidden ? `${INSET}px` : `${bar.offsetHeight + INSET}px`);
  }
  new ResizeObserver(updateBottomInset).observe($(PANELS.views.panel));

  function show(name, visible, { persist = true } = {}) {
    const { panel, button } = PANELS[name];
    $(panel).hidden = !visible;
    $(button).setAttribute('aria-pressed', visible);
    if (persist) storage.set(`panel.${name}`, visible);

    // Di ponsel, pengaturan dan penjelasan tidak tampil bersamaan.
    if (visible && isPhone.matches && name !== 'views') {
      show(name === 'settings' ? 'info' : 'settings', false, { persist: false });
    }
    updateBottomInset();
    requestRender();
  }

  const toggle = (name) => show(name, $(PANELS[name].panel).hidden);

  for (const name of Object.keys(PANELS)) $(PANELS[name].button).onclick = () => toggle(name);
  $$('[data-close]').forEach((button) => { button.onclick = () => show(button.dataset.close, false); });

  // Di layar pendek, bagian suara dilipat dulu agar pengaturan tidak terlalu panjang.
  if (window.innerHeight < SHORT_SCREEN_HEIGHT) $('settings-panel').querySelector('details[data-section="adhan"]').open = false;

  const initial = {
    views: true,
    info: window.innerWidth > BREAKPOINT_PHONE,
    settings: window.innerWidth >= BREAKPOINT_WIDE,
  };
  for (const name of Object.keys(PANELS)) show(name, storage.getBoolean(`panel.${name}`, initial[name]), { persist: false });

  /** Layar bersih: semua menu disembunyikan untuk melihat model atau mengambil gambar. */
  function toggleCleanScreen() {
    const clean = document.body.classList.toggle('clean-screen');
    if (clean) showToast('Tekan H untuk menampilkan menu lagi');
  }

  return { toggle, toggleCleanScreen };
}
