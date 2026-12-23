/**
 * Perintä: the people whose payment the treasurer is waiting for. The page is drawn again on every change of the
 * store, whoever made it; a form that is open in another row moves to the new row as it is.
 */
import { centsForClipboard } from '../../domain/bookkeeping/values';
import {
  addContact, canResolve, checkContactDate, closeDebt, debtGroups, defaultMessage, editDebt, removeContact,
  type CloseReason, type ContactType, type Debt, type DebtRow,
} from '../../domain/debts';
import { toIsoDate } from '../../domain/format';
import { bccLine } from '../../domain/taxman/messages';
import { copyText } from '../../services/clipboard';
import type { AppStore } from '../../services/store';
import { askConfirm, type Tick } from '../confirm';
import { byId, el, icon, setEnabled, setFieldError } from '../dom';
import { openInline } from '../inline';
import { messageTemplates } from '../taxman/copy';
import { toast } from '../toast';
import { closeQuestion, CONTACT_LABELS, contactText, debtMessage, euros, historyLine, shownName, stillOpen, totalLine } from './rows';

export interface DebtsView {
  /** Goes to the case `debtId`; an unknown one is ignored. */
  open(debtId: string | null): void;
  close(): void;
}

type MessageType = 'reminder' | 'collection';

const EMPTY = 'Ei avoimia perintätapauksia. Siirrä maksamaton ilmoittautunut perintään Maksuvalvonnan tuloksista.';
const RESOLVE_LABEL = 'Merkitse myös selvitetyksi Maksuvalvonnassa';
const RESOLVE_HINT =
  'Henkilö ei silloin palaa maksamattomiin. Maksuvalvonta säilyttää hänen tunnisteensa, yleensä sähköpostin, joskus nimen, ' +
  'kunnes tapahtuma merkitään tarkistetuksi.';
const CLOSED: Record<CloseReason, string> = {
  paid: 'Merkitty maksetuksi. Tiedot poistettu.',
  waived: 'Saatavasta luovuttu. Tiedot poistettu.',
};
const GROUPS = [{ key: 'waiting', title: 'Odottaa maksua' }, { key: 'none', title: 'Ei yhteyttä' }] as const;

const today = () => toIsoDate(new Date());
const priv = (text: string, className = '') => el('span', { className: `bk-private ${className}`.trim(), text });

function button(label: string, kind: 'primary' | 'secondary' | 'ghost', action: string, onClick: () => void, aria?: string): HTMLButtonElement {
  const b = el('button', { className: `btn btn--${kind} btn--sm`, text: label, attrs: { type: 'button', ...(aria ? { 'aria-label': aria } : {}) }, dataset: { action } });
  b.addEventListener('click', onClick);
  return b;
}

function select(options: readonly ContactType[], value: ContactType): { node: HTMLElement; input: HTMLSelectElement } {
  const input = el('select', { className: 'input' }, options.map((o) => el('option', { text: CONTACT_LABELS[o], attrs: { value: o } })));
  input.value = value;
  return { node: el('div', { className: 'select' }, [input, icon('chevron', 'icon select__chevron')]), input };
}

function field(label: string, control: HTMLElement, error?: HTMLElement): HTMLElement {
  return el('div', { className: 'field' }, [
    el('label', { className: 'field__label', text: label, attrs: { for: control.id } }),
    control.closest('.select') ?? control,
    error,
  ]);
}

/** The error text of `input`, which gets the id the label and the error refer to. */
function errorOf(input: HTMLInputElement, id: string): HTMLElement {
  input.id = id;
  input.setAttribute('aria-describedby', `${id}-error`);
  return el('p', { className: 'field__msg field__msg--error', attrs: { id: `${id}-error`, 'aria-live': 'polite' } });
}

