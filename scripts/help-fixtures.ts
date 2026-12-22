/**
 * Writes realistic, invented files for the user guide screenshots:
 *   Kirjanpito: tiliote.csv, mobilepay-raportti.csv, mobilepay-raportti-kesken.csv
 *   Maksuvalvonta: taxman-mobilepay.csv, taxman-tiliote.csv, ilmoittautumiset-pikkujoulut.xlsx,
 *               ilmoittautumiset-sitsit.xlsx, taxman-linkit.json (saved links for localStorage)
 * Usage: npm run help:fixtures -- [out-dir]   (default ./help-fixtures, which is git-ignored)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ledger, mobilePayRef, mpCsv, opCsv, type LedgerDay, type MpRow, type OpRow } from '../src/domain/bookkeeping/fixtures';
import { toIsoDate } from '../src/domain/format';
import { buildPaymentUrl } from '../src/domain/payment';
import { formsXlsx, taxOpCsv } from '../src/domain/taxman/fixtures';

const outDir = resolve(process.argv[2] ?? 'help-fixtures');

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
          { cents: 2500, message: i % 6 === 0 ? 'Viite 1834' : 'Jäsenmaksu' },
          { cents: 2500, message: i % 9 === 0 ? 'Viite 1821' : '' },
        ],
      };
    }
    if (sp === 'kiosk') {
      if (dow === 0 || dow === 1) return { date, sales: [] };
      return {
        date,
        sales: [{ cents: 350 + pick(i, 5) * 50 }, { cents: 600 }, { cents: 450 + pick(i + 1, 4) * 50, message: i % 4 === 0 ? 'Viite 1834' : '' }],
        ...(i === 22 ? { refunds: [600] } : {}),
      };
    }
    if (dow !== 5 && dow !== 6) return { date, sales: [{ cents: 1200 + pick(i, 6) * 100 }] };
    return {
      date,
      sales: [{ cents: 1500, message: 'Viite 1821' }, { cents: 2000 + pick(i, 5) * 100 }, { cents: 1000 }, { cents: 1800 }],
    };
  });
}

const LEAD = 8; // days before December, so the first settlements of December are complete
const START = plusDays('2026-12-01', -LEAD);
const N = LEAD + 31 + 2;
const events = ledger('12345', days(START, N, 'events'), { name: 'Tapahtumat', payoutEvery: 7 });
const kiosk = ledger('23456', days(START, N, 'kiosk'), { name: 'Kioski', payoutEvery: 7 });
const fees = ledger('34567', days(START, N, 'fees'), { name: 'Jäsenmaksut', payoutEvery: 14 });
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
writeFileSync(join(outDir, 'mobilepay-raportti.csv'), mpCsv(all));
writeFileSync(join(outDir, 'mobilepay-raportti-kesken.csv'), mpCsv(kesken));
console.log(`Wrote 3 files to ${outDir} (${rows.length} statement rows, ${all.length} report rows).`);

/* ------------------------------------------------------------------------------------------------ Maksuvalvonta */
// Two events whose due dates have passed, dated relative to today so the files always cover the download range:
// 1834 Pikkujoulut (15,00 € members / 20,00 € others) and 1847 Sitsit (12,00 €). 1863 Kevätretki is not due yet,
// 1821 Syysristeily is already checked, and one link has no reference.
const today = toIsoDate(new Date()); // the local date, as the app uses
const day = (n: number) => plusDays(today, n);

interface SeedLink {
  event: string; phone: string; amount: number; reference: string; due: string; start: string; status: 'unchecked' | 'checked';
}
const seed: SeedLink[] = [
  { event: 'Pikkujoulut', phone: '12345', amount: 15, reference: '1834', start: day(-40), due: day(-10), status: 'unchecked' },
  { event: 'Pikkujoulut', phone: '12345', amount: 20, reference: '1834', start: day(-40), due: day(-10), status: 'unchecked' },
  { event: 'Sitsit', phone: '12345', amount: 12, reference: '1847', start: day(-30), due: day(-3), status: 'unchecked' },
  { event: 'Kevätretki', phone: '12345', amount: 25, reference: '1863', start: day(-2), due: day(20), status: 'unchecked' },
  { event: 'Syysristeily', phone: '12345', amount: 30, reference: '1821', start: day(-90), due: day(-60), status: 'checked' },
  { event: 'Kioskin lahjoitus', phone: '23456', amount: 5, reference: '', start: day(-20), due: '', status: 'unchecked' },
];
const links = seed.map((l, i) => {
  const lock = l.reference !== '';
  return {
    ...l,
    url: buildPaymentUrl({ phone: l.phone, amount: l.amount, reference: l.reference, lock }),
    lock,
    savedAt: Date.parse(`${l.start}T09:00:00Z`) + i * 60_000,
    id: `ohje-${i + 1}`,
  };
});

