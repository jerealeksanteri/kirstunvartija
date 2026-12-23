/** The column → role editor and the registrant preview for one event's registration file. */
import { parseAmount } from '../../domain/amount';
import { formatCents } from '../../domain/bookkeeping/values';
import { changePrice, changeRole, confirmPrices, previewColumns, pricesComplete, type FormMapping } from '../../domain/taxman/mapping';
import { buildRegistrants, previewRegistrants } from '../../domain/taxman/registrations';
import type { Role } from '../../domain/taxman/settings';
import type { TaxEvent } from '../../domain/taxman/events';
import type { Sheet } from '../../domain/taxman/xlsx';
import { texts } from '../../texts';
import { el, icon } from '../dom';

export interface MappingArgs {
  readonly event: TaxEvent;
  readonly sheet: Sheet;
  readonly mapping: FormMapping;
  readonly notes: readonly string[];
  onChange(m: FormMapping): void;
  onSaveTemplate(name: string): void;
}

/** The roles in the order of the list. */
const ROLES: readonly Role[] = ['ignore', 'email', 'name1', 'name2', 'name3', 'price', 'payerName', 'id'];
const PREVIEW_LIMIT = 50;
const SEP = '\u0000';

/** Price inputs the user typed that did not parse: shown again after a re-render (the stored value is null). */
const invalidPrices = new Map<string, { raw: string; error: string }>();

/** Forgets the invalid price inputs; called when the files are cleared or the page is left. */
export function clearInvalidPrices(): void {
  invalidPrices.clear();
}

export function callout(tone: 'warn' | 'error' | 'neutral', title: string, lines: readonly string[] = []): HTMLElement {
  const body = el('div', { className: 'callout__body' }, [el('p', { className: 'callout__title', text: title })]);
  if (lines.length > 0) body.append(el('ul', { className: 'callout__list' }, lines.map((l) => el('li', { text: l }))));
  return el('div', { className: `callout callout--${tone} callout--note` }, [icon(tone === 'neutral' ? 'info' : 'alert'), body]);
}

const distinctValues = (sheet: Sheet, col: number): string[] => [...new Set(sheet.rows.map((r) => r[col] ?? ''))];

/** Prices matter only for an event with several prices; with one price the price step is skipped. */
const multiPrice = (a: MappingArgs) => a.event.pricesCents.length >= 2;

function roleSelect(a: MappingArgs, header: string): HTMLElement {
  const select = el('select', {
    className: 'input',
    attrs: { 'aria-label': texts.taxman.mapping.roleOf(header) },
    dataset: { ref: a.event.id, action: `role${SEP}${header}` },
  });
  for (const role of ROLES) select.append(el('option', { text: texts.taxman.mapping.roles[role], attrs: { value: role } }));
  select.value = a.mapping.roles[header] ?? 'ignore';
  select.addEventListener('change', () => a.onChange(changeRole(a.mapping, a.sheet, a.event, header, select.value as Role)));
  return el('div', { className: 'select' }, [select, icon('chevron', 'icon select__chevron')]);
}

function columnsTable(a: MappingArgs): HTMLElement {
  const words = texts.taxman.mapping;
  const rows = previewColumns(a.sheet).map((c) => {
    const name = el('td', { className: 'is-strong' }, [c.header]);
    if (c.login) name.append(el('span', { className: 'is-muted', text: ` ${words.login}` }));
    const examples = c.examples.length > 0 ? c.examples.join(' · ') : '—';
    return el('tr', {}, [
      name,
      el('td', { className: 'is-muted bk-private', text: examples }),
      el('td', {}, [roleSelect(a, c.header)]),
    ]);
  });
  return el('div', { className: 'table-wrap' }, [
    el('table', { className: 'table' }, [
      el('thead', {}, [el('tr', {}, [el('th', { text: words.column }), el('th', { text: words.examples }), el('th', { text: words.role })])]),
      el('tbody', {}, rows),
    ]),
  ]);
}

