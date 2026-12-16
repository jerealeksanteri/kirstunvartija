/** Test fixtures: build OP statements and MobilePay reports (with a consistent saldo chain) as bytes. Fake data only. */
export interface OpRow {
  date: string;
  amount: string;
  ref?: string;
  payer?: string;
  explanation?: string;
  message?: string;
}

const MP_COLUMNS = [
  ['salesPointName', 'Myyntipaikka'],
  ['shortNumber', 'MSN/MobilePay-lyhytnumero'],
  ['country', 'Maa'],
  ['method', 'Maksuratkaisu'],
  ['time', 'Aika'],
  ['bookingDate', 'Kirjauspäivä'],
  ['type', 'Tyyppi'],
  ['amount', 'Summa'],
  ['balance', 'Saldo'],
  ['fee', 'Palkkio'],
  ['net', 'Nettosumma'],
  ['currency', 'Valuutta'],
  ['name', 'Asiakkaan nimi'],
  ['phone', 'Asiakkaan puhelinnumero'],
  ['message', 'Viesti'],
  ['category', 'Kategoria'],
  ['pspRef', 'PSP-viite'],
  ['payoutRef', 'Tilaustunnus/Viite'],
  ['payoutNumber', 'Maksunumero'],
  ['payoutAccount', 'Maksutili'],
  ['plannedDate', 'Suunniteltu maksupäivä'],
] as const;

export type MpRow = { [K in (typeof MP_COLUMNS)[number][0]]?: string };

export interface LedgerDay {
  date: string;
  sales: { cents: number; message?: string }[];
  /** Refund amounts in cents (positive numbers; written as negative rows). */
  refunds?: number[];
  extra?: { type: string; cents: number }[];
}

const OP_HEADER = [
  'Kirjauspäivä',
  'Arvopäivä',
  'Määrä EUROA',
  'Laji',
  'Selitys',
  'Saaja/Maksaja',
  'Saajan tilinumero ja pankin BIC',
  'Viite',
  'Viesti',
  'Arkistointitunnus',
];

function toBytes(text: string, encoding: 'utf-8' | 'windows-1252'): Uint8Array {
  if (encoding === 'utf-8') return new TextEncoder().encode(text);
  // Latin-1 characters coincide with Windows-1252 bytes; the fixtures use nothing outside it.
  return Uint8Array.from(text, (ch) => (ch.charCodeAt(0) <= 0xff ? ch.charCodeAt(0) : 0x3f));
}

/** An OP statement: ten `;`-separated columns, header first. */
export function opCsv(
  rows: OpRow[],
  opts: { eol?: '\n' | '\r\n'; encoding?: 'utf-8' | 'windows-1252'; trailingEol?: boolean } = {},
): Uint8Array {
  const eol = opts.eol ?? '\n';
  const lines = rows.map((r, i) =>
    [
      r.date,
      r.date,
      r.amount,
      'Tilisiirto',
      r.explanation ?? 'TILISIIRTO',
      r.payer ?? '',
      '',
      r.ref ?? '',
      r.message ?? '',
      `20260101${String(i + 1).padStart(6, '0')}`,
    ].join(';'),
  );
  const text = [OP_HEADER.join(';'), ...lines].join(eol) + (opts.trailingEol === false ? '' : eol);
  return toBytes(text, opts.encoding ?? 'utf-8');
}

