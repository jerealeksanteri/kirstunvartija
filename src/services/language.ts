/** Which language to start in. The choice is this computer's own, and it is needed before the database is open. */

import { STORAGE_KEYS } from '../config';
import type { Language } from '../texts';

const LANGUAGES: readonly Language[] = ['fi', 'en'];

/** The stored choice; null when there is none, or it is not a language that the app has. */
function storedLanguage(storage: Storage): Language | null {
  try {
    const v: unknown = JSON.parse(storage.getItem(STORAGE_KEYS.language) ?? 'null');
    return LANGUAGES.find((l) => l === v) ?? null;
  } catch {
    return null;
  }
}

/** Every key but the language's own is from an earlier use of the app, when it was only in Finnish. */
function usedBefore(storage: Storage): boolean {
  const { language: _, ...others } = STORAGE_KEYS;
  return Object.values(others).some((key) => storage.getItem(key) !== null);
}

/**
 * The stored choice, or the one inferred now. That is stored at once: the first start leaves keys of its own, and the
 * second one would take them for an earlier use. `storage` is a function, because reading window.localStorage can throw.
 */
export function startLanguage(storage: () => Storage, system: string): Language {
  const ofSystem: Language = /^fi(-|$)/i.test(system) ? 'fi' : 'en';
  try {
    const s = storage();
    const stored = storedLanguage(s);
    if (stored) return stored;
    const inferred = usedBefore(s) ? 'fi' : ofSystem;
    storeLanguage(storage, inferred);
    return inferred;
  } catch {
    return ofSystem;
  }
}

/** False when the choice could not be written: the next start would not know of it. */
export function storeLanguage(storage: () => Storage, next: Language): boolean {
  try {
    storage().setItem(STORAGE_KEYS.language, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}
