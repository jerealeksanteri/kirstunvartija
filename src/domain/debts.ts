/** Cases of debt collection, as the treasurer saved them. */

export type ContactType = 'reminder' | 'collection' | 'other';

export interface DebtContact {
  readonly date: string;
  readonly type: ContactType;
}

export interface Debt {
  readonly id: string;
  readonly eventId: string;
  readonly registrantId: string;
  readonly name: string;
  readonly email: string;
  readonly amountCents: number;
  readonly note: string;
  readonly created: string;
  /** Oldest first. */
  readonly contacts: readonly DebtContact[];
}