// MobilePay payments of 12345 Tapahtumat: [days from today, euros, message, payer].
const mpSales: [number, string, string, string][] = [
  [-38, '15.00', '1834', 'Matti Meikäläinen'],
  [-36, '15.00', '1834 Liisa Virtanen', 'Liisa Virtanen'],
  [-33, '15.00', '18 34', 'Testi Asiakas'],
  [-31, '15.00', '1834', 'Olli Ostaja'],
  [-30, '15.00', '1834', 'Pertti Kuusi'],
  [-29, '20.00', '1834 pikkujoulut', 'Jeremias Mäki'],
  [-27, '12.00', '1847', 'Matti Meikäläinen'],
  [-25, '15.00', 'kiitos', 'Kalle Kioskilainen'],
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
    salesPointName: 'Tapahtumat', shortNumber: '12345', country: 'FI', method: 'MobilePay', time: `${day(d)} 12:${String(10 + i)}:00`,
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

const FORMS_HEADER = ['Tunnus', 'Aloitusaika', 'Valmistumisaika', 'Sähköposti', 'Nimi', 'Jäsenyys', 'Maksaja, jos eri'];
const JASEN = 'Jäsen (15 €)';
const MUU = 'Ei-jäsen (20 €)';
const pikkujoulut: [string, string, string, string][] = [
  ['matti.meikalainen@example.com', 'Matti Meikäläinen', JASEN, ''],
  ['liisa.virtanen@example.com', 'Liisa Virtanen', JASEN, ''],
  ['pekka.virtanen@example.com', 'Pekka Virtanen', MUU, ''],
  ['testi.asiakas@example.com', 'Testi Asiakas', JASEN, ''],
  ['anna.korhonen@example.com', 'Anna Korhonen', JASEN, ''],
  ['maija.makinen@example.com', 'Maija Mäkinen', MUU, ''],
  ['jere.maki@example.com', 'Jere Mäki', MUU, ''],
  ['kaisa.kuusi@example.com', 'Kaisa Kuusi', JASEN, 'Pertti Kuusi'],
];
const sitsit: [string, string, string, string][] = [
  ['matti.meikalainen@example.com', 'Matti Meikäläinen', JASEN, ''],
  ['sanna.sitsi@example.com', 'Sanna Sitsi', JASEN, ''],
  ['ville.vieras@example.com', 'Ville Vieras', MUU, ''],
  ['aino.esimerkki@example.com', 'Aino Esimerkki', JASEN, ''],
];
/** A Forms-like export: response number, two times as serial numbers, login e-mail and name, the form's own answers. */
function formsExport(people: readonly [string, string, string, string][], firstSerial: number): Uint8Array {
  const rows = people.map(([email, name, membership, payer], i) => [String(i + 1), '', '', email, name, membership, payer]);
  const numbers: Record<string, number> = {};
  people.forEach((_, i) => {
    numbers[`B${i + 2}`] = firstSerial + i + 0.5;
    numbers[`C${i + 2}`] = firstSerial + i + 0.51;
  });
  return formsXlsx(FORMS_HEADER, rows, { numbers });
}
const serial = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse('1899-12-30T00:00:00Z')) / 86_400_000);
const sitsitRows = sitsit.map(([email, name]) => [email, name, '', ''] as [string, string, string, string]);

writeFileSync(join(outDir, 'taxman-mobilepay.csv'), mpCsv(mpRows));
writeFileSync(join(outDir, 'taxman-tiliote.csv'), taxStatement);
writeFileSync(join(outDir, 'ilmoittautumiset-pikkujoulut.xlsx'), formsExport(pikkujoulut, serial(day(-39))));
writeFileSync(join(outDir, 'ilmoittautumiset-sitsit.xlsx'), formsExport(sitsitRows, serial(day(-29))));
writeFileSync(join(outDir, 'taxman-linkit.json'), JSON.stringify(links));
console.log(`Wrote 5 Maksuvalvonta files to ${outDir} (${links.length} saved links, ${mpRows.length} MobilePay payments, today ${today}).`);
