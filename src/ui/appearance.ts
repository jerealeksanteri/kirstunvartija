import { accentById } from '../domain/accents';
import { loadMode, storeMode, type ThemeMode } from '../services/storage';

const root = document.documentElement;

/** Applies an accent pack: CSS derives every accent shade from these two values. */
export function applyAccent(id: string): void {
  const a = accentById(id);
  root.style.setProperty('--accent-l', a.light);
  root.style.setProperty('--accent-d', a.dark);
  setFavicon(a.light);
}

function applyMode(mode: ThemeMode): void {
  if (mode === 'auto') root.removeAttribute('data-theme');
  else root.dataset.theme = mode;
}

/** Tab icon: the link mark on the accent colour. */
function setFavicon(color: string): void {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${color}"/>` +
    `<g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" transform="translate(4 4)">` +
    `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></g></svg>`;
  const link = document.getElementById('favicon') as HTMLLinkElement | null;
  if (link) link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Wires the light/dark switch in the top bar and restores this device's choice. */
export function initModeSwitch(fieldset: HTMLFieldSetElement): void {
  const mode = loadMode();
  applyMode(mode);
  const radio = fieldset.querySelector<HTMLInputElement>(`input[value="${mode}"]`);
  if (radio) radio.checked = true;
  fieldset.addEventListener('change', (e) => {
    const value = (e.target as HTMLInputElement).value as ThemeMode;
    applyMode(value);
    storeMode(value);
  });
}