function quoteField(value: string, always: boolean): string {
  return always || /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** A MobilePay report: 21 `,`-separated columns, RFC 4180 quoting where needed. */
export function mpCsv(
  rows: MpRow[],
  opts: { bom?: boolean; newestFirst?: boolean; quoteAll?: boolean; omit?: string[] } = {},
): Uint8Array {
  const columns = MP_COLUMNS.filter(([, name]) => !opts.omit?.includes(name));
  const ordered = opts.newestFirst ? [...rows].reverse() : rows;
  const quote = (v: string) => quoteField(v, opts.quoteAll === true);
  const lines = [
    columns.map(([, name]) => quote(name)).join(','),
    ...ordered.map((r) => columns.map(([key]) => quote(r[key] ?? '')).join(',')),
  ];
  return new TextEncoder().encode((opts.bom ? '﻿' : '') + lines.join('\n') + '\n');
}

/**
 * The default Finnish MobilePay reference `02{sales point, 8 digits}001{DDMMYY}{check}`, as in the report
 * (`report`) and as the bank shows it (`bank`: leading zero dropped, grouped by 5 from the right).
 */
export function mobilePayRef(sp: string, isoDate: string): { bank: string; report: string } {
  const [yyyy, mm, dd] = isoDate.split('-');
  const body = `02${sp.padStart(8, '0')}001${dd}${mm}${yyyy!.slice(2)}`;
  const report = `${body}9`; // nothing validates the check digit, so a fixed digit will do
  const bank = report.slice(1).replace(/\B(?=(\d{5})+$)/g, ' ');
  return { bank, report };
}

function nextDay(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const cents2 = (c: number) => `${c < 0 ? '-' : ''}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, '0')}`;
const FEE_CENTS = 30;
const MERCHANT_ID = '100000';

/**
 * A consistent MobilePay ledger: sales, refunds, extra rows and one fee row per day chained into the saldo,
 * and a payout after every `payoutEvery` days when the saldo is positive (otherwise it is carried forward and
 * paid out after the next day that closes with a positive saldo).
 */
export function ledger(
  sp: string,
  days: LedgerDay[],
  opts: { name?: string; payoutEvery?: number } = {},
): MpRow[] {
  const every = opts.payoutEvery ?? 1;
  const rows: MpRow[] = [];
  let saldo = 0;
  let payoutDue = false;
  let payoutNo = 0;

  const add = (date: string, time: string, type: string, cents: number, extra: MpRow = {}) => {
    saldo += cents;
    rows.push({
      salesPointName: opts.name ?? 'Testi myyntipaikka',
      shortNumber: sp,
      country: 'FI',
      time: `${date} ${time}`,
      bookingDate: date,
      type,
      amount: cents2(cents),
      balance: cents2(saldo),
      currency: 'EUR',
      ...extra,
    });
  };

  days.forEach((day, i) => {
    const customer = { name: 'Testi Asiakas', phone: '+358 40 000 0000' };
    day.sales.forEach((s, n) => {
      add(day.date, `12:${String(n % 60).padStart(2, '0')}:00`, 'Toteutunut', s.cents, {
        ...customer,
        method: 'MobilePay',
        fee: cents2(-FEE_CENTS),
        net: cents2(s.cents - FEE_CENTS),
        message: s.message ?? '',
        pspRef: `${sp}-${day.date}-${n + 1}`,
      });
    });
    (day.refunds ?? []).forEach((c, n) => {
      add(day.date, `13:${String(n % 60).padStart(2, '0')}:00`, 'Hyvitys', -Math.abs(c), {
        ...customer,
        method: 'MobilePay',
      });
    });
    (day.extra ?? []).forEach((e, n) => {
      add(day.date, `14:${String(n % 60).padStart(2, '0')}:00`, e.type, e.cents);
    });
    if (day.sales.length > 0) {
      add(day.date, '23:59:00', 'Palkkiot vähennetty', -FEE_CENTS * day.sales.length, {
        pspRef: `${MERCHANT_ID}-${day.date}-fee`,
      });
    }
    if ((i + 1) % every === 0 || payoutDue) {
      if (saldo > 0) {
        payoutNo++;
        add(day.date, '23:59:59', 'Maksu suunniteltu', -saldo, {
          pspRef: `${MERCHANT_ID}-${day.date}-payout`,
          payoutRef: mobilePayRef(sp, day.date).report,
          payoutNumber: String(payoutNo),
          plannedDate: nextDay(day.date),
        });
        payoutDue = false;
      } else {
        payoutDue = true;
      }
    }
  });
  return rows;
}
