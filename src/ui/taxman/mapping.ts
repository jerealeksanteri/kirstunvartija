/** The column → role editor and the registrant preview for one event's registration file. */
import { parseAmount } from '../../domain/amount';
import { formatCents } from '../../domain/bookkeeping/values';
import { changePrice, changeRole, confirmPrices, previewColumns, pricesComplete, type FormMapping } from '../../domain/taxman/mapping';
import { buildRegistrants, previewRegistrants } from '../../domain/taxman/registrations';
import type { Role } from '../../domain/taxman/settings';
import type { TaxEvent } from '../../domain/taxman/events';
import type { Sheet } from '../../domain/taxman/xlsx';
import { el, icon } from '../dom';

export interface MappingArgs {
  readonly event: TaxEvent;
  readonly sheet: Sheet;
  readonly mapping: FormMapping;
  readonly notes: readonly string[];
  onChange(m: FormMapping): void;
  onSaveTemplate(name: string): void;
}

const ROLE_LABELS: readonly (readonly [Role, string])[] = [
  ['ignore', 'Ohita'],
  ['email', 'Sähköposti'],
  ['name1', 'Nimi, lähde 1'],
  ['name2', 'Nimi, lähde 2'],
  ['name3', 'Nimi, lähde 3'],
  ['price', 'Hintaluokka'],
  ['payerName', 'Maksajan nimi'],
  ['id', 'Tunnus'],
];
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
    attrs: { 'aria-label': `Rooli: ${header}` },
    dataset: { ref: a.event.reference, action: `role${SEP}${header}` },
  });
  for (const [role, label] of ROLE_LABELS) select.append(el('option', { text: label, attrs: { value: role } }));
  select.value = a.mapping.roles[header] ?? 'ignore';
  select.addEventListener('change', () => a.onChange(changeRole(a.mapping, a.sheet, a.event, header, select.value as Role)));
  return el('div', { className: 'select' }, [select, icon('chevron', 'icon select__chevron')]);
}

function columnsTable(a: MappingArgs): HTMLElement {
  const rows = previewColumns(a.sheet).map((c) => {
    const name = el('td', { className: 'is-strong' }, [c.header]);
    if (c.login) name.append(el('span', { className: 'is-muted', text: ' (kirjautuminen)' }));
    const examples = c.examples.length > 0 ? c.examples.join(' · ') : '—';
    return el('tr', {}, [
      name,
      el('td', { className: 'is-muted bk-private', text: examples }),
      el('td', {}, [roleSelect(a, c.header)]),
    ]);
  });
  return el('div', { className: 'table-wrap' }, [
    el('table', { className: 'table' }, [
      el('thead', {}, [el('tr', {}, [el('th', { text: 'Sarake' }), el('th', { text: 'Esimerkit' }), el('th', { text: 'Rooli' })])]),
      el('tbody', {}, rows),
    ]),
  ]);
}

function priceTable(a: MappingArgs, header: string): HTMLElement {
  const col = a.sheet.header.indexOf(header);
  const stored = a.mapping.prices[header] ?? {};
  const rows = distinctValues(a.sheet, col).map((value) => {
    const key = [a.event.reference, header, value].join(SEP);
    const cents = stored[value] ?? null;
    const bad = cents === null ? invalidPrices.get(key) : undefined;
    // An amount taken from the answer text (or an older mapping) until "Vahvista summat"; a typed amount is the user's own.
    const suggestion = cents !== null && multiPrice(a) && !a.mapping.pricesConfirmed && (a.mapping.suggested[header] ?? []).includes(value);
    const input = el('input', {
      className: 'input input--num',
      attrs: {
        type: 'text', inputmode: 'decimal', autocomplete: 'off',
        'aria-label': `Summa: ${header}, ${value === '' ? '(tyhjä)' : value}${suggestion ? ' (ehdotus)' : ''}`,
      },
      dataset: { ref: a.event.reference, action: `price${SEP}${header}${SEP}${value}` },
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
    const label = value === '' ? '(tyhjä)' : value;
    const amount = el('div', { className: 'tx-price' }, [el('div', { className: 'input-group' }, [input, el('span', { className: 'input-group__addon', text: '€' })])]);
    if (suggestion) amount.append(el('span', { className: 'badge', dataset: { tone: 'neutral' }, attrs: { 'aria-hidden': 'true' }, text: 'ehdotus' }));
    return el('tr', {}, [
      el('td', { className: value === '' ? 'is-muted' : 'is-strong bk-private', text: label }),
      el('td', {}, [el('div', { className: 'field' }, [amount, msg])]),
    ]);
  });
  return el('div', { className: 'tx-prices' }, [
    el('p', { className: 'tx-range__title', text: `Hintaluokka: ${header}` }),
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'table' }, [
        el('thead', {}, [el('tr', {}, [el('th', { text: 'Arvo' }), el('th', { text: 'Summa' })])]),
        el('tbody', {}, rows),
      ]),
    ]),
  ]);
}

