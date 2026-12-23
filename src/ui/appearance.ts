import { accentById } from '../domain/accents';
import { loadMode, storeMode, type ThemeMode } from '../services/storage';
import { appIconUri } from './app-icon';

const root = document.documentElement;

/** Applies an accent pack: CSS derives every accent shade from these two values. */
export function applyAccent(id: string): void {
  const a = accentById(id);
  root.style.setProperty('--accent-l', a.light);
  root.style.setProperty('--accent-d', a.dark);
  setAppIcon(a.light);
}

function applyMode(mode: ThemeMode): void {
  if (mode === 'auto') root.removeAttribute('data-theme');
  else root.dataset.theme = mode;
}

/** The app icon in the top bar and on the tab, on the accent's light shade in both themes. */
function setAppIcon(color: string): void {
  const uri = appIconUri(color);
  const favicon = document.getElementById('favicon') as HTMLLinkElement | null;
  if (favicon) favicon.href = uri;
  const mark = document.getElementById('brand-mark') as HTMLImageElement | null;
  if (mark) mark.src = uri;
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
