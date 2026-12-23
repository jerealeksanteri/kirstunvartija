import { texts, type Texts } from '../texts';

/**
 * Accent colour packs. `light` is used on light backgrounds (and in e-mails,
 * which are always white); `dark` on the dark theme. Every `light` value keeps
 * white text at ≥4.5:1, every `dark` value keeps near-black text at ≥4.5:1.
 */
export interface Accent {
  readonly id: keyof Texts['settings']['accents'];
  readonly light: string;
  readonly dark: string;
}

export const ACCENTS: readonly Accent[] = [
  { id: 'sininen', light: '#1d4ed8', dark: '#8aa8ff' },
  { id: 'violetti', light: '#6d28d9', dark: '#b79cff' },
  { id: 'petrooli', light: '#0e7490', dark: '#5fd0e8' },
  { id: 'vihrea', light: '#15803d', dark: '#6fdc95' },
  { id: 'viini', light: '#be123c', dark: '#ff8fa6' },
  { id: 'oranssi', light: '#c2410c', dark: '#ffa070' },
  { id: 'grafiitti', light: '#334155', dark: '#cbd5e1' },
];

export const DEFAULT_ACCENT_ID = 'sininen';

export function accentById(id: string): Accent {
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]!;
}

/** The accent's name in the chosen language. */
export function accentName(id: string): string {
  return texts.settings.accents[accentById(id).id];
}