function priceTable(a: MappingArgs, header: string): HTMLElement {
  const words = texts.taxman.mapping;
  const col = a.sheet.header.indexOf(header);
  const stored = a.mapping.prices[header] ?? {};
  const rows = distinctValues(a.sheet, col).map((value) => {
    const key = [a.event.id, header, value].join(SEP);
    const label = value === '' ? words.blank : value;
    const cents = stored[value] ?? null;
    const bad = cents === null ? invalidPrices.get(key) : undefined;
    // An amount taken from the answer text (or an older mapping) until "Vahvista summat"; a typed amount is the user's own.
    const suggestion = cents !== null && multiPrice(a) && !a.mapping.pricesConfirmed && (a.mapping.suggested[header] ?? []).includes(value);
    const input = el('input', {
      className: 'input input--num',
      attrs: {
        type: 'text', inputmode: 'decimal', autocomplete: 'off',
        'aria-label': suggestion ? words.suggestedAmountOf(header, label) : words.amountOf(header, label),
      },
      dataset: { ref: a.event.id, action: `price${SEP}${header}${SEP}${value}` },
    });
    input.value = bad ? bad.raw : cents === null ? '' : formatCents(cents);
    const msg = el('p', { className: 'field__msg field__msg--error', text: bad?.error ?? '' });
    if (bad?.error) input.setAttribute('aria-invalid', 'true');
    input.addEventListener('change', () => {
      const parsed = parseAmount(input.value);
      if (parsed.ok) {
        invalidPrices.delete(key);
        a.onChange(changePrice(a.mapping, header, value, Math.round(parsed.value * 100)));
      } else {
        if (input.value.trim() === '') invalidPrices.delete(key);
        else invalidPrices.set(key, { raw: input.value, error: parsed.error });
        a.onChange(changePrice(a.mapping, header, value, null));
      }
    });
    const amount = el('div', { className: 'tx-price' }, [el('div', { className: 'input-group' }, [input, el('span', { className: 'input-group__addon', text: '€' })])]);
    if (suggestion) amount.append(el('span', { className: 'badge', dataset: { tone: 'neutral' }, attrs: { 'aria-hidden': 'true' }, text: words.suggestion }));
    return el('tr', {}, [
      el('td', { className: value === '' ? 'is-muted' : 'is-strong bk-private', text: label }),
      el('td', {}, [el('div', { className: 'field' }, [amount, msg])]),
    ]);
  });
  return el('div', { className: 'tx-prices' }, [
    el('p', { className: 'tx-range__title', text: words.priceTitle(header) }),
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'table' }, [
        el('thead', {}, [el('tr', {}, [el('th', { text: words.answer }), el('th', { text: words.amount })])]),
        el('tbody', {}, rows),
      ]),
    ]),
  ]);
}

/** Where focus goes after "Vahvista summat", whose button is gone then. */
const confirmFocus = (a: MappingArgs) => ({ ref: a.event.id, action: 'confirm' });

/**
 * "Vahvista summat" with the reason the payments wait, or, once confirmed and every option has an amount, the note
 * that the prices are confirmed (with an amount missing, the warnings speak instead).
 */
function confirmation(a: MappingArgs, reason: string | null): HTMLElement | null {
  if (!multiPrice(a) || !a.sheet.header.some((h) => a.mapping.roles[h] === 'price')) return null;
  if (reason === null) {
    if (!pricesComplete(a.mapping, a.sheet)) return null;
    return el('p', { className: 'bk-hint', attrs: { tabindex: '-1' }, dataset: confirmFocus(a), text: texts.taxman.mapping.confirmed });
  }
  const box = callout('neutral', reason);
  const confirm = el('button', { className: 'btn btn--primary btn--sm', attrs: { type: 'button' }, dataset: confirmFocus(a), text: texts.taxman.mapping.confirm });
  confirm.addEventListener('click', () => a.onChange(confirmPrices(a.mapping)));
  box.querySelector('.callout__body')?.append(el('div', { className: 'tx-confirm' }, [confirm]));
  return box;
}

