/** The texts the copy buttons of a Taxman result card put on the clipboard. */
import type { Organisation, Settings } from '../../domain/settings';
import type { EventResult, RegistrantResult, RegistrantStatus } from '../../domain/taxman/match';
import { bccLine, eventMessageValues, personMessageValues, renderMessage, unregisteredTsv, withoutEmail } from '../../domain/taxman/messages';
import { DEFAULT_COLLECTION, DEFAULT_REMINDER } from '../../domain/taxman/settings';

export interface MessageTemplates {
  readonly reminder: string;
  readonly collection: string;
  readonly org: Organisation;
}

/** The treasurer's own templates, or the default ones. */
export function messageTemplates(s: Settings): MessageTemplates {
  return {
    reminder: s.taxman.reminderTemplate ?? DEFAULT_REMINDER,
    collection: s.taxman.collectionTemplate ?? DEFAULT_COLLECTION,
    org: s.organisation,
  };
}

const withStatus = (r: EventResult, status: RegistrantStatus): RegistrantResult[] => r.registrants.filter((x) => x.status === status);

export const unpaidResults = (r: EventResult): RegistrantResult[] => withStatus(r, 'unpaid');
export const shortResults = (r: EventResult): RegistrantResult[] => withStatus(r, 'short');

const bcc = (list: readonly RegistrantResult[]) => bccLine(list.map((x) => x.registrant.email));

export const unpaidBcc = (r: EventResult): string => bcc(unpaidResults(r));
export const shortBcc = (r: EventResult): string => bcc(shortResults(r));
export const unpaidWithoutEmail = (r: EventResult): string[] => withoutEmail(unpaidResults(r));
export const shortWithoutEmail = (r: EventResult): string[] => withoutEmail(shortResults(r));
export const unregisteredText = (r: EventResult): string => unregisteredTsv(r.unregistered);

export function eventMessage(r: EventResult, t: MessageTemplates, collection: boolean): string {
  return renderMessage(collection ? t.collection : t.reminder, eventMessageValues(r.event, t.org));
}

export function personMessage(r: EventResult, rr: RegistrantResult, t: MessageTemplates, collection: boolean): string {
  return renderMessage(collection ? t.collection : t.reminder, personMessageValues(r.event, t.org, rr));
}
