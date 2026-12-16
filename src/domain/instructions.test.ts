import { describe, expect, it } from 'vitest';
import { buildInstructions } from './instructions';
import type { Payment } from './payment';

const ctx = {
  organisation: { name: 'Testikilta ry', iban: 'FI21 1234 5600 0007 85', bic: 'TESTFIHH' },
  template: null,
  accent: '#1d4ed8',
};
const base: Payment = {
  url: 'https://example.test/pay?phone=12345&amount=12.50',
  phone: '12345',
  amount: 12.5,
  reference: '1834',
  event: 'Pikkujoulut',
  due: '2026-12-20',
  lock: true,
};

describe('buildInstructions with the default template', () => {
  it('produces bilingual plain text', () => {
    const { plain } = buildInstructions(base, ctx);
    expect(plain).toContain('Maksuohje: Pikkujoulut\nMaksa 12,50 € viimeistään 20.12.2026.');
    expect(plain).toContain('Maksa MobilePaylla: https://example.test/pay?phone=12345&amount=12.50');
    expect(plain).toContain('Saaja: Testikilta ry\nTilinumero: FI21 1234 5600 0007 85\nSumma: 12,50 €\nViite: 1834\nEräpäivä: 20.12.2026');
    expect(plain).toContain('Kirjoita viite 1834 viitekenttään, ei viestikenttään.');
    expect(plain).toContain('\n\n—\n\n');
    expect(plain).toContain('Payment instructions: Pikkujoulut\nPlease pay 12,50 € by 20.12.2026.');
    expect(plain).toContain('BIC: TESTFIHH');
  });

  it('produces e-mail HTML with the accent-coloured button', () => {
    const { html } = buildInstructions(base, ctx);
    expect(html).toContain('background:#1d4ed8');
    expect(html).toContain('>Maksa MobilePaylla</a>');
    expect(html).toContain('>Pay with MobilePay</a>');
    expect(html).toContain('viimeistään <strong>20.12.2026</strong>');
  });

  it('leaves out reference, due date, event and BIC when not given', () => {
    const { plain } = buildInstructions(
      { ...base, reference: '', due: '', event: '' },
      { ...ctx, organisation: { ...ctx.organisation, bic: '' } },
    );
    expect(plain).not.toMatch(/Viite|Eräpäivä|Reference number|Due date|BIC|viimeistään|viitekenttään/);
    expect(plain).toContain('Maksuohje\nMaksa 12,50 €.');
    expect(plain).toContain('Payment instructions\nPlease pay 12,50 €.');
  });

  it('uses a custom template when given', () => {
    const { plain } = buildInstructions(base, { ...ctx, template: 'Hei! {summa} → {linkki}' });
    expect(plain).toBe('Hei! 12,50 € → https://example.test/pay?phone=12345&amount=12.50');
  });
});
