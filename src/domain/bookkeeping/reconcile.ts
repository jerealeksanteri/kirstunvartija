/**
 * Matches the MobilePay rows of a bank statement to report settlements by reference, and sums the matched
 * settlements per sales point. Each row goes to the previous year when its own booking date falls in an earlier
 * year than the OP booking date of its settlement.
 */
import { formatDate } from '../format';
import { isReference, normaliseReference } from '../reference';
import type { SalesPoint } from '../settings';
import type { ReportRow, ReportRowType } from './report';
import { referenceKey, type BookkeepingSettings } from './settings';
import type { Ledger, Period } from './settlements';
import type { Statement, StatementRow } from './statement';
import { formatCents } from './values';

export type MatchStatus = 'ok' | 'difference' | 'check' | 'missing' | 'incomplete';

export interface Match {
  readonly row: StatementRow;
  readonly period: Period | null;
  readonly status: MatchStatus;
  /** row.amountCents − period.payoutCents; 0 when missing. */
  readonly differenceCents: number;
  /** Finnish notes: the reason for missing / difference / check, top-ups and unknown types. */
  readonly notes: readonly string[];
  /** The Finnish message that blocks downloads: the incomplete notice, the missing note or the difference/check note; null when ok. */
  readonly reason: string | null;
}

export interface Totals {
  readonly sale: number;
  readonly refund: number;
  readonly fees: number;
  /** Top-ups, credit notes, corrections and unknown types by raw type name; only non-zero. */
  readonly other: readonly { readonly type: string; readonly cents: number }[];
  readonly net: number;
}

export interface VoucherLine {
  /** 'Pankki' | 'Netto (siirtosaamisia vastaan)' | 'MobilePay-palkkiot' | 'Myynti, viite <ref>' | 'Myynti ilman viitettä' | 'Myynti' | raw type name. */
  readonly label: string;
  /** Extra context for the line, e.g. a refund's message; free text, so the UI hides it from print. */
  readonly detail?: string;
  /** The bank line of the voucher: the settlements' net. */
  readonly bank?: true;
  /** Cents, both ≥ 0, one of them 0. */
  readonly debit: number;
  readonly credit: number;
  /** The UI shows "valitse tili Kitsaassa". */
  readonly chooseAccount: boolean;
  readonly needsAction: string | null;
}

export interface SalesPointTotals {
  readonly salesPoint: string;
  readonly name: string;
  readonly settlements: number;
  readonly totals: Totals;
  /** Sales by vakioviite, sorted by reference; null when no sale has a valid reference. */
  readonly references: readonly { readonly reference: string; readonly saleCents: number; readonly count: number }[] | null;
  readonly noReference: {
    readonly saleCents: number;
    readonly count: number;
    readonly items: readonly { readonly date: string; readonly cents: number; readonly message: string }[];
  };
  /** Refund rows as they are (negative cents), with the payer's message so each can be traced to its event. */
  readonly refunds: readonly { readonly date: string; readonly cents: number; readonly message: string }[];
  readonly voucher: readonly VoucherLine[];
}

export interface Reconciliation {
  readonly matches: readonly Match[];
  readonly current: readonly SalesPointTotals[];
  readonly previousYear: readonly SalesPointTotals[];
  /** Complete payout periods that match no statement row. */
  readonly notOnStatement: readonly Period[];
  /** Open periods with rows dated inside the statement range. */
  readonly unpaid: readonly Period[];
  readonly suspects: readonly StatementRow[];
  readonly ledgerErrors: readonly string[];
  readonly counts: { readonly ok: number; readonly difference: number; readonly check: number; readonly missing: number; readonly incomplete: number };
  /** One per incomplete settlement on the statement. */
  readonly incompleteNotices: readonly string[];
  readonly needsAction: readonly { readonly salesPoint: string; readonly rawType: string; readonly count: number; readonly cents: number }[];
}

export const UNKNOWN_TYPE_ACTION = 'Tuntematon rivityyppi – selvitä, mitä se on, ennen kuin kirjaat.';

