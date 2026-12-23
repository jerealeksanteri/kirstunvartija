/** Standard references, events and payment links: what the treasurer keeps from year to year. */

export type EventStatus = 'unchecked' | 'checked';

export interface StandardRef {
  readonly reference: string;
  readonly name: string;
  readonly archived: boolean;
}

export interface EventItem {
  readonly id: string;
  readonly reference: string;
  readonly name: string;
  readonly start: string;
  readonly due: string;
  readonly status: EventStatus;
}

/** At most one of eventId and reference is set. */
export interface LinkItem {
  readonly id: string;
  readonly eventId: string | null;
  readonly reference: string | null;
  readonly label: string;
  readonly due: string;
  readonly url: string;
  readonly phone: string;
  readonly amountCents: number;
  readonly lock: boolean;
  readonly savedAt: number;
}

export interface Catalogue {
  readonly refs: readonly StandardRef[];
  readonly events: readonly EventItem[];
  readonly links: readonly LinkItem[];
}
