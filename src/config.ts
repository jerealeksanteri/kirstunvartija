/**
 * App-level constants. Organisation details, sales points, accent colour and the
 * payment-instruction template are user settings (see domain/settings.ts),
 * entered on first launch and editable under "Asetukset".
 */

export const APP_NAME = 'MobilePay Link Generator';

export const MOBILEPAY_LINK_BASE = 'https://mobilepay.fi/Yrityksille/Maksulinkki/maksulinkki-vastaus';

/** Select value used for "enter another number". */
export const OTHER_SALES_POINT = 'other';

/** localStorage keys. Everything stays in this browser only. */
export const STORAGE_KEYS = {
  settings: 'mplg-settings-v1',
  saved: 'mplg-saved-links-v1',
  mode: 'mplg-mode',
} as const;
