// Pemberitahuan singkat di bawah layar.
import { $ } from './dom.js';

const DURATION_MS = 2600;
let timer;

export function showToast(text) {
  const toast = $('toast');
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.hidden = true; }, DURATION_MS);
}
