/** From the form of Maksulinkit to the payer's message, and from the old version to the new one: the same in both languages. */
import { afterEach, describe, expect, it } from 'vitest';
import { MOBILEPAY_LINK_BASE } from '../config';
import { setLanguage, type Language } from '../texts';
import { emptyData, type AppData } from './data';
import { buildInstructions } from './instructions';
import { migrateLegacy } from './legacy/migrate';
import { saveLink, targetFields, type LinkTarget } from './links';
import { validateDraft } from './payment';

const data: AppData = {
  ...emptyData(),
  refs: [{ reference: '1834', name: 'Pikkujoulut', archived: false }, { reference: '1847', name: 'Jäsenmaksut', archived: false }],
  events: [{ id: 'e27', reference: '1834', name: 'Pikkujoulut 2027', start: '2027-11-01', due: '2027-11-30', status: 'unchecked' }],
};

const ctx = {
  organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
  template: null,
  accent: '#1d4ed8',
};

/** What the form of Maksulinkit does with a target and what has been typed. */
function send(target: LinkTarget, typed: { name: string; due: string }) {
  const { payment } = validateDraft({ phone: '12345', customPhone: false, amount: '15', lock: true, ...targetFields(data, target, typed) });
  if (!payment) throw new Error('The draft is not complete.');
  const saved = saveLink(data, target, payment, 1, () => 'new');
  if (!saved.ok) throw new Error(saved.error);
  return { payment, link: saved.data.links[0]!, instructions: buildInstructions(payment, ctx) };
}

function inBoth<T>(run: () => T): { fi: T; en: T } {
  const inLanguage = (language: Language) => {
    setLanguage(language);
    return run();
  };
  return { fi: inLanguage('fi'), en: inLanguage('en') };
}

const untyped = { name: '', due: '' };

const TARGETS: readonly (readonly [string, LinkTarget, typeof untyped])[] = [
  ['an event', { kind: 'event', eventId: 'e27' }, untyped],
  ['a reference with a name', { kind: 'reference', reference: '1847' }, { name: 'Jäsenmaksu', due: '2027-09-30' }],
  ['a reference without a name', { kind: 'reference', reference: '1847' }, untyped],
  ['nothing', { kind: 'none' }, untyped],
];

afterEach(() => setLanguage('fi'));

describe('the language of the app', () => {
  it.each(TARGETS)('does not change the payment link, the saved link or the message to the payer of %s', (_, target, typed) => {
    const { fi, en } = inBoth(() => send(target, typed));
    expect(en).toEqual(fi);
  });

  it('shows the names and the link as they are', () => {
    setLanguage('en');
    const { payment, link, instructions } = send({ kind: 'event', eventId: 'e27' }, untyped);
    expect(payment).toMatchObject({ url: `${MOBILEPAY_LINK_BASE}?phone=12345&amount=15&comment=1834&lock=1`, event: 'Pikkujoulut 2027' });
    expect(link).toMatchObject({ label: '', url: payment.url });
    expect(instructions.plain).toContain('Maksuohje: Pikkujoulut 2027');
    expect(instructions.plain).toContain('Payment instructions: Pikkujoulut 2027');
  });

  it('does not change what is moved from the old version, not even the name of links without one', () => {
    const old = { id: 'l1', url: 'https://qr.mobilepay.fi/box/?phone=12345&amount=15', phone: '12345', amount: 15, event: '', due: '2026-11-30', savedAt: 1 };
    const links = [{ ...old, reference: '1834' }, { ...old, id: 'l2', reference: '1847', due: '' }, { ...old, id: 'l3', reference: '' }];
    const { fi, en } = inBoth(() => migrateLegacy({ settings: undefined, links, taxman: undefined }, () => 'new'));
    expect(en).toEqual(fi);
    expect(fi.data.refs.map((r) => r.name)).toEqual(['Viite 1834', 'Viite 1847']);
    expect(fi.data.events.map((e) => e.name)).toEqual(['Viite 1834']);
  });
});
