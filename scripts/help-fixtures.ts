/**
 * Writes realistic, invented files for the user guide screenshots:
 *   Everything: kirstunvartija-tiedot-esimerkkiyhdistys-ry.json (settings, vakioviitteet, events and links for "Tuo tiedot")
 *   Kirjanpito: tiliote.csv, mobilepay-raportti.csv, mobilepay-raportti-kesken.csv
 *   Maksuvalvonta: taxman-mobilepay.csv, taxman-tiliote.csv, ilmoittautumiset-pikkujoulut.xlsx,
 *               ilmoittautumiset-sitsit.xlsx
 * Usage: npm run help:fixtures -- [--lang en] [out-dir]
 * The default folder is ./help-fixtures, or ./help-fixtures/en with `--lang en`; both are git-ignored. The English run
 * has the same amounts, dates, people and file names. The bank statements are the same Finnish ones, and the settings
 * have the English names of the MobilePay report.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ENGLISH_BOOKKEEPING, ledger, mobilePayRef, mpCsv, opCsv, type LedgerDay, type MpRow, type OpRow } from '../src/domain/bookkeeping/fixtures';
import { DEFAULT_BOOKKEEPING } from '../src/domain/bookkeeping/settings';
import type { Catalogue, EventItem, LinkItem } from '../src/domain/catalogue';
import { toIsoDate } from '../src/domain/format';
import { buildPaymentUrl } from '../src/domain/payment';
import { toSettingsFile, validateSettings } from '../src/domain/settings';
import { formsXlsx, taxOpCsv } from '../src/domain/taxman/fixtures';
import { defaultTaxman } from '../src/domain/taxman/settings';

const { values: { lang }, positionals } = parseArgs({ options: { lang: { type: 'string', default: 'fi' } }, allowPositionals: true });
if (lang !== 'fi' && lang !== 'en') throw new Error(`Unknown language ${lang}. Use --lang fi or --lang en.`);
const outDir = resolve(positionals[0] ?? (lang === 'en' ? 'help-fixtures/en' : 'help-fixtures'));

/** The texts of the data that differ between the languages. */
interface Words {
  readonly salesPoints: { readonly events: string; readonly kiosk: string; readonly fees: string };
  readonly events: { readonly party: string; readonly dinner: string; readonly trip: string; readonly cruise: string };
  /** What the payers write in MobilePay. */
  readonly messages: { readonly reference: string; readonly fee: string; readonly thanks: string; readonly party: string };
  readonly donation: string;
  readonly formsHeader: readonly string[];
  readonly member: string;
  readonly nonMember: string;
}
const WORDS: Readonly<Record<'fi' | 'en', Words>> = {
  fi: {
    salesPoints: { events: 'Tapahtumat', kiosk: 'Kioski', fees: 'Jäsenmaksut' },
    events: { party: 'Pikkujoulut', dinner: 'Sitsit', trip: 'Kevätretki', cruise: 'Syysristeily' },
    messages: { reference: 'Viite', fee: 'Jäsenmaksu', thanks: 'kiitos', party: 'pikkujoulut' },
    donation: 'Kioskin lahjoitus',
    formsHeader: ['Tunnus', 'Aloitusaika', 'Valmistumisaika', 'Sähköposti', 'Nimi', 'Jäsenyys', 'Maksaja, jos eri'],
    member: 'Jäsen (15 €)',
    nonMember: 'Ei-jäsen (20 €)',
  },
  en: {
    salesPoints: { events: 'Events', kiosk: 'Kiosk', fees: 'Membership fees' },
    events: { party: 'Christmas party', dinner: 'Sitsit dinner', trip: 'Spring trip', cruise: 'Autumn cruise' },
    messages: { reference: 'Reference', fee: 'Membership fee', thanks: 'thanks', party: 'christmas party' },
    donation: 'Kiosk donation',
    formsHeader: ['ID', 'Start time', 'Completion time', 'Email', 'Name', 'Membership', 'Payer, if different'],
    member: 'Member (15 €)',
    nonMember: 'Non-member (20 €)',
  },
};
const words = WORDS[lang];
const report = (rows: MpRow[]) => mpCsv(rows, lang === 'en' ? { english: true } : {});

const plusDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const fiDate = (iso: string) => iso.split('-').reverse().join('.');
const isoDate = (fi: string) => fi.split('.').reverse().join('-');
const opAmount = (c: number) => `${c < 0 ? '-' : '+'}${Math.floor(Math.abs(c) / 100)},${String(Math.abs(c) % 100).padStart(2, '0')}`;
const parseCents = (s: string) => Math.round(Number(s) * 100);

