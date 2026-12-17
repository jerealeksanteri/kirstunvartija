/**
 * The Taxman: reads the payment files, builds the registrants of each selected event and matches the payments to
 * them. File contents stay in memory.
 */
import type { InputFile } from '../bookkeeping';
import type { BookkeepingSettings } from '../bookkeeping/settings';
import type { SavedLink } from '../saved-link';
import type { SalesPoint } from '../settings';
import { downloadRange, knownReferences, type TaxEvent } from './events';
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
  /** By reference; missing = no file yet. */
  readonly registrations: Readonly<Record<string, RegistrationInput>>;
  readonly links: readonly SavedLink[];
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
  readonly registrationWarnings: Readonly<Record<string, readonly string[]>>;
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
  const registrationWarnings: Record<string, readonly string[]> = {};

  if (!read.hasStatement && !read.hasReport) {
    return { ...base, notices: [NO_FILE], registrationWarnings, match: null };
  }

  const events = input.selected.map((event) => {
    const reg = input.registrations[event.reference];
    if (!reg) return { event, registrants: null, notReadyReason: NO_REGISTRATIONS };
    if (!reg.table.ok) {
      registrationWarnings[event.reference] = [reg.table.error];
      return { event, registrants: null, notReadyReason: reg.table.error };
    }
    const built = buildRegistrants(reg.table.sheet, reg.mapping, event);
    if (!built.ready) return { event, registrants: null, notReadyReason: built.reason };
    registrationWarnings[event.reference] = built.warnings;
    return { event, registrants: built.registrants, notReadyReason: null };
  });

  const match =
    input.selected.length === 0
      ? null
      : matchEvents({
          events,
          payments: read.payments,
          knownRefs: knownReferences(input.links),
          eventSalesPoint: effectiveSalesPoint(input.taxman, input.salesPoints).value,
          today: input.today,
          decisions: input.state.decisions,
        });

  const notices: string[] = [];
  if (!read.hasStatement) notices.push(NO_STATEMENT);
  if (!read.hasReport) notices.push(NO_REPORT);
  if (read.unknownTypeRows > 0) notices.push(`Raportissa on ${read.unknownTypeRows} riviä tuntematonta tyyppiä, joita ei tarkistettu.`);
  if (match && match.otherEventPayments > 0) notices.push(`${match.otherEventPayments} maksua kuuluu tapahtumiin, joita ei valittu.`);

  return { ...base, notices, registrationWarnings, match };
}
