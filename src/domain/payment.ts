import { MOBILEPAY_LINK_BASE } from '../config';
import { texts } from '../texts';
import { amountParam, parseAmount } from './amount';
import { checkReference } from './reference';

/** Raw form values, exactly as typed. */
export interface PaymentDraft {
  readonly phone: string;
  /** True when the user picked "other" and typed the number themselves. */
  readonly customPhone: boolean;
  readonly amount: string;
  readonly event: string;
  readonly due: string;
  /** Kitsas vakioviite (Finnish reference number), optional. */
  readonly reference: string;
  readonly lock: boolean;
}

/** A complete, valid payment request. */
export interface Payment {
  readonly url: string;
  readonly phone: string;
  readonly amount: number;
  /** Normalised reference number (digits only), or '' when none. */
  readonly reference: string;
  readonly event: string;
  readonly due: string;
  readonly lock: boolean;
}

export interface DraftValidation {
  readonly payment: Payment | null;
  readonly errors: { readonly amount?: string; readonly phone?: string; readonly reference?: string };
}

const PHONE_RE = /^\d{5,6}$/;

export function isValidPhone(phone: string): boolean {
  return PHONE_RE.test(phone);
}

/** The reference travels in MobilePay's `comment` parameter; `lock=1` stops the payer editing it. */
export function buildPaymentUrl(p: { phone: string; amount: number; reference: string; lock: boolean }): string {
  const params = [`phone=${p.phone}`, `amount=${amountParam(p.amount)}`];
  if (p.reference) {
    params.push(`comment=${encodeURIComponent(p.reference)}`);
    if (p.lock) params.push('lock=1');
  }
  return `${MOBILEPAY_LINK_BASE}?${params.join('&')}`;
}

/** Validates a draft and, when it is complete and valid, turns it into a Payment. Pure. */
export function validateDraft(d: PaymentDraft): DraftValidation {
  const phone = d.phone.trim();
  const amount = parseAmount(d.amount);
  const reference = checkReference(d.reference);

  const errors: { amount?: string; phone?: string; reference?: string } = {};
  if (!amount.ok && amount.error) errors.amount = amount.error;
  if (d.customPhone && phone && !isValidPhone(phone)) errors.phone = texts.links.errors.number;
  if (!reference.ok) errors.reference = reference.error;

  if (!amount.ok || !reference.ok || !isValidPhone(phone)) return { payment: null, errors };

  const lock = d.lock && reference.value !== '';
  return {
    payment: {
      url: buildPaymentUrl({ phone, amount: amount.value, reference: reference.value, lock }),
      phone,
      amount: amount.value,
      reference: reference.value,
      event: d.event.trim(),
      due: d.due,
      lock,
    },
    errors,
  };
}