/** Deterministic pseudo-variation so the amounts look natural. */
const pick = (i: number, mod: number) => (i * 7919 + 13) % mod;

function days(from: string, n: number, sp: 'events' | 'kiosk' | 'fees'): LedgerDay[] {
  return Array.from({ length: n }, (_, i): LedgerDay => {
    const date = plusDays(from, i);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (sp === 'fees') {
      // Membership fees: a few a week, some with the invoice reference in the message.
      if (i % 3 !== 0) return { date, sales: [] };
      return {
        date,
        sales: [
          { cents: 2500, message: i % 6 === 0 ? `${words.messages.reference} 1834` : words.messages.fee },
          { cents: 2500, message: i % 9 === 0 ? `${words.messages.reference} 1821` : '' },
        ],
      };
    }
    if (sp === 'kiosk') {
      if (dow === 0 || dow === 1) return { date, sales: [] };
      return {
        date,
        sales: [{ cents: 350 + pick(i, 5) * 50 }, { cents: 600 }, { cents: 450 + pick(i + 1, 4) * 50, message: i % 4 === 0 ? `${words.messages.reference} 1834` : '' }],
        ...(i === 22 ? { refunds: [600] } : {}),
      };
    }
    if (dow !== 5 && dow !== 6) return { date, sales: [{ cents: 1200 + pick(i, 6) * 100 }] };
    return {
      date,
      sales: [{ cents: 1500, message: `${words.messages.reference} 1821` }, { cents: 2000 + pick(i, 5) * 100 }, { cents: 1000 }, { cents: 1800 }],
    };
  });
}

const LEAD = 8; // days before December, so the first settlements of December are complete
const START = plusDays('2026-12-01', -LEAD);
const N = LEAD + 31 + 2;
const events = ledger('12345', days(START, N, 'events'), { name: words.salesPoints.events, payoutEvery: 7 });
const kiosk = ledger('23456', days(START, N, 'kiosk'), { name: words.salesPoints.kiosk, payoutEvery: 7 });
const fees = ledger('34567', days(START, N, 'fees'), { name: words.salesPoints.fees, payoutEvery: 14 });
const all: MpRow[] = [...events, ...kiosk, ...fees];

const payouts: OpRow[] = all
  .filter((r) => r.type === 'Maksu suunniteltu')
  .map((r) => ({
    date: fiDate(plusDays(r.bookingDate!, 1)),
    amount: opAmount(-parseCents(r.amount!)),
    ref: mobilePayRef(r.shortNumber!, r.bookingDate!).bank,
    payer: 'VIPPS MOBILEPAY AS',
    explanation: 'VIITESIIRTO',
  }))
  .filter((r) => isoDate(r.date).startsWith('2026-12'));

const ordinary: OpRow[] = [
  { date: '02.12.2026', amount: '-186,40', payer: 'Esimerkki Oy', explanation: 'TILISIIRTO', message: 'Tilojen vuokra marraskuu' },
  { date: '03.12.2026', amount: '+40,00', payer: 'Testi Jäsen', explanation: 'TILISIIRTO', ref: '1834', message: 'Jäsenmaksu' },
  { date: '07.12.2026', amount: '-312,00', payer: 'Tilitoimisto Testi', explanation: 'TILISIIRTO', message: 'Kirjanpito' },
  { date: '10.12.2026', amount: '+25,00', payer: 'Toinen Testi', explanation: 'TILISIIRTO', ref: '1821', message: 'Jäsenmaksu' },
  { date: '14.12.2026', amount: '-58,90', payer: 'Esimerkki Oy', explanation: 'KORTTIOSTO' },
  { date: '18.12.2026', amount: '+120,00', payer: 'Malli Yritys Oy', explanation: 'TILISIIRTO', message: 'Lahjoitus' },
  { date: '21.12.2026', amount: '-24,50', payer: 'Tilitoimisto Testi', explanation: 'TILISIIRTO', message: 'Pankkikulut' },
];

const rows = [...payouts, ...ordinary].sort((a, b) => isoDate(a.date).localeCompare(isoDate(b.date)));

// The truncated report: sales point 12345 starts in the middle of the settlement period of the first December payout.
const keskenFrom = plusDays('2026-12-01', 3);
const kesken = all.filter((r) => r.shortNumber !== '12345' || r.bookingDate! >= keskenFrom);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'tiliote.csv'), opCsv(rows));
writeFileSync(join(outDir, 'mobilepay-raportti.csv'), report(all));
writeFileSync(join(outDir, 'mobilepay-raportti-kesken.csv'), report(kesken));
console.log(`Wrote 3 files to ${outDir} (${rows.length} statement rows, ${all.length} report rows).`);

