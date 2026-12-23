/**
 * Every user-visible text, in Finnish and in English. `texts` is the chosen language's texts: a live binding, so read
 * it when a text is used, never at module level.
 */
import { en } from './en';
import { fi } from './fi';

export type Language = 'fi' | 'en';
export type Texts = typeof fi;

const all: Record<Language, Texts> = { fi, en };

export let language: Language = 'fi';
export let texts: Texts = fi;

export function setLanguage(next: Language): void {
  language = next;
  texts = all[next];
}