/** Where focus goes after "Vahvista summat", whose button is gone then. */
const confirmFocus = (a: MappingArgs) => ({ ref: a.event.reference, action: 'confirm' });

/**
 * "Vahvista summat" with the reason the payments wait, or, once confirmed and every option has an amount, the note
 * that the prices are confirmed (with an amount missing, the warnings speak instead).
 */
function confirmation(a: MappingArgs, reason: string | null): HTMLElement | null {
  if (!multiPrice(a) || !a.sheet.header.some((h) => a.mapping.roles[h] === 'price')) return null;
  if (reason === null) {
    if (!pricesComplete(a.mapping, a.sheet)) return null;
    return el('p', { className: 'bk-hint', attrs: { tabindex: '-1' }, dataset: confirmFocus(a), text: 'Summat vahvistettu.' });
  }
  const box = callout('neutral', reason);
  const confirm = el('button', { className: 'btn btn--primary btn--sm', attrs: { type: 'button' }, dataset: confirmFocus(a), text: 'Vahvista summat' });
  confirm.addEventListener('click', () => a.onChange(confirmPrices(a.mapping)));
  box.querySelector('.callout__body')?.append(el('div', { className: 'tx-confirm' }, [confirm]));
  return box;
}

function preview(a: MappingArgs): HTMLElement[] {
  const built = previewRegistrants(a.sheet, a.mapping, a.event);
  if (!built.ready) return [callout('neutral', built.reason)];
  const checked = buildRegistrants(a.sheet, a.mapping, a.event);
  const out: HTMLElement[] = [];
  const confirm = confirmation(a, checked.ready ? null : checked.reason);
  if (confirm) out.push(confirm);
  if (built.warnings.length > 0) {
    const warnings = callout('warn', 'Huomioitavaa:', built.warnings);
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
    el('p', { className: 'tx-range__title', text: `Esikatselu (${built.registrants.length} ilmoittautunutta)` }),
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'table' }, [
        el('thead', {}, [el('tr', {}, [el('th', { text: 'Nimi' }), el('th', { text: 'Sähköposti' }), el('th', { className: 'is-num', text: 'Odotettu summa' })])]),
        el('tbody', {}, rows),
      ]),
    ]),
  );
  if (more > 0) out.push(el('p', { className: 'panel__desc', text: `… ja ${more} muuta` }));
  return out;
}

function templateForm(a: MappingArgs): HTMLElement {
  const id = `tx-tpl-${a.event.reference}`;
  const input = el('input', { className: 'input', attrs: { type: 'text', id, autocomplete: 'off' } });
  const msg = el('p', { className: 'field__msg field__msg--error' });
  const save = el('button', { className: 'btn btn--secondary', attrs: { type: 'button' }, text: 'Tallenna' });
  const submit = () => {
    const name = input.value.trim();
    if (name === '') {
      msg.textContent = 'Anna pohjalle nimi.';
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
    el('p', { className: 'tx-range__title', text: 'Tallenna pohjaksi' }),
    el('div', { className: 'field' }, [
      el('label', { className: 'field__label', attrs: { for: id }, text: 'Pohjan nimi' }),
      el('div', { className: 'tx-template__row' }, [input, save]),
      msg,
    ]),
  ]);
}

export function renderMapping(host: HTMLElement, a: MappingArgs): void {
  const priceHeaders = a.sheet.header.filter((h) => a.mapping.roles[h] === 'price');
  const out: HTMLElement[] = [];
  if (a.notes.length > 0) out.push(callout('neutral', 'Huomioitavaa:', a.notes));
  out.push(
    el('p', { className: 'tx-range__title', text: `${a.event.name}: ilmoittautumiset (${a.sheet.rows.length} vastausta)` }),
    columnsTable(a),
    ...priceHeaders.map((h) => priceTable(a, h)),
    ...preview(a),
    templateForm(a),
  );
  host.replaceChildren(...out);
}