const euros = (cents: number) => `${formatCents(cents)} €`;
const byNumber = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
const year = (iso: string) => iso.slice(0, 4);
const rowsNet = (p: Period) => p.rows.reduce((sum, r) => (r.type === 'payout' ? sum : sum + r.amountCents), 0);
const isIncomplete = (p: Period) => p.issues.includes('incomplete-start');

/* ------------------------------------------------------------------ Match */

/** "Name (12345)" when the sales point's name is known, otherwise just the number. */
type SalesPointLabel = (salesPoint: string) => string;

function matchRow(row: StatementRow, period: Period | null, label: SalesPointLabel): Match {
  const sp = label(row.salesPoint ?? '');
  const date = formatDate(row.settlementDate);
  if (!period) {
    const note =
      `Tiliotteella on myyntipaikan ${sp} tilitys ${date}, jota ei löydy raporteista. ` +
      `Lataa myyntipaikan ${sp} raportti, joka kattaa tämän päivän.`;
    return { row, period: null, status: 'missing', differenceCents: 0, notes: [note], reason: note };
  }
  const differenceCents = row.amountCents - (period.payoutCents ?? 0);
  if (isIncomplete(period)) {
    return { row, period, status: 'incomplete', differenceCents, notes: [], reason: incompleteNotice(row, label) };
  }

  const sumNote = (reportCents: number) =>
    `Myyntipaikan ${sp} tilityksen ${date} summa raportissa (${euros(reportCents)}) ei vastaa tiliotetta ` +
    `(${euros(row.amountCents)}). Selvitä ero ennen latausta.`;
  const notes: string[] = [];
  let status: MatchStatus = 'ok';
  let reason: string | null = null;
  if (differenceCents !== 0) {
    status = 'difference';
    reason = sumNote(period.payoutCents ?? 0);
  } else if (period.issues.includes('sum-mismatch')) {
    // The payout equals the statement here, so the rows' own sum is the figure that disagrees.
    status = 'check';
    reason = sumNote(rowsNet(period));
  }
  if (reason !== null) notes.push(reason);
  if (period.sums.topUp !== 0) {
    notes.push(
      `Saldo oli negatiivinen, ja MobilePay laskuttaa ${euros(Math.abs(period.sums.topUp))} erikseen. ` +
        'Kirjaa lasku sen maksun yhteydessä.',
    );
  }
  for (const u of period.unknownTypes) {
    notes.push(`Tilityksessä on tuntematon rivityyppi ${u.rawType} (${u.count} kpl, ${euros(u.cents)}).`);
  }
  return { row, period, status, differenceCents, notes, reason };
}

const incompleteNotice = (row: StatementRow, label: SalesPointLabel) =>
  `Myyntipaikan ${label(row.salesPoint ?? '')} raportti alkaa kesken tilitysjakson, joten tilitykseltä ` +
  `${formatDate(row.settlementDate)} puuttuu rivejä. Puhdistettua tiliotetta ja tositerivejä ei voi ladata, ` +
  'ennen kuin lataat raportin, joka alkaa aikaisemmasta päivästä.';

/* ----------------------------------------------------------------- Totals */

/** Running sums of one sales point in one bucket. */
interface Acc {
  readonly salesPoint: string;
  readonly name: string;
  readonly periods: Set<Period>;
  sale: number;
  refund: number;
  fees: number;
  net: number;
  /** Top-ups, credit notes, corrections and unknown types by raw type name. */
  readonly items: Map<string, { type: ReportRowType; cents: number }>;
  readonly references: Map<string, { saleCents: number; count: number }>;
  readonly noReference: { saleCents: number; count: number; items: { date: string; cents: number; message: string }[] };
  /** Each refund separately: it usually returns one event's ticket and is booked like that event's sale. */
  readonly refunds: { date: string; cents: number; message: string; rawType: string }[];
}

