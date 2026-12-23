/**
 * App-level constants. Organisation details, sales points, accent colour and the
 * payment-instruction template are user settings (see domain/settings.ts),
 * entered on first launch and editable under "Asetukset".
 */

export const APP_NAME = 'Kirstunvartija';

export const MOBILEPAY_LINK_BASE = 'https://mobilepay.fi/Yrityksille/Maksulinkki/maksulinkki-vastaus';

/** Select value used for "enter another number". */
export const OTHER_SALES_POINT = 'other';

/** localStorage keys. Everything stays in this browser only. */
export const STORAGE_KEYS = {
  settings: 'mph-settings-v1',
  saved: 'mph-saved-links-v1',
  mode: 'mph-mode',
  taxman: 'mph-taxman-v1',
  /** Written once this computer has had a finished database, so that a lost file is not taken for a first launch. */
  database: 'mph-database-v1',
} as const;

/** The app version, read from package.json at build time. */
export { version as APP_VERSION } from '../package.json';
