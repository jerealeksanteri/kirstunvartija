import { STORAGE_KEYS } from '../config';
import type { Payment } from '../domain/payment';
import { parseSettings, validateSettings, type Settings } from '../domain/settings';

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

export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the app keeps working for this session */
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

export interface SavedLink extends Payment {
  readonly savedAt: number;
}

/** Drops entries that are not well-formed (e.g. edited by hand), filling optional fields. */
function normalise(item: unknown): SavedLink | null {
  if (!item || typeof item !== 'object') return null;
  const o = item as Partial<SavedLink>;
  if (typeof o.url !== 'string' || typeof o.phone !== 'string' || typeof o.amount !== 'number') return null;
  return {
    url: o.url,
    phone: o.phone,
    amount: o.amount,
    reference: o.reference ?? '',
    event: o.event ?? '',
    due: o.due ?? '',
    lock: o.lock ?? o.url.includes('lock=1'),
    savedAt: o.savedAt ?? 0,
  };
}

export function loadSavedLinks(): SavedLink[] {
  const raw = readJson<unknown>(STORAGE_KEYS.saved, []);
  if (!Array.isArray(raw)) return [];
  return raw.map(normalise).filter((x): x is SavedLink => x !== null);
}

export function storeSavedLinks(list: readonly SavedLink[]): void {
  writeJson(STORAGE_KEYS.saved, list);
}

/** Same link for the same event and due date counts as a duplicate. */
export function isSameLink(a: Payment, b: Payment): boolean {
  return a.url === b.url && a.event === b.event && a.due === b.due;
}
