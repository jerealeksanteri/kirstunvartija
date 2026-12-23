import { describe, expect, it } from 'vitest';
import { MOBILEPAY_LINK_BASE } from '../config';
import { validateDraft, type PaymentDraft } from './payment';

const draft = (over: Partial<PaymentDraft> = {}): PaymentDraft => ({
  phone: '12345',
  customPhone: false,
  amount: '15',
  event: 'Pikkujoulut',
  due: '',
  reference: '1834',
  lock: true,
  ...over,
});

describe('validateDraft', () => {
  it('builds a locked link with the reference as the MobilePay comment', () => {
    const { payment, errors } = validateDraft(draft({ amount: '12,5' }));
    expect(errors).toEqual({});
    expect(payment?.url).toBe(`${MOBILEPAY_LINK_BASE}?phone=12345&amount=12.50&comment=1834&lock=1`);
    expect(payment?.reference).toBe('1834');
  });

  it('normalises a spaced reference', () => {
    expect(validateDraft(draft({ reference: '18 34' })).payment?.reference).toBe('1834');
  });

  it('blocks the link when the reference check digit is wrong', () => {
    const r = validateDraft(draft({ reference: '1835' }));
    expect(r.payment).toBeNull();
    expect(r.errors.reference).toContain('1834');
  });

  it('blocks the link for a text reference', () => {
    const r = validateDraft(draft({ reference: 'Sitsit' }));
    expect(r.payment).toBeNull();
    expect(r.errors.reference).toBe('Vakioviite on numero, esim. 1834.');
  });

  it('allows no reference and drops the lock', () => {
    const { payment } = validateDraft(draft({ reference: '  ' }));
    expect(payment?.url).toBe(`${MOBILEPAY_LINK_BASE}?phone=12345&amount=15`);
    expect(payment?.lock).toBe(false);
  });

  it('omits lock=1 when unlocked', () => {
    expect(validateDraft(draft({ lock: false })).payment?.url).not.toContain('lock=1');
  });

  it('returns no payment until the amount is entered, without an error', () => {
    const r = validateDraft(draft({ amount: '' }));
    expect(r.payment).toBeNull();
    expect(r.errors).toEqual({});
  });

  it('blocks the link when the amount is too large to be stored', () => {
    const v = validateDraft(draft({ amount: '1834183418341834' }));
    expect(v.payment).toBeNull();
    expect(v.errors).toEqual({ amount: 'Anna summa muodossa 15 tai 12,50.' });
  });

  it('reports an invalid custom number on the phone field only', () => {
    const r = validateDraft(draft({ customPhone: true, phone: '12' }));
    expect(r.payment).toBeNull();
    expect(r.errors).toEqual({ phone: 'MobilePay-numerossa on 5–6 numeroa.' });
  });

  it('accepts a valid custom number', () => {
    expect(validateDraft(draft({ customPhone: true, phone: '12345' })).payment?.phone).toBe('12345');
  });
});
