/**
 * Maksuvalvonta: reads the payment files, builds the registrants of each selected event and matches the payments to
 * them. File contents stay in memory.
 */
import type { InputFile } from '../bookkeeping';
import type { BookkeepingSettings } from '../bookkeeping/settings';
import { eventTitle, type EventItem } from '../catalogue';
import type { UsedPayment } from '../data';
import type { SalesPoint } from '../settings';
import { downloadRange, type TaxEvent } from './events';
import type { FormMapping } from './mapping';
import { matchEvents, type MatchResult } from './match';
import { readPaymentFiles, type PaymentFileStatus } from './payments';
import { buildRegistrants } from './registrations';
import { effectiveSalesPoint, type TaxmanSettings } from './settings';
import type { TaxmanState } from './store';
import type { Sheet } from './xlsx';

export interface RegistrationInput {
  readonly fileName: string;
  readonly table: { ok: true; sheet: Sheet } | { ok: false; error: string };
  readonly mapping: FormMapping;
}

export interface TaxmanInput {
  readonly selected: readonly TaxEvent[];
  readonly paymentFiles: readonly InputFile[];
  /** By event id; missing = no file yet. */
  readonly registrations: Readonly<Record<string, RegistrationInput>>;
  /** Every event, also those that are not selected. */
  readonly allEvents: readonly EventItem[];
  /** The references to look for in payments, also those without events. */
  readonly knownRefs: ReadonlySet<string>;
  /** References that also have links without an event. */
  readonly directRefs: ReadonlySet<string>;
  /** The sales points of all links on each reference, direct links included. */
  readonly referencePoints: ReadonlyMap<string, ReadonlySet<string>>;
  /** Payments already used by checked events. */
  readonly used: readonly UsedPayment[];
  readonly state: TaxmanState;
  readonly bookkeeping: BookkeepingSettings;
  readonly taxman: TaxmanSettings;
  readonly salesPoints: readonly SalesPoint[];
  readonly today: string;
}

export interface TaxmanRun {
  readonly range: { from: string; to: string };
  readonly files: readonly PaymentFileStatus[];
  readonly duplicates: number;
  readonly notices: readonly string[];
  /** Null without any usable payment file or selected event. */
  readonly match: MatchResult | null;
}

const NO_FILE = 'Lisää MobilePayn raportti tai OP:n tiliote.';
const NO_STATEMENT =
  'Tilisiirtoja ei tarkistettu, koska OP:n tiliotetta ei ole lisätty. Tilisiirrolla maksaneet näkyvät maksamattomina.';
const NO_REPORT = 'MobilePay-maksuja ei tarkistettu, koska MobilePayn raporttia ei ole lisätty.';
const NO_REGISTRATIONS = 'Lisää tapahtuman ilmoittautumiset.';

export function runTaxman(input: TaxmanInput): TaxmanRun {
  const range = downloadRange(input.selected, input.today);
  const read = readPaymentFiles(input.paymentFiles, input.bookkeeping, input.taxman, range);
  const base = { range, files: read.files, duplicates: read.duplicates };

  if (!read.hasStatement && !read.hasReport) {
    return { ...base, notices: [NO_FILE], match: null };
  }

  const events = input.selected.map((event) => {
    const reg = input.registrations[event.id];
    if (!reg) return { event, registrants: null, notReadyReason: NO_REGISTRATIONS };
    if (!reg.table.ok) return { event, registrants: null, notReadyReason: reg.table.error };
    const built = buildRegistrants(reg.table.sheet, reg.mapping, event);
    if (!built.ready) return { event, registrants: null, notReadyReason: built.reason };
    return { event, registrants: built.registrants, notReadyReason: null };
  });

  const match =
    input.selected.length === 0
      ? null
      : matchEvents({
          events,
          allEvents: input.allEvents,
          payments: read.payments,
          knownRefs: input.knownRefs,
          directRefs: input.directRefs,
          referencePoints: input.referencePoints,
          used: input.used,
          eventSalesPoint: effectiveSalesPoint(input.taxman, input.salesPoints).value,
          today: input.today,
          decisions: input.state.decisions,
        });

  const notices: string[] = [];
  if (!read.hasStatement) notices.push(NO_STATEMENT);
  if (!read.hasReport) notices.push(NO_REPORT);
  if (read.unknownTypeRows > 0) notices.push(`Raportissa on ${read.unknownTypeRows} riviä tuntematonta tyyppiä, joita ei tarkistettu.`);
  if (match && match.otherEventPayments > 0) {
    notices.push(`${match.otherEventPayments} maksua kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu.`);
  }
  if (match && match.notReadyPayments > 0) {
    notices.push(`${match.notReadyPayments} maksua kuuluu valittuihin tapahtumiin, joiden ilmoittautumiset puuttuvat tai ovat kesken.`);
  }
  if (match && match.used.count > 0) {
    const names = match.used.eventIds.flatMap((id) => input.allEvents.filter((e) => e.id === id)).map((e) => eventTitle(e, input.allEvents));
    notices.push(`${match.used.count} maksua on jo käytetty tarkistetuissa tapahtumissa: ${names.join(', ')}.`);
  }

  return { ...base, notices, match };
}
