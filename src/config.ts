/**
 * App-level constants. Organisation details, sales points, accent colour and the
 * payment-instruction template are user settings (see domain/settings.ts),
 * entered on first launch and editable under "Asetukset".
 */

import { texts } from './texts';

export const APP_NAME = 'Kirstunvartija';

export const MOBILEPAY_LINK_BASE = 'https://mobilepay.fi/Yrityksille/Maksulinkki/maksulinkki-vastaus';

/** The user guide on the web, in the chosen language, at the section on a damaged or missing database, for when the app cannot show its own. */
export function guideUrl(): string {
  const { guideFile, guideSection } = texts.start;
  return `https://github.com/jerealeksanteri/kirstunvartija/blob/main/docs/${guideFile}#${guideSection}`;
}

/** Select value used for "enter another number". */
export const OTHER_SALES_POINT = 'other';

/**
 * localStorage keys. The data itself is in the database: only the light/dark mode, the language and the marker are still
 * written here, and the old settings, links and decisions are read once, for the move (services/legacy.ts). Any key but
 * the language's own tells that the app has been used on this computer (services/language.ts).
 */
export const STORAGE_KEYS = {
  settings: 'mph-settings-v1',
  saved: 'mph-saved-links-v1',
  mode: 'mph-mode',
  language: 'mph-lang',
  taxman: 'mph-taxman-v1',
  /** Written once this computer has had a finished database, so that a lost file is not taken for a first launch. */
  database: 'mph-database-v1',
} as const;

/** The app version, read from package.json at build time. */
export { version as APP_VERSION } from '../package.json';