/* ------------------------------------------------------------------------------------------------ Maksuvalvonta */
// Two events whose due dates have passed, dated relative to today so the files always cover the download range:
// 1834 Pikkujoulut (15,00 € members / 20,00 € others) and 1847 Sitsit (12,00 €). 1863 Kevätretki is not due yet,
// 1821 Syysristeily and the previous year's Pikkujoulut (also 1834) are already checked, and one link has no reference.
const today = toIsoDate(new Date()); // the local date, as the app uses
const day = (n: number) => plusDays(today, n);

interface SeedEvent {
  reference: string; ref: string; name: string; start: string; due: string; status: EventItem['status']; euros: readonly number[];
}
const withYear = (name: string, start: string) => `${name} ${start.slice(0, 4)}`;
const seed: SeedEvent[] = [
  { reference: '1834', ref: words.events.party, name: withYear(words.events.party, day(-405)), start: day(-405), due: day(-375), status: 'checked', euros: [12, 18] },
  { reference: '1834', ref: words.events.party, name: withYear(words.events.party, day(-40)), start: day(-40), due: day(-10), status: 'unchecked', euros: [15, 20] },
  { reference: '1847', ref: words.events.dinner, name: words.events.dinner, start: day(-30), due: day(-3), status: 'unchecked', euros: [12] },
  { reference: '1863', ref: words.events.trip, name: words.events.trip, start: day(-2), due: day(20), status: 'unchecked', euros: [25] },
  { reference: '1821', ref: words.events.cruise, name: words.events.cruise, start: day(-90), due: day(-60), status: 'checked', euros: [30] },
];
const catalogueEvents: EventItem[] = seed.map(({ reference, name, start, due, status }, i) => ({
  id: `ohje-tapahtuma-${i + 1}`, reference, name, start, due, status,
}));
const seedLink = (phone: string, euros: number, reference: string, savedOn: string): Omit<LinkItem, 'id' | 'eventId' | 'label'> => {
  const lock = reference !== '';
  return {
    reference: null, due: '', url: buildPaymentUrl({ phone, amount: euros, reference, lock }), phone,
    amountCents: euros * 100, lock, savedAt: Date.parse(`${savedOn}T09:00:00Z`),
  };
};
const links: LinkItem[] = [
  ...seed.flatMap((e, i) => e.euros.map((euros) => ({ ...seedLink('12345', euros, e.reference, e.start), eventId: catalogueEvents[i]!.id, label: '' }))),
  { ...seedLink('23456', 5, '', day(-20)), eventId: null, label: words.donation },
].map((l, i) => ({ ...l, id: `ohje-linkki-${i + 1}`, savedAt: l.savedAt + i * 60_000 }));
const catalogue: Catalogue = {
  refs: [...new Map(seed.map((e) => [e.reference, { reference: e.reference, name: e.ref, archived: false }])).values()],
  events: catalogueEvents,
  links,
};

const salesPoints = [
  { id: '1', label: words.salesPoints.events, number: '12345' },
  { id: '2', label: words.salesPoints.kiosk, number: '23456' },
  { id: '3', label: words.salesPoints.fees, number: '34567' },
];
const taxman = defaultTaxman(salesPoints);
const { settings, errors } = validateSettings({
  organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
  salesPoints, accent: 'sininen', template: null,
  bookkeeping: lang === 'en' ? ENGLISH_BOOKKEEPING : DEFAULT_BOOKKEEPING,
  taxman: lang === 'en' ? { ...taxman, customerNameColumn: 'Customer name', paymentIdColumn: 'PSP reference' } : taxman,
});
if (!settings) throw new Error(`The example settings are not valid: ${JSON.stringify(errors)}`);

// MobilePay payments of 12345 Tapahtumat: [days from today, euros, message, payer].
const mpSales: [number, string, string, string][] = [
  [-38, '15.00', '1834', 'Matti Meikäläinen'],
  [-36, '15.00', '1834 Liisa Virtanen', 'Liisa Virtanen'],
  [-33, '15.00', '18 34', 'Testi Asiakas'],
  [-31, '15.00', '1834', 'Olli Ostaja'],
  [-30, '15.00', '1834', 'Pertti Kuusi'],
  [-29, '20.00', `1834 ${words.messages.party}`, 'Jeremias Mäki'],
  [-27, '12.00', '1847', 'Matti Meikäläinen'],
  [-25, '15.00', words.messages.thanks, 'Kalle Kioskilainen'],
  [-22, '12.00', '1834', 'Sanna Sitsi'],
  [-20, '12.00', '1847', 'Seppo Sitsaaja'],
  [-15, '30.00', '1821', 'Testi Asiakas'],
  [-12, '30.00', '1821', 'Matti Meikäläinen'],
  [-4, '12.00', '1847 Ville', 'Ville Vieras'],
];
let mpBalance = 0;
const mpRows: MpRow[] = mpSales.map(([d, amount, message, name], i) => {
  mpBalance += Number(amount);
  return {
    salesPointName: words.salesPoints.events, shortNumber: '12345', country: 'FI', method: 'MobilePay', time: `${day(d)} 12:${String(10 + i)}:00`,
    bookingDate: day(d), type: 'Toteutunut', amount, balance: mpBalance.toFixed(2), fee: '-0.30', net: (Number(amount) - 0.3).toFixed(2),
    currency: 'EUR', name, phone: '+358 40 000 0000', message, pspRef: `ohje-psp-${i + 1}`,
  };
});

