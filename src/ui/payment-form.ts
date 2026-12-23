import { OTHER_SALES_POINT } from '../config';
import type { Catalogue, LinkItem } from '../domain/catalogue';
import { toIsoDate } from '../domain/format';
import { targetFields, targetGroups, targetInfo, targetKey, targetName, targetOf, type LinkTarget } from '../domain/links';
import type { DraftValidation, PaymentDraft } from '../domain/payment';
import type { SalesPoint } from '../domain/settings';
import { texts } from '../texts';
import { byId, el, setFieldError } from './dom';
import { createWatch, formState } from './unsaved';

export interface PaymentFormView {
  read(): PaymentDraft;
  /** What the payment is for; null until it is chosen. */
  target(): LinkTarget | null;
  /** Rebuilds the sales-point list (after settings change), keeping the selection when possible. */
  setSalesPoints(points: readonly SalesPoint[]): void;
  /** Rebuilds the target list, keeping the selection as long as its event or reference exists. */
  setCatalogue(c: Catalogue): void;
  selectTarget(t: LinkTarget): void;
  /** Shows why the chosen target cannot be used, until the next change. */
  showTargetError(message: string): void;
  /** Fills the form from a saved link. */
  load(link: LinkItem): void;
  reset(): void;
  showValidation(v: DraftValidation): void;
  focusAmount(): void;
  /** The filled-in payment was saved as a link. */
  saved(): void;
  /** Whether something has been typed or chosen since the form was empty, filled from a link or saved as one. */
  hasUnsaved(): boolean;
}

/** Owns the "Maksun tiedot" form: field set-up, reading values, and showing field errors. */
export function createPaymentForm(opts: { onChange(): void; onNewEvent(): void }): PaymentFormView {
  const form = byId<HTMLFormElement>('payment-form');
  const salesPoint = byId<HTMLSelectElement>('sales-point');
  const customField = byId('custom-number-field');
  const customNumber = byId<HTMLInputElement>('custom-number');
  const customError = byId('custom-number-error');
  const targetSelect = byId<HTMLSelectElement>('target');
  const targetInfoLine = byId('target-info');
  const referenceError = byId('reference-error');
  const eventField = byId('event-field');
  const event = byId<HTMLInputElement>('event');
  const amount = byId<HTMLInputElement>('amount');
  const amountError = byId('amount-error');
  const dueField = byId('due-field');
  const due = byId<HTMLInputElement>('due');
  const lock = byId<HTMLInputElement>('lock');

  let points: readonly SalesPoint[] = [];
  let catalogue: Catalogue = { refs: [], events: [], links: [] };
  let target: LinkTarget | null = null;
  /** The listed targets by option value. */
  let listed = new Map<string, LinkTarget>();
  /** The reference's own name, which the form offered when the reference was chosen. */
  let offered = '';

  due.min = toIsoDate(new Date());

  const isCustom = () => salesPoint.value === OTHER_SALES_POINT;
  const syncCustomField = () => { customField.hidden = !isCustom(); };

  /** Only without an event are the name and the due date typed here. */
  function syncTarget(): void {
    targetInfoLine.textContent = targetInfo(catalogue, target);
    eventField.hidden = dueField.hidden = target === null || target.kind === 'event';
  }

  /** Hidden fields count too, because they keep what was typed; only a hidden offered name was not typed by anybody. */
  const watch = createWatch(() => formState([
    salesPoint, customNumber, targetSelect, amount, due, lock,
    { type: event.type, value: eventField.hidden && event.value === offered ? '' : event.value },
  ]));

  function renderTargets(): void {
    const groups = targetGroups(catalogue, target);
    listed = new Map(groups.flatMap((g) => g.options).map((o) => [o.value, o.target]));
    // A target whose event or reference has been deleted is no longer listed.
    if (target && !listed.has(targetKey(target))) target = null;
    targetSelect.replaceChildren(
      new Option(texts.links.targets.choose, ''),
      ...groups.map((g) => el('optgroup', { attrs: { label: g.label } }, g.options.map((o) => new Option(o.label, o.value)))),
    );
    targetSelect.value = target ? targetKey(target) : '';
    syncTarget();
  }

  function choose(next: LinkTarget | null): void {
    if (next) {
      event.value = targetName(catalogue, target, next, event.value);
      offered = targetName(catalogue, null, next, '');
    }
    target = next;
  }

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', opts.onChange);
  salesPoint.addEventListener('change', () => {
    syncCustomField();
    if (isCustom()) customNumber.focus();
    opts.onChange();
  });
  targetSelect.addEventListener('change', () => {
    choose(listed.get(targetSelect.value) ?? null);
    syncTarget();
    opts.onChange();
  });
  byId('target-new').addEventListener('click', opts.onNewEvent);
  lock.addEventListener('change', opts.onChange);

  return {
    read() {
      const custom = isCustom();
      const typed = { name: event.value, due: due.value };
      return {
        phone: custom ? customNumber.value : salesPoint.value,
        customPhone: custom,
        amount: amount.value,
        ...(target ? targetFields(catalogue, target, typed) : { event: '', due: '', reference: '' }),
        lock: lock.checked,
      };
    },

    target: () => target,

    setSalesPoints(next) {
      const previous = salesPoint.value;
      points = next;
      watch.around(() => {
        salesPoint.replaceChildren(
          ...next.map((sp) => new Option(`${sp.label} · ${sp.number}`, sp.number)),
          new Option(texts.links.otherNumber, OTHER_SALES_POINT),
        );
        salesPoint.value = [...salesPoint.options].some((o) => o.value === previous) ? previous : salesPoint.options[0]!.value;
        syncCustomField();
      });
    },

    setCatalogue(next) {
      catalogue = next;
      watch.around(renderTargets);
    },

    selectTarget(next) {
      choose(next);
      renderTargets();
    },

    showTargetError(msg) {
      setFieldError(targetSelect, referenceError, msg);
      targetSelect.focus();
    },

    load(link) {
      const known = points.some((sp) => sp.number === link.phone);
      salesPoint.value = known ? link.phone : OTHER_SALES_POINT;
      customNumber.value = known ? '' : link.phone;
      syncCustomField();
      amount.value = String(link.amountCents / 100).replace('.', ',');
      // The label of an event's link is only its old name.
      event.value = link.eventId ? '' : link.label;
      due.value = link.due;
      lock.checked = link.lock;
      target = targetOf(link);
      renderTargets();
      watch.settle();
    },

    reset() {
      form.reset();
      salesPoint.value = salesPoint.options[0]!.value;
      syncCustomField();
      target = null;
      renderTargets();
      watch.settle();
    },

    showValidation(v) {
      setFieldError(amount, amountError, v.errors.amount);
      setFieldError(customNumber, customError, v.errors.phone);
      setFieldError(targetSelect, referenceError, v.errors.reference);
    },

    focusAmount() {
      amount.focus({ preventScroll: true });
    },

    saved: () => watch.settle(),
    // A link can be saved while a date is half typed, and then the date is not in the link.
    hasUnsaved: () => due.validity.badInput || watch.changed(),
  };
}