function newAcc(salesPoint: string, name: string): Acc {
  return {
    salesPoint, name, periods: new Set(), sale: 0, refund: 0, fees: 0, net: 0,
    items: new Map(), references: new Map(), noReference: { saleCents: 0, count: 0, items: [] }, refunds: [],
  };
}

function addRow(acc: Acc, period: Period, r: ReportRow): void {
  acc.periods.add(period);
  acc.net += r.amountCents;
  if (r.type === 'sale') {
    acc.sale += r.amountCents;
    if (isReference(r.message)) {
      const key = normaliseReference(r.message);
      const ref = acc.references.get(key) ?? { saleCents: 0, count: 0 };
      ref.saleCents += r.amountCents;
      ref.count++;
      acc.references.set(key, ref);
    } else {
      acc.noReference.saleCents += r.amountCents;
      acc.noReference.count++;
      acc.noReference.items.push({ date: r.bookingDate, cents: r.amountCents, message: r.message });
    }
    return;
  }
  if (r.type === 'fees') {
    acc.fees += r.amountCents;
    return;
  }
  if (r.type === 'refund') {
    acc.refund += r.amountCents;
    acc.refunds.push({ date: r.bookingDate, cents: r.amountCents, message: r.message, rawType: r.rawType });
    return;
  }
  const item = acc.items.get(r.rawType) ?? { type: r.type, cents: 0 };
  item.cents += r.amountCents;
  acc.items.set(r.rawType, item);
}

function buildVoucher(acc: Acc, bankLabel: string): VoucherLine[] {
  const lines: VoucherLine[] = [];
  /** `signed` is debit − credit. */
  const add = (
    label: string, signed: number, chooseAccount = false, needsAction: string | null = null, detail = '', bank = false,
  ) => {
    if (signed === 0) return;
    lines.push({
      label, ...(detail ? { detail } : {}), ...(bank ? { bank } : {}),
      debit: signed > 0 ? signed : 0, credit: signed < 0 ? -signed : 0, chooseAccount, needsAction,
    });
  };
  add(bankLabel, acc.net, false, null, '', true);
  add('MobilePay-palkkiot', -acc.fees);
  if (acc.references.size) {
    for (const [reference, r] of sortedReferences(acc)) add(`Myynti, viite ${reference}`, -r.saleCents);
    add('Myynti ilman viitettä', -acc.noReference.saleCents);
  } else {
    add('Myynti', -acc.sale);
  }
  for (const r of acc.refunds) add(`${r.rawType} ${formatDate(r.date)}`, -r.cents, true, null, r.message);
  for (const [rawType, item] of acc.items) {
    add(rawType, -item.cents, true, item.type === 'unknown' ? UNKNOWN_TYPE_ACTION : null);
  }
  return lines;
}

const sortedReferences = (acc: Acc) => [...acc.references].sort(([a], [b]) => byNumber(a, b));

function finish(acc: Acc, bankLabel: string): SalesPointTotals {
  return {
    salesPoint: acc.salesPoint,
    name: acc.name,
    settlements: acc.periods.size,
    totals: {
      sale: acc.sale,
      refund: acc.refund,
      fees: acc.fees,
      other: [...acc.items]
        .filter(([, i]) => i.cents !== 0)
        .map(([type, i]) => ({ type, cents: i.cents })),
      net: acc.net,
    },
    references: acc.references.size
      ? sortedReferences(acc).map(([reference, r]) => ({ reference, saleCents: r.saleCents, count: r.count }))
      : null,
    noReference: acc.noReference,
    refunds: acc.refunds.map(({ date, cents, message }) => ({ date, cents, message })),
    voucher: buildVoucher(acc, bankLabel),
  };
}

const finishAll = (accs: Map<string, Acc>, bankLabel: string): SalesPointTotals[] =>
  [...accs.values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'fi') || byNumber(a.salesPoint, b.salesPoint))
    .map((acc) => finish(acc, bankLabel));

/* -------------------------------------------------------------- Reconcile */