const taxStatement = taxOpCsv([
  { date: fiDate(day(-34)), amount: '+15,00', payer: 'KORHONEN ANNA', ref: '1834', message: 'Pikkujoulut', archive: 'OHJE-ARC-1' },
  { date: fiDate(day(-26)), amount: '+15,00', payer: 'MÄKINEN MAIJA', message: 'lippu', archive: 'OHJE-ARC-2' },
  { date: fiDate(day(-19)), amount: '-48,20', payer: 'Esimerkki Oy', message: 'Koristeet', archive: 'OHJE-ARC-3' },
  { date: fiDate(day(-2)), amount: '-12,90', payer: 'Esimerkki Oy', message: 'Pankkikulut', archive: 'OHJE-ARC-4' },
]);

const MEMBER = words.member;
const NON_MEMBER = words.nonMember;
const pikkujoulut: [string, string, string, string][] = [
  ['matti.meikalainen@example.com', 'Matti Meikäläinen', MEMBER, ''],
  ['liisa.virtanen@example.com', 'Liisa Virtanen', MEMBER, ''],
  ['pekka.virtanen@example.com', 'Pekka Virtanen', NON_MEMBER, ''],
  ['testi.asiakas@example.com', 'Testi Asiakas', MEMBER, ''],
  ['anna.korhonen@example.com', 'Anna Korhonen', MEMBER, ''],
  ['maija.makinen@example.com', 'Maija Mäkinen', NON_MEMBER, ''],
  ['jere.maki@example.com', 'Jere Mäki', NON_MEMBER, ''],
  ['kaisa.kuusi@example.com', 'Kaisa Kuusi', MEMBER, 'Pertti Kuusi'],
];
const sitsit: [string, string, string, string][] = [
  ['matti.meikalainen@example.com', 'Matti Meikäläinen', MEMBER, ''],
  ['sanna.sitsi@example.com', 'Sanna Sitsi', MEMBER, ''],
  ['ville.vieras@example.com', 'Ville Vieras', NON_MEMBER, ''],
  ['aino.esimerkki@example.com', 'Aino Esimerkki', MEMBER, ''],
];
/** A Forms-like export: response number, two times as serial numbers, login e-mail and name, the form's own answers. */
function formsExport(people: readonly [string, string, string, string][], firstSerial: number): Uint8Array {
  const rows = people.map(([email, name, membership, payer], i) => [String(i + 1), '', '', email, name, membership, payer]);
  const numbers: Record<string, number> = {};
  people.forEach((_, i) => {
    numbers[`B${i + 2}`] = firstSerial + i + 0.5;
    numbers[`C${i + 2}`] = firstSerial + i + 0.51;
  });
  return formsXlsx([...words.formsHeader], rows, { numbers });
}
const serial = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse('1899-12-30T00:00:00Z')) / 86_400_000);
const sitsitRows = sitsit.map(([email, name]) => [email, name, '', ''] as [string, string, string, string]);

writeFileSync(join(outDir, 'taxman-mobilepay.csv'), report(mpRows));
writeFileSync(join(outDir, 'taxman-tiliote.csv'), taxStatement);
writeFileSync(join(outDir, 'ilmoittautumiset-pikkujoulut.xlsx'), formsExport(pikkujoulut, serial(day(-39))));
writeFileSync(join(outDir, 'ilmoittautumiset-sitsit.xlsx'), formsExport(sitsitRows, serial(day(-29))));
writeFileSync(join(outDir, 'kirstunvartija-tiedot-esimerkkiyhdistys-ry.json'), JSON.stringify(toSettingsFile(settings, catalogue), null, 2));
console.log(`Wrote the transfer file and 4 Maksuvalvonta files to ${outDir} (${seed.length} events, ${links.length} links, ${mpRows.length} MobilePay payments, today ${today}).`);
