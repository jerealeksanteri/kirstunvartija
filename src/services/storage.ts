import { STORAGE_KEYS } from '../config';
import { isSameLink, normaliseSavedLink, type SavedLink } from '../domain/saved-link';
import { emptyState, parseState, type TaxmanState } from '../domain/taxman/store';
import { newId, parseSettings, validateSettings, type Settings } from '../domain/settings';

/**
 * localStorage can be missing or throw (private mode, blocked site data),
 * so every access is guarded and falls back to a default.
 */
export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

/** True when the value was stored; false when storage is unavailable (the app keeps working for this session). */
export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------- Settings */

/** Stored settings, or null on first launch (or if the stored data is unusable). */
export function loadSettings(): Settings | null {
  const draft = parseSettings(readJson<unknown>(STORAGE_KEYS.settings, null));
  return draft ? validateSettings(draft).settings : null;
}

export function storeSettings(s: Settings): void {
  writeJson(STORAGE_KEYS.settings, s);
}

/* ------------------------------------------------------------ Light / dark */

export type ThemeMode = 'auto' | 'light' | 'dark';
const MODES: readonly ThemeMode[] = ['auto', 'light', 'dark'];

/** A per-device viewing preference, so it is not part of the exported settings. */
export function loadMode(): ThemeMode {
  const v = readJson<string>(STORAGE_KEYS.mode, 'auto');
  return (MODES as readonly string[]).includes(v) ? (v as ThemeMode) : 'auto';
}

export function storeMode(mode: ThemeMode): void {
  writeJson(STORAGE_KEYS.mode, mode);
}

/* ------------------------------------------------------------- Saved links */

export type { SavedLink };
export { isSameLink };

export function loadSavedLinks(): SavedLink[] {
  const raw = readJson<unknown>(STORAGE_KEYS.saved, []);
  if (!Array.isArray(raw)) return [];
  const items = raw.map((x) => normaliseSavedLink(x, newId)).filter((x): x is NonNullable<typeof x> => x !== null);
  const links = items.map((x) => x.link);
  if (items.some((x) => x.migrated)) storeSavedLinks(links);
  return links;
}

export function storeSavedLinks(list: readonly SavedLink[]): void {
  writeJson(STORAGE_KEYS.saved, list);
}

/* --------------------------------------------------------------- Maksuvalvonta */

export function loadTaxmanState(): TaxmanState {
  try {
    return parseState(readJson<unknown>(STORAGE_KEYS.taxman, null));
  } catch {
    return emptyState();
  }
}

/** False when the state could not be stored; the UI then says so. */
export function storeTaxmanState(s: TaxmanState): boolean {
  return writeJson(STORAGE_KEYS.taxman, s);
}