function preview(a: MappingArgs): HTMLElement[] {
  const words = texts.taxman.mapping;
  const built = previewRegistrants(a.sheet, a.mapping, a.event);
  if (!built.ready) return [callout('neutral', built.reason)];
  const checked = buildRegistrants(a.sheet, a.mapping, a.event);
  const out: HTMLElement[] = [];
  const confirm = confirmation(a, checked.ready ? null : checked.reason);
  if (confirm) out.push(confirm);
  if (built.warnings.length > 0) {
    const warnings = callout('warn', texts.bookkeeping.summary.noteTitle, built.warnings);
    // Confirmed with an amount missing: no "Summat vahvistettu.", so the warnings take focus after the button.
    if (checked.ready && !confirm && multiPrice(a)) {
      Object.assign(warnings.dataset, confirmFocus(a));
      warnings.setAttribute('tabindex', '-1');
    }
    out.push(warnings);
  }
  const shown = built.registrants.slice(0, PREVIEW_LIMIT);
  const rows = shown.map((r) =>
    el('tr', {}, [
      el('td', { className: 'bk-private', text: r.displayName || '—' }),
      el('td', { className: 'bk-private', text: r.email || '—' }),
      el('td', { className: 'is-num', text: r.expectedCents === null ? '—' : `${formatCents(r.expectedCents)} €` }),
    ]),
  );
  const more = built.registrants.length - shown.length;
  out.push(
    el('p', { className: 'tx-range__title', text: words.preview(built.registrants.length) }),
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'table' }, [
        el('thead', {}, [el('tr', {}, [el('th', { text: texts.taxman.columns.name }), el('th', { text: texts.taxman.columns.email }), el('th', { className: 'is-num', text: words.expected })])]),
        el('tbody', {}, rows),
      ]),
    ]),
  );
  if (more > 0) out.push(el('p', { className: 'panel__desc', text: words.more(more) }));
  return out;
}

function templateForm(a: MappingArgs): HTMLElement {
  const words = texts.taxman.mapping;
  const id = `tx-tpl-${a.event.id}`;
  const input = el('input', { className: 'input', attrs: { type: 'text', id, autocomplete: 'off' } });
  const msg = el('p', { className: 'field__msg field__msg--error' });
  const save = el('button', { className: 'btn btn--secondary', attrs: { type: 'button' }, text: texts.common.save });
  const submit = () => {
    const name = input.value.trim();
    if (name === '') {
      msg.textContent = words.noTemplateName;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    a.onSaveTemplate(name);
  };
  save.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  });
  input.addEventListener('input', () => {
    msg.textContent = '';
    input.removeAttribute('aria-invalid');
  });
  return el('div', { className: 'tx-template' }, [
    el('p', { className: 'tx-range__title', text: words.saveTemplate }),
    el('div', { className: 'field' }, [
      el('label', { className: 'field__label', attrs: { for: id }, text: words.templateName }),
      el('div', { className: 'tx-template__row' }, [input, save]),
      msg,
    ]),
  ]);
}

export function renderMapping(host: HTMLElement, a: MappingArgs): void {
  const priceHeaders = a.sheet.header.filter((h) => a.mapping.roles[h] === 'price');
  const out: HTMLElement[] = [];
  if (a.notes.length > 0) out.push(callout('neutral', texts.bookkeeping.summary.noteTitle, a.notes));
  out.push(
    el('p', { className: 'tx-range__title', text: texts.taxman.mapping.title(a.event.title, a.sheet.rows.length) }),
    columnsTable(a),
    ...priceHeaders.map((h) => priceTable(a, h)),
    ...preview(a),
    templateForm(a),
  );
  host.replaceChildren(...out);
}
