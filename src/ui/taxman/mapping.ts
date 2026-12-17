/** The column → role editor and the registrant preview for one event's registration file. */
import { parseAmount } from '../../domain/amount';
import { formatCents } from '../../domain/bookkeeping/values';
import { previewColumns, suggestPrices, type FormMapping } from '../../domain/taxman/mapping';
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

/**
 * The mapping after `header` got `role`; a column that becomes a price column gets suggested prices. Making a column a
 * price column, or no longer one, takes the price confirmation away.
 */
function withRole(a: MappingArgs, header: string, role: Role): FormMapping {
  const roles = { ...a.mapping.roles, [header]: role };
  const prices = { ...a.mapping.prices };
  if (role === 'price') {
    const col = a.sheet.header.indexOf(header);
    const suggested = suggestPrices(distinctValues(a.sheet, col), a.event.pricesCents);
    prices[header] = { ...suggested, ...(a.mapping.prices[header] ?? {}) };
  } else delete prices[header];
  const touchesPrice = ((a.mapping.roles[header] ?? 'ignore') === 'price') !== (role === 'price');
  return { roles, prices, pricesConfirmed: touchesPrice ? false : a.mapping.pricesConfirmed };
}

/** A typed amount is the treasurer's own: it confirms the prices. */
function withPrice(a: MappingArgs, header: string, value: string, cents: number | null): FormMapping {
  return {
    roles: a.mapping.roles,
    prices: { ...a.mapping.prices, [header]: { ...(a.mapping.prices[header] ?? {}), [value]: cents } },
    pricesConfirmed: true,
  };
}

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
  select.addEventListener('change', () => a.onChange(withRole(a, header, select.value as Role)));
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
    // Until the prices are confirmed, every amount shown is a suggestion (from the answer text or an older mapping).
    const suggestion = cents !== null && multiPrice(a) && !a.mapping.pricesConfirmed;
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
        a.onChange(withPrice(a, header, value, Math.round(parsed.value * 100)));
      } else {
        if (input.value.trim() === '') invalidPrices.delete(key);
        else invalidPrices.set(key, { raw: input.value, error: parsed.error });
        a.onChange(withPrice(a, header, value, null));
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

/** "Vahvista summat" with the reason the payments wait, or the note that the prices are confirmed. */
function confirmation(a: MappingArgs, reason: string | null): HTMLElement | null {
  if (!multiPrice(a) || !a.sheet.header.some((h) => a.mapping.roles[h] === 'price')) return null;
  const focusKey = { ref: a.event.reference, action: 'confirm' };
  if (reason === null) {
    // Takes focus after "Vahvista summat", whose button is gone then.
    return el('p', { className: 'bk-hint', attrs: { tabindex: '-1' }, dataset: focusKey, text: 'Summat vahvistettu.' });
  }
  const box = callout('neutral', reason);
  const confirm = el('button', { className: 'btn btn--primary btn--sm', attrs: { type: 'button' }, dataset: focusKey, text: 'Vahvista summat' });
  confirm.addEventListener('click', () => a.onChange({ ...a.mapping, pricesConfirmed: true }));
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
  if (built.warnings.length > 0) out.push(callout('warn', 'Huomioitavaa:', built.warnings));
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
