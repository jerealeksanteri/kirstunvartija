import { OTHER_SALES_POINT } from '../config';
import { toIsoDate } from '../domain/format';
import type { DraftValidation, Payment, PaymentDraft } from '../domain/payment';
import type { SalesPoint } from '../domain/settings';
import { byId } from './dom';

export interface PaymentFormView {
  read(): PaymentDraft;
  /** The optional start date ('' when empty). */
  readStart(): string;
  showStartError(message: string): void;
  /** Rebuilds the sales-point list (after settings change), keeping the selection when possible. */
  setSalesPoints(points: readonly SalesPoint[]): void;
  /** Fills the form from a saved payment. */
  load(p: Payment & { readonly start?: string }): void;
  reset(): void;
  showValidation(v: DraftValidation): void;
  focusAmount(): void;
}

/** Owns the "Maksun tiedot" form: field set-up, reading values, and showing field errors. */
export function createPaymentForm(onChange: () => void): PaymentFormView {
  const form = byId<HTMLFormElement>('payment-form');
  const salesPoint = byId<HTMLSelectElement>('sales-point');
  const customField = byId('custom-number-field');
  const customNumber = byId<HTMLInputElement>('custom-number');
  const customError = byId('custom-number-error');
  const event = byId<HTMLInputElement>('event');
  const amount = byId<HTMLInputElement>('amount');
  const amountError = byId('amount-error');
  const due = byId<HTMLInputElement>('due');
  const start = byId<HTMLInputElement>('start');
  const startError = byId('start-error');
  const reference = byId<HTMLInputElement>('reference');
  const referenceError = byId('reference-error');
  const lock = byId<HTMLInputElement>('lock');

  let points: readonly SalesPoint[] = [];

  due.min = toIsoDate(new Date());

  const isCustom = () => salesPoint.value === OTHER_SALES_POINT;
  const syncCustomField = () => { customField.hidden = !isCustom(); };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', onChange);
  salesPoint.addEventListener('change', () => {
    syncCustomField();
    if (isCustom()) customNumber.focus();
    onChange();
  });
  lock.addEventListener('change', onChange);
  const clearStartError = () => setError(start, startError, undefined);
  start.addEventListener('input', clearStartError);
  due.addEventListener('input', clearStartError);

  const setError = (input: HTMLInputElement, msgEl: HTMLElement, msg: string | undefined) => {
    msgEl.textContent = msg ?? '';
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  };

  return {
    read() {
      const custom = isCustom();
      return {
        phone: custom ? customNumber.value : salesPoint.value,
        customPhone: custom,
        amount: amount.value,
        event: event.value,
        due: due.value,
        reference: reference.value,
        lock: lock.checked,
      };
    },

    readStart() {
      return start.value;
    },

    showStartError(msg) {
      setError(start, startError, msg);
    },

    setSalesPoints(next) {
      const previous = salesPoint.value;
      points = next;
      salesPoint.replaceChildren(
        ...next.map((sp) => new Option(`${sp.label} · ${sp.number}`, sp.number)),
        new Option('Muu numero…', OTHER_SALES_POINT),
      );
      salesPoint.value = [...salesPoint.options].some((o) => o.value === previous) ? previous : salesPoint.options[0]!.value;
      syncCustomField();
    },

    load(p) {
      const known = points.some((sp) => sp.number === p.phone);
      salesPoint.value = known ? p.phone : OTHER_SALES_POINT;
      customNumber.value = known ? '' : p.phone;
      syncCustomField();
      amount.value = String(p.amount).replace('.', ',');
      event.value = p.event;
      due.value = p.due;
      start.value = p.start ?? '';
      setError(start, startError, undefined);
      reference.value = p.reference;
      lock.checked = p.lock;
    },

    reset() {
      form.reset();
      salesPoint.value = salesPoint.options[0]!.value;
      syncCustomField();
      setError(start, startError, undefined);
    },

    showValidation(v) {
      setError(amount, amountError, v.errors.amount);
      setError(customNumber, customError, v.errors.phone);
      setError(reference, referenceError, v.errors.reference);
    },

    focusAmount() {
      amount.focus({ preventScroll: true });
    },
  };
}