export function reconcile(
  statement: Statement,
  ledgers: readonly Ledger[],
  salesPoints: readonly SalesPoint[],
  s: BookkeepingSettings,
): Reconciliation {
  const periods = ledgers.flatMap((l) => (l.ok ? l.periods : []));
  const byKey = new Map<string, Period>();
  for (const p of periods) {
    const key = p.payoutReference === null ? '' : referenceKey(p.payoutReference, s);
    if (key && !byKey.has(key)) byKey.set(key, p);
  }

  // A name is known from the Link Generator settings or from any report of that sales point (even a failed one).
  const knownName = (salesPoint: string) =>
    salesPoints.find((sp) => sp.number.replace(/^0+/, '') === salesPoint)?.label ||
    ledgers.find((l) => l.salesPoint === salesPoint)?.salesPointName ||
    '';
  const label: SalesPointLabel = (salesPoint) => {
    const name = knownName(salesPoint);
    return name && name !== salesPoint ? `${name} (${salesPoint})` : salesPoint;
  };

  const matches = statement.rows
    .filter((r) => r.kind === 'mobilepay')
    .sort((a, b) => a.bookingDate.localeCompare(b.bookingDate) || byNumber(a.salesPoint ?? '', b.salesPoint ?? ''))
    .map((row) => matchRow(row, byKey.get(row.referenceKey) ?? null, label));

  const nameOf = (p: Period) =>
    salesPoints.find((sp) => sp.number.replace(/^0+/, '') === p.salesPoint)?.label || p.salesPointName;
  const current = new Map<string, Acc>();
  const previous = new Map<string, Acc>();
  const counted = new Set<Period>();
  const needsAction = new Map<string, { salesPoint: string; rawType: string; count: number; cents: number }>();
  for (const m of matches) {
    const p = m.period;
    if (!p || m.status === 'incomplete' || counted.has(p)) continue;
    counted.add(p);
    for (const r of p.rows) {
      if (r.type === 'payout') continue;
      const bucket = year(r.bookingDate) < year(m.row.bookingDate) ? previous : current;
      let acc = bucket.get(p.salesPoint);
      if (!acc) bucket.set(p.salesPoint, (acc = newAcc(p.salesPoint, nameOf(p))));
      addRow(acc, p, r);
    }
    for (const u of p.unknownTypes) {
      const key = `${p.salesPoint}\u001f${u.rawType}`;
      const n = needsAction.get(key) ?? { salesPoint: p.salesPoint, rawType: u.rawType, count: 0, cents: 0 };
      n.count += u.count;
      n.cents += u.cents;
      needsAction.set(key, n);
    }
  }

  const byDate = (a: Period, b: Period) => a.lastDate.localeCompare(b.lastDate) || byNumber(a.salesPoint, b.salesPoint);
  const onStatement = new Set(statement.rows.map((r) => r.referenceKey).filter(Boolean));
  const notOnStatement = periods
    .filter((p) => p.end === 'payout' && !isIncomplete(p) && !onStatement.has(referenceKey(p.payoutReference ?? '', s)))
    .sort(byDate);
  const unpaid = periods
    .filter((p) => p.end === 'open' && p.rows.some((r) => r.bookingDate >= statement.from && r.bookingDate <= statement.to))
    .sort(byDate);

  const counts = { ok: 0, difference: 0, check: 0, missing: 0, incomplete: 0 };
  for (const m of matches) counts[m.status]++;

  return {
    matches,
    current: finishAll(current, 'Pankki'),
    previousYear: finishAll(previous, 'Netto (siirtosaamisia vastaan)'),
    notOnStatement,
    unpaid,
    suspects: statement.rows.filter((r) => r.kind === 'suspect'),
    ledgerErrors: ledgers.flatMap((l) => (l.ok ? [] : [l.error])),
    counts,
    incompleteNotices: matches.filter((m) => m.status === 'incomplete').map((m) => incompleteNotice(m.row, label)),
    needsAction: [...needsAction.values()].sort(
      (a, b) => byNumber(a.salesPoint, b.salesPoint) || a.rawType.localeCompare(b.rawType, 'fi'),
    ),
  };
}
