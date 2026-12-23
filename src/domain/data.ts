/** Everything the app keeps between runs. */

import type { Catalogue } from './catalogue';
import type { Settings } from './settings';
import { emptyState, type TaxmanState } from './taxman/store';

/** A payment already used by a checked event, without any names. */
export interface UsedPayment {
  readonly paymentId: string;
  readonly eventId: string;
}

export interface AppData extends Catalogue {
  /** Null before the first save. */
  readonly settings: Settings | null;
  readonly taxman: TaxmanState;
  readonly used: readonly UsedPayment[];
}

export function emptyData(): AppData {
  return { settings: null, refs: [], events: [], links: [], taxman: emptyState(), used: [] };
}
