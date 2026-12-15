// Pilihan sudut kamera (tombol Luar/Dalam) dan panel Penjelasan yang mengikutinya.
import { $, $$ } from './dom.js';

const GROUP_CONTAINERS = { outdoor: 'views-outdoor', indoor: 'views-indoor' };

function openTab(name) {
  $$('.tabs button').forEach((button) => button.classList.toggle('active', button.dataset.tab === name));
  $('tab-view').hidden = name !== 'view';
  $('tab-about').hidden = name !== 'about';
}

/** @param {{ director: ReturnType<typeof import('../core/camera-director.js').createCameraDirector> }} options */
export function initCameraPicker({ director }) {
  director.views.forEach((view, index) => {
    const button = Object.assign(document.createElement('button'), {
      textContent: view.name,
      title: index < 10 ? `Tombol ${(index + 1) % 10}` : '',
    });
    button.dataset.index = index;
    button.onclick = () => director.select(index);
    $(GROUP_CONTAINERS[view.group]).append(button);
  });

  $$('.tabs button').forEach((button) => { button.onclick = () => openTab(button.dataset.tab); });

  director.onSelect((view, index) => {
    $('info-title').textContent = view.title;
    $('info-body').textContent = view.description;
    $$('.view-chips button').forEach((button) => button.classList.toggle('active', Number(button.dataset.index) === index));
    openTab('view');
  });
}