function inlineForm(label: string, fields: HTMLElement[], close: () => void, onSave: () => void): HTMLElement {
  const form = el('form', { className: 'tx-inline dt-form', attrs: { novalidate: '', 'aria-label': label } }, [
    ...fields,
    el('div', { className: 'dt-form__buttons' }, [
      el('button', { className: 'btn btn--primary btn--sm', text: 'Tallenna', attrs: { type: 'submit' } }),
      button('Peruuta', 'ghost', 'cancel', close),
    ]),
  ]);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    onSave();
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  return form;
}

function copy(text: string, done: string): void {
  if (text === '') {
    toast('Ei kopioitavaa.', { tone: 'info' });
    return;
  }
  void copyText(text).then((ok) => (ok ? toast(done) : toast('Kopiointi ei onnistunut.', { tone: 'error' })));
}

function copyButton(what: string, text: string): HTMLButtonElement {
  const b = el('button', {
    className: 'btn btn--ghost btn--icon bk-copy',
    attrs: { type: 'button', 'aria-label': `Kopioi ${what}: ${text}`, title: 'Kopioi' },
    dataset: { action: `copy-${what}` },
  }, [icon('copy')]);
  b.addEventListener('click', () => copy(text, 'Kopioitu'));
  return b;
}

export function createDebtsView(deps: {
  store: AppStore;
  hasTaxmanFiles(): boolean;
  /** The case's registrant in Maksuvalvonta's results: null when nobody, undefined when there are no results. */
  registrantOf(debt: Debt): string | null | undefined;
}): DebtsView {
  const { store } = deps;
  const view = byId('debts-view');
  const title = byId('debts-title');
  const total = byId('dt-total');
  const back = byId('dt-back');
  const tools = byId('dt-tools');
  const list = byId('dt-list');

  let active = false;
  let groups: ReturnType<typeof debtGroups> = { waiting: [], none: [] };
  let selected = new Set<string>();
  /** The messages the treasurer has chosen, by case; the others follow the contacts. */
  const messages = new Map<string, MessageType>();
  /** Cases whose contacts are listed one by one. */
  const opened = new Set<string>();

  const rows = (): DebtRow[] => [...groups.waiting, ...groups.none];
  const find = (id: string) => rows().find((r) => r.debt.id === id);
  const messageOf = (debt: Debt): MessageType => messages.get(debt.id) ?? defaultMessage(debt);
  const chosen = (): Debt[] => rows().map((r) => r.debt).filter((d) => selected.has(d.id));

  /* ---------- Focus ---------- */
  const rowOf = (id: string) => [...list.querySelectorAll<HTMLElement>('[data-debt]')].find((n) => n.dataset.debt === id);

  /**
   * The row is focusable only while the app has it focused. Otherwise a click on a button in it would focus the whole
   * row in WebKit, which does not focus buttons on a click.
   */
  function focusWhole(row: HTMLElement): void {
    row.tabIndex = -1;
    row.addEventListener('blur', () => row.removeAttribute('tabindex'), { once: true });
    row.focus();
  }

  /** To a control of the row, or to the row itself when it does not have it. */
  function focusRow(id: string, action: string | null): void {
    const row = rowOf(id);
    const control = [...(row?.querySelectorAll<HTMLElement>('[data-action]') ?? [])].find((n) => n.dataset.action === action);
    if (row && !control) focusWhole(row);
    else (control ?? title).focus();
  }

  /** Keeps focus where it is over a render: in the same element, or in the one that took its place. */
  function keepFocus(draw: () => void): void {
    const now = document.activeElement;
    if (!(now instanceof HTMLElement) || !view.contains(now)) return draw();
    const id = now.closest<HTMLElement>('[data-debt]')?.dataset.debt;
    const { action } = now.dataset;
    draw();
    if (now.isConnected) now.focus();
    else if (id !== undefined) {
      if (rowOf(id)) focusRow(id, action ?? null);
    } else [...list.querySelectorAll<HTMLElement>('[data-action]')].find((n) => n.dataset.action === action)?.focus();
  }

  /* ---------- Forms ---------- */
  /** The form is closed before the change, so that the render finds the button that opened it. */
  function contactForm(key: string, label: string, type: ContactType, ids: () => readonly string[], close: () => void) {
    const date = el('input', { className: 'input input--num', attrs: { type: 'date', max: today() } });
    date.value = today();
    const error = errorOf(date, `dt-date-${key}`);
    const way = select(['reminder', 'collection', 'other'], type);
    way.input.id = `dt-type-${key}`;
    const node = inlineForm(label, [field('Päivä', date, error), field('Tapa', way.input)], close, () => {
      const problem = checkContactDate(date.value, today());
      setFieldError(date, error, problem ?? undefined);
      if (problem) {
        date.focus();
        return;
      }
      const contact = { date: date.value, type: way.input.value as ContactType };
      close();
      store.update(addContact(store.data, ids(), contact));
    });
    return { node, focus: date };
  }

  function editForm(debt: Debt, close: () => void) {
    const amount = el('input', { className: 'input input--num', attrs: { type: 'text', inputmode: 'decimal', autocomplete: 'off' } });
    amount.value = centsForClipboard(debt.amountCents);
    const error = errorOf(amount, `dt-amount-${debt.id}`);
    const note = el('input', { className: 'input bk-private', attrs: { type: 'text', autocomplete: 'off', id: `dt-note-${debt.id}` } });
    note.value = debt.note;
    const fields = [field('Summa (€)', amount, error), field('Huomautus', note)];
    const node = inlineForm(`Muokkaa: ${shownName(debt)}`, fields, close, () => {
      const out = editDebt(store.data, debt.id, { amount: amount.value, note: note.value });
      setFieldError(amount, error, out.ok ? undefined : out.errors.amount);
      if (!out.ok) {
        amount.focus();
        return;
      }
      close();
      store.update(out.data);
    });
    return { node, focus: amount };
  }

  /* ---------- Actions ---------- */
  async function closeCase(id: string, reason: CloseReason): Promise<void> {
    const row = find(id);
    if (!row) return;
    // The id of the transfer can belong to another person now, so the results are asked when there are any.
    const registrant = deps.registrantOf(row.debt);
    const tick: Tick | undefined = registrant !== null && canResolve(store.data, row.debt, registrant)
      ? { label: RESOLVE_LABEL, hint: RESOLVE_HINT, value: reason === 'waived' }
      : undefined;
    if (!(await askConfirm(closeQuestion(reason, row), tick)) || !active) return;
    const debt = store.data.debts.find((d) => d.id === id);
    if (!debt) return;
    const now = deps.registrantOf(debt);
    const before = rows().map((r) => r.debt.id);
    const at = before.indexOf(id);
    store.update(closeDebt(store.data, id, reason, now !== null && (tick?.value ?? false), now ?? undefined));
    toast(CLOSED[reason]);
    const next = [...before.slice(at + 1), ...before.slice(0, at).reverse()].find((other) => find(other));
    if (next === undefined) title.focus();
    else focusRow(next, null);
  }

  /** `index` is the contact's place in the case, oldest first. */
  async function deleteContact(id: string, index: number): Promise<void> {
    const contact = find(id)?.debt.contacts[index];
    if (!contact) return;
    if (!(await askConfirm(`Poistetaanko yhteydenotto ${contactText(contact)}?`)) || !active) return;
    if (find(id)?.debt.contacts[index] !== contact) return;
    store.update(removeContact(store.data, id, index));
    // The next one on the page is the one before it in time.
    focusRow(id, `contact-${Math.max(index - 1, 0)}`);
  }

  /* ---------- Selection ---------- */
  const count = el('p', { className: 'dt-tools__count' });
  const missing = el('p', { className: 'bk-hint' });
  const bcc = button('Kopioi sähköpostit (BCC)', 'secondary', 'bcc', () =>
    copy(bccLine(chosen().map((d) => d.email)), 'Sähköpostit kopioitu'));
  const contact = button('Merkitse yhteydenotto…', 'secondary', 'contact', () =>
    openInline(toolBox, contact, (close) =>
      contactForm('selected', 'Merkitse yhteydenotto valituille', 'reminder', () => [...selected], close), render),
  'Merkitse yhteydenotto valituille');
  const toolBox = el('div', { className: 'dt-actions' });
  tools.append(count, toolBox, missing);

  function renderTools(): void {
    const people = chosen();
    const without = people.filter((d) => d.email === '');
    tools.hidden = rows().length === 0;
    count.textContent = `Valitut (${people.length})`;
    missing.replaceChildren(...(without.length > 0
      ? [`${without.length} valitulla ei ole sähköpostia: `, priv(without.map(shownName).join(', '))]
      : []));
    // A form for the selected ones has nobody left to be about.
    if (people.length === 0) toolBox.replaceChildren(bcc, contact);
    for (const b of [bcc, contact]) setEnabled(b, people.length > 0);
  }

  function showSelection(): void {
    for (const box of list.querySelectorAll<HTMLInputElement>('input[data-action="select"]')) {
      box.checked = selected.has(box.closest<HTMLElement>('[data-debt]')!.dataset.debt!);
    }
    for (const { key } of GROUPS) {
      const all = list.querySelector<HTMLInputElement>(`input[data-action="all-${key}"]`);
      if (!all) continue;
      const ticked = groups[key].filter((r) => selected.has(r.debt.id)).length;
      all.checked = ticked === groups[key].length;
      all.indeterminate = ticked > 0 && !all.checked;
    }
    renderTools();
  }

  function tickBox(action: string, ids: () => readonly string[], aria?: string): HTMLInputElement {
    const box = el('input', { className: 'bk-noprint', attrs: { type: 'checkbox', ...(aria ? { 'aria-label': aria } : {}) }, dataset: { action } });
    box.addEventListener('change', () => {
      for (const id of ids()) {
        if (box.checked) selected.add(id);
        else selected.delete(id);
      }
      showSelection();
    });
    return box;
  }

  /* ---------- Render ---------- */
  function messageButtons(debt: Debt): HTMLElement {
    const { id } = debt;
    const way = select(['reminder', 'collection'], messageOf(debt));
    way.input.setAttribute('aria-label', `Viesti: ${shownName(debt)}`);
    way.input.dataset.action = 'message';
    way.input.addEventListener('change', () => messages.set(id, way.input.value as MessageType));
    const copyMessage = button('Kopioi viesti', 'secondary', 'copy-message', () => {
      const row = find(id);
      if (row) copy(debtMessage(row, messageTemplates(store.data.settings!), way.input.value as MessageType), 'Viesti kopioitu');
    }, `Kopioi viesti: ${shownName(debt)}`);
    return el('div', { className: 'dt-message' }, [way.node, copyMessage]);
  }

  function actions(debt: Debt): HTMLElement {
    const { id } = debt;
    const who = shownName(debt);
    const box = el('div', { className: 'dt-actions bk-noprint' });
    const contacted = button('Merkitse yhteydenotto…', 'secondary', 'contact', () =>
      openInline(box, contacted, (close) => contactForm(id, `Merkitse yhteydenotto: ${who}`, messageOf(debt), () => [id], close), render),
    `Merkitse yhteydenotto: ${who}`);
    const edit = button('Muokkaa', 'ghost', 'edit', () =>
      openInline(box, edit, (close) => editForm(debt, close), render), `Muokkaa: ${who}`);
    box.append(
      button('Merkitse maksetuksi', 'secondary', 'paid', () => void closeCase(id, 'paid'), `Merkitse maksetuksi: ${who}`),
      contacted,
      messageButtons(debt),
      edit,
      button('Luovu saatavasta', 'ghost', 'waived', () => void closeCase(id, 'waived'), `Luovu saatavasta: ${who}`),
    );
    return box;
  }

  function history(debt: Debt): HTMLElement | null {
    if (debt.contacts.length === 0) return null;
    const items = debt.contacts.map((c, i) =>
      el('li', {}, [contactText(c), button('Poista', 'ghost', `contact-${i}`, () => void deleteContact(debt.id, i), `Poista yhteydenotto: ${contactText(c)}`)]));
    const details = el('details', { className: 'dt-history' }, [
      el('summary', { text: historyLine(debt), dataset: { action: 'history' } }),
      el('ul', {}, items.reverse()),
    ]);
    details.open = opened.has(debt.id);
    details.addEventListener('toggle', () => {
      if (details.open) opened.add(debt.id);
      else opened.delete(debt.id);
    });
    return details;
  }

  function rowItem({ debt, event, others }: DebtRow, form: HTMLElement | undefined): HTMLElement {
    return el('li', { className: 'dt-row', dataset: { debt: debt.id } }, [
      el('div', { className: 'dt-row__head' }, [
        el('div', { className: 'dt-row__name' }, [
          el('label', {}, [tickBox('select', () => [debt.id]), priv(shownName(debt))]),
          debt.name !== '' && copyButton('nimi', debt.name),
        ]),
        priv(debt.email || 'Ei sähköpostia', 'dt-row__email'),
        el('span', { className: 'bk-amount dt-row__amount' }, [euros(debt.amountCents), copyButton('summa', centsForClipboard(debt.amountCents))]),
      ]),
      el('p', { className: 'bk-amount dt-row__event' }, [`${event.title} · viite ${event.reference}`, copyButton('viite', event.reference)]),
      history(debt),
      debt.note !== '' && el('p', { className: 'dt-row__note bk-private', text: `”${debt.note}”` }),
      others.length > 0 && el('p', { className: 'bk-hint', text: `Toinen avoin tapaus: ${others.join(', ')}` }),
      form ?? actions(debt),
    ]);
  }

  function groupPanel(key: 'waiting' | 'none', heading: string, forms: ReadonlyMap<string, HTMLElement>): HTMLElement | false {
    const people = groups[key];
    if (people.length === 0) return false;
    const id = `dt-${key}-title`;
    return el('section', { className: 'panel', attrs: { 'aria-labelledby': id } }, [
      el('div', { className: 'panel__head' }, [
        el('h2', { text: `${heading} (${people.length})`, attrs: { id } }),
        el('label', { className: 'dt-all bk-noprint' }, [
          tickBox(`all-${key}`, () => groups[key].map((r) => r.debt.id), `Valitse kaikki: ${heading}`),
          'Valitse kaikki',
        ]),
      ]),
      el('ul', { className: 'dt-rows' }, people.map((r) => rowItem(r, forms.get(r.debt.id)))),
    ]);
  }

  function render(): void {
    if (!active) return;
    groups = debtGroups(store.data, today());
    selected = stillOpen(selected, store.data.debts);
    total.textContent = totalLine(store.data.debts);
    back.hidden = !deps.hasTaxmanFiles();
    const forms = new Map([...list.querySelectorAll('.dt-form')].map((form) =>
      [form.closest<HTMLElement>('[data-debt]')!.dataset.debt!, form.closest<HTMLElement>('.dt-actions')!]));
    keepFocus(() => {
      const panels = GROUPS.map(({ key, title: heading }) => groupPanel(key, heading, forms)).filter((p) => p !== false);
      list.replaceChildren(...(panels.length > 0 ? panels : [el('p', { className: 'panel dt-empty', text: EMPTY })]));
      showSelection();
    });
  }

  store.onChange(render);

  return {
    open(debtId) {
      active = true;
      render();
      const row = debtId === null ? undefined : rowOf(debtId);
      if (!row) return;
      focusWhole(row);
      row.scrollIntoView({ block: 'center' });
    },
    close() {
      active = false;
      selected.clear();
      messages.clear();
      opened.clear();
      list.replaceChildren();
      toolBox.replaceChildren(bcc, contact);
      missing.replaceChildren();
    },
  };
}
