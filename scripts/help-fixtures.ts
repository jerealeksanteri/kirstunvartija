/**
 * Writes a realistic, invented month for the user guide screenshots:
 *   tiliote.csv, mobilepay-raportti.csv, mobilepay-raportti-kesken.csv
 * Usage: npm run help:fixtures -- [out-dir]   (default ./help-fixtures, which is git-ignored)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ledger, mobilePayRef, mpCsv, opCsv, type LedgerDay, type MpRow, type OpRow } from '../src/domain/bookkeeping/fixtures';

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
