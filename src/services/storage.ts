import { STORAGE_KEYS } from '../config';

/** What the display needs before the database is open. localStorage can be missing or throw, so every access is guarded. */

export type ThemeMode = 'auto' | 'light' | 'dark';
const MODES: readonly ThemeMode[] = ['auto', 'light', 'dark'];

/** A per-device viewing preference, so it is not part of the exported settings. */
export function loadMode(): ThemeMode {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.mode) ?? 'null');
    return MODES.find((mode) => mode === v) ?? 'auto';
  } catch {
    return 'auto';
  }
}

export function storeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.mode, JSON.stringify(mode));
  } catch {
    // The choice still holds until the app is closed.
  }
}
