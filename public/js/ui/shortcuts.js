// Pintasan keyboard: 1-9 dan 0 = sudut kamera; P pengaturan, C sudut kamera, I penjelasan, R putar otomatis, H layar bersih.

/**
 * @param {Object} options
 * @param {ReturnType<typeof import('../core/camera-director.js').createCameraDirector>} options.director
 * @param {ReturnType<typeof import('./panels.js').initPanels>} options.panels
 * @param {ReturnType<typeof import('./auto-rotate-controls.js').initAutoRotateControls>} options.autoRotate
 */
export function initShortcuts({ director, panels, autoRotate }) {
  const actions = {
    p: () => panels.toggle('settings'),
    c: () => panels.toggle('views'),
    i: () => panels.toggle('info'),
    r: () => autoRotate.toggle(),
    h: () => panels.toggleCleanScreen(),
  };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target instanceof HTMLInputElement && event.target.type === 'text') return; // sedang mengetik

    const viewIndex = event.key === '0' ? 9 : Number(event.key) - 1; // tombol 0 = sudut ke-10
    if (director.views[viewIndex]) {
      director.select(viewIndex);
      return;
    }
    actions[event.key.toLowerCase()]?.();
  });
}
