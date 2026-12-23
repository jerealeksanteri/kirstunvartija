/**
 * Maksuvalvonta view: event selection, download instructions and file intake. File contents and selections live in
 * memory only; they are dropped when the route is left (except for the guide and Perintä). Only the manual decisions, the
 * per-event mappings and the status of an event are saved, through the store. The page is drawn again on every change
 * of the store, whoever made it, but while another page is open only when the treasurer comes back.
 */
import type { InputFile } from '../../domain/bookkeeping';
import { formatCents } from '../../domain/bookkeeping/values';
import { addDebts, setDebtAmount, type Debt } from '../../domain/debts';
import { formatDate, toIsoDate } from '../../domain/format';
import { newId } from '../../domain/settings';
import { runTaxman, type RegistrationInput, type TaxmanRun } from '../../domain/taxman';
import { leftOut, leftOutNote, linkDebts, newDebts, noAmountNote, registrantOf, transferQuestion } from '../../domain/taxman/debts';
import { buildEvents, catalogueInputs, downloadRange, otherSalesPoints, reportInstruction, type TaxEvent } from '../../domain/taxman/events';
import { markChecked, reopenEvent } from '../../domain/taxman/lifecycle';
import { completeMapping, suggestMapping, templateFrom, type FormMapping } from '../../domain/taxman/mapping';
import type { EventResult } from '../../domain/taxman/match';
import { buildRegistrants, readRegistrationTable, type Registrant } from '../../domain/taxman/registrations';
import { effectiveSalesPoint, type MappingTemplate } from '../../domain/taxman/settings';
import { addDecision, clearDecisions, decisionCount, removeDecision, setMapping, type Decision, type TaxmanState } from '../../domain/taxman/store';
import { copyText } from '../../services/clipboard';
import type { AppStore } from '../../services/store';
import { askConfirm } from '../confirm';
import { byId, el, icon, type IconName } from '../dom';
import { toast } from '../toast';
import { messageTemplates } from './copy';
import { nextStep, type Cause } from './follow';
import { callout, clearInvalidPrices, renderMapping } from './mapping';
import { renderConflict, renderEventCard, renderUnmatched, type CardContext, type ResultHandlers } from './results';

export interface TaxmanView {
  open(): void;
  close(): void;
  /** Whether leaving the page for good would forget files. */
  hasFiles(): boolean;
  /** The registrant of a collection case in the event's open registration file, null when there is none. */
  registrantOf(debt: Debt): string | null;
}

interface RegistrationEntry extends RegistrationInput {
  readonly notes: readonly string[];
}

const KIND_LABELS = { statement: 'OP:n tiliote', report: 'MobilePay-raportti', unknown: 'Tuntematon' } as const;
const PLACEHOLDER = 'Tulokset näkyvät tässä, kun maksutiedostot ja ilmoittautumiset on lisätty.';
const TODAY_NOTE =
  'Tämän päivän maksut voivat puuttua vielä, ja tilisiirrot näkyvät OP:lla yleensä seuraavana pankkipäivänä. ' +
  'Jos odotat vielä maksuja, aja tarkistus uudelleen myöhemmin.';
const EMPTY_MAPPING: FormMapping = { roles: {}, prices: {}, pricesConfirmed: false, suggested: {} };

const euros = (cents: number) => `${formatCents(cents)} €`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const span = (from: string, to: string) => `${formatDate(from)}–${formatDate(to)}`;

function pill(tone: 'ok' | 'error', iconName: IconName, text: string): HTMLElement {
  return el('span', { className: `status status--${tone}` }, [icon(iconName), text]);
}

/** Wires a drop zone; `onFiles` gets the dropped or picked files. */
function wireDrop(drop: HTMLElement, input: HTMLInputElement, pick: HTMLElement, onFiles: (files: File[]) => void): void {
  pick.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    onFiles(files);
  });
  let depth = 0;
  drop.addEventListener('dragenter', (e) => {
    e.preventDefault();
    depth++;
    drop.classList.add('is-over');
  });
  drop.addEventListener('dragover', (e) => e.preventDefault());
  drop.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) drop.classList.remove('is-over');
  });
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    depth = 0;
    drop.classList.remove('is-over');
    onFiles(Array.from(e.dataTransfer?.files ?? []));
  });
}

/** Tells a control of the results apart from the others, so that it can be found again after a render. */
const controlKey = (n: HTMLElement): string =>
  [n.closest<HTMLElement>('[data-card]')?.dataset.card, n.closest('tr')?.textContent, n.getAttribute('aria-label') ?? n.textContent].join('\u0000');

/** Focusable controls of `box` in tab order (DOM order; none of them use a positive tabindex). */
function tabbables(box: HTMLElement): HTMLElement[] {
  return [...box.querySelectorAll<HTMLElement>('input:not([hidden]):not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex="0"]')];
}

export function createTaxmanView(deps: {
  store: AppStore;
  saveTemplate(t: MappingTemplate): void;
}): TaxmanView {
  const page = byId('taxman-view');
  const eventsBox = byId('tx-events');
  const rangeBox = byId('tx-range');
  const drop = byId('tx-drop');
  const input = byId<HTMLInputElement>('tx-input');
  const pick = byId<HTMLButtonElement>('tx-pick');
  const list = byId('tx-files');
  const clear = byId<HTMLButtonElement>('tx-clear');
  const regBox = byId('tx-registrations');
  const notices = byId('tx-notices');
  const results = byId('tx-results');
  const unmatched = byId('tx-unmatched');

  const { store } = deps;
  /** The view is open only when the settings exist. */
  const settings = () => store.data.settings!;
  const state = () => store.data.taxman;
  let paymentFiles: InputFile[] = [];
  let registrations: Record<string, RegistrationEntry> = {};
  const selected = new Set<string>();
  /** Bumped by every reset so a file read that finishes after leaving the page is ignored. */
  let generation = 0;
  let active = false;
  /** The view itself is changing the store. */
  let own = false;
  /** Something changed while a note was being typed or another page was open, and the page does not show it yet. */
  let waiting = false;
  /** The latest render; every one makes a new run. */
  let shownRun = {};
  let checkedOpen = false;
  /** Files that could not be read while another page was open: told when the treasurer comes back. */
  let unread: string[] = [];
  /** Where focus goes after the next render, when it cannot be read from the focused control. `ref` is an event id. */
  let pendingFocus: { ref: string; action: string } | null = null;
  /** Event id of the result card whose heading takes focus after the next render. */
  let resultFocus: string | null = null;
  /** Tabbable index (within the registrations) of the control a Tab press is moving focus to. */
  let tabTarget: number | null = null;
  /** Events whose per-row message button copies the collection text. */
  const collectionMode = new Set<string>();

  const today = () => toIsoDate(new Date());

  const tellUnread = (name: string) => toast(`Tiedostoa ${name} ei voitu lukea.`, { tone: 'error' });

  async function readBytes(f: File): Promise<Uint8Array | null> {
    const gen = generation;
    try {
      return new Uint8Array(await f.arrayBuffer());
    } catch {
      if (gen === generation) {
        if (page.hidden) unread.push(f.name);
        else tellUnread(f.name);
      }
      return null;
    }
  }

  async function addPaymentFiles(files: readonly File[]): Promise<void> {
    const gen = generation;
    const incoming: InputFile[] = [];
    // Every file goes to the readers, so a wrong one shows its message in the file list instead of vanishing.
    for (const f of files) {
      const bytes = await readBytes(f);
      if (bytes) incoming.push({ name: f.name, bytes });
    }
    if (gen !== generation || incoming.length === 0) return;
    for (const f of incoming) paymentFiles = [...paymentFiles.filter((e) => e.name !== f.name), f];
    follow('own');
  }

  async function addRegistration(event: TaxEvent, files: readonly File[]): Promise<void> {
    // Any file goes to the reader, so a wrong one (for example an old .xls) gets its message.
    const file = files[0];
    if (!file) return;
    const gen = generation;
    const bytes = await readBytes(file);
    if (!bytes || gen !== generation) return;
    const table = readRegistrationTable(file.name, bytes);
    const stored = state().mappings[event.id];
    let mapping = stored ?? EMPTY_MAPPING;
    let notes: readonly string[] = [];
    if (table.ok) {
      const suggestion = suggestMapping(table.sheet, event, settings().taxman.mappingTemplates);
      // The template note is true only when the template was applied, i.e. there is no stored mapping.
      const templateNote = suggestion.templateName === null ? null : `Käytetään pohjaa "${suggestion.templateName}".`;
      notes = stored ? suggestion.notes.filter((n) => n !== templateNote) : suggestion.notes;
      // Headers the stored mapping does not know (a changed form) get the suggested roles.
      mapping = stored ? completeMapping(stored, suggestion.mapping, table.sheet.header) : suggestion.mapping;
    }
    registrations = { ...registrations, [event.id]: { fileName: file.name, table, mapping, notes } };
    follow('own');
  }

  const hasFiles = () => paymentFiles.length > 0 || Object.keys(registrations).length > 0;

  function clearFiles(): void {
    generation++;
    paymentFiles = [];
    registrations = {};
    unread = [];
    clearInvalidPrices();
    input.value = '';
    drop.classList.remove('is-over');
  }

  function reset(): void {
    clearFiles();
    selected.clear();
    active = waiting = false;
    checkedOpen = false;
    pendingFocus = null;
    resultFocus = null;
    shownResults = [];
    collectionMode.clear();
    for (const box of [eventsBox, rangeBox, list, regBox, notices, results, unmatched]) box.replaceChildren();
    clear.hidden = true;
  }

  /* ------------------------------------------------------------ Render */

  /** Re-renders everything; recalculates whenever at least one event is selected. */
  function render(): void {
    if (!active) return;
    waiting = false;
    shownRun = {};
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const explicit = pendingFocus !== null;
    const tabbed = tabTarget;
    tabTarget = null;
    const keep = tabbed !== null ? null : pendingFocus ?? (focused && (eventsBox.contains(focused) || regBox.contains(focused)) && focused.dataset.ref
      ? { ref: focused.dataset.ref, action: focused.dataset.action ?? '' }
      : null);
    pendingFocus = null;
    const events = buildEvents(store.data, today());
    for (const id of [...selected]) {
      if (!events.some((e) => e.id === id && e.selectable)) selected.delete(id);
    }
    const chosen = events.filter((e) => selected.has(e.id));

    renderEvents(events);
    renderRange(chosen);
    const run = chosen.length > 0 ? runTaxman(inputFor(chosen)) : null;
    renderFiles(run);
    renderRegistrations(chosen);
    renderResults(run, events);
    // A blur-triggered re-render lets the browser finish moving focus first, so it never pulls focus back.
    if (keep) {
      if (explicit) restoreFocus(keep);
      else window.setTimeout(() => active && restoreFocus(keep), 0);
    }
    if (tabbed !== null) {
      // A committed field is re-rendered while Tab moves focus, so focus fell to <body>: put it on the field tabbed to.
      window.setTimeout(() => {
        const now = document.activeElement;
        if (!active || (now !== null && now !== document.body)) return;
        tabbables(regBox)[tabbed]?.focus();
      }, 0);
    }
    focusResult();
    clear.hidden = !hasFiles();
  }

  /** Makes the view's own change, which is shown at once: the form it came from is done. */
  function change(make: () => void): void {
    own = true;
    try {
      make();
    } finally {
      own = false;
    }
  }

  /** A note or a registrant is being chosen in the results; a render would close the form. */
  const formOpen = () => results.querySelector('.tx-inline') !== null || unmatched.querySelector('.tx-inline') !== null;

  /** Shows a change made elsewhere, for example the undo of a deleted link: what is typed and focused stays. */
  function refresh(): void {
    const names = [...regBox.querySelectorAll<HTMLInputElement>('.tx-template input')].map((n) => ({ id: n.id, value: n.value }));
    const now = document.activeElement;
    const control = now instanceof HTMLElement && (results.contains(now) || unmatched.contains(now)) ? now : null;
    const key = control && controlKey(control);
    const card = control?.closest<HTMLElement>('[data-card]')?.dataset.card ?? '';
    render();
    for (const { id, value } of names) {
      const field = regBox.querySelector<HTMLInputElement>(`#${CSS.escape(id)}`);
      if (field) field.value = value;
    }
    if (key === null) return;
    const same = [results, unmatched].flatMap((box) => [...box.querySelectorAll<HTMLElement>('button, a, h2')]).find((n) => controlKey(n) === key);
    if (same) same.focus();
    else {
      resultFocus = card;
      focusResult();
    }
  }

  /** Draws what `cause` asks for, and says whether the page was drawn. */
  function follow(cause: Cause): boolean {
    const step = nextStep(cause, { active, hidden: Boolean(page.hidden), formOpen: formOpen(), waiting });
    if (step === 'wait') waiting = true;
    else if (step === 'render') render();
    else if (step === 'refresh') refresh();
    return step === 'render' || step === 'refresh';
  }

  function focusResult(): void {
    if (resultFocus === null) return;
    const card = [...results.querySelectorAll<HTMLElement>('[data-heading]')].find((n) => n.dataset.heading === resultFocus);
    resultFocus = null;
    (card ?? byId('tx-events-title')).focus();
  }

  function restoreFocus(target: { ref: string; action: string }): void {
    const now = document.activeElement;
    const inArea = now !== null && (eventsBox.contains(now) || regBox.contains(now));
    if (now !== null && now !== document.body && !inArea) return;
    const found = [...eventsBox.querySelectorAll<HTMLElement>('[data-ref]'), ...regBox.querySelectorAll<HTMLElement>('[data-ref]')].find(
      (n) => n.dataset.ref === target.ref && n.dataset.action === target.action,
    );
    if (found && !(found instanceof HTMLInputElement && found.disabled)) found.focus();
    else byId('tx-events-title').focus();
  }

  function inputFor(chosen: readonly TaxEvent[]) {
    const s = settings();
    const regs: Record<string, RegistrationInput> = {};
    for (const e of chosen) {
      const r = registrations[e.id];
      if (r) regs[e.id] = { fileName: r.fileName, table: r.table, mapping: r.mapping };
    }
    return {
      selected: chosen,
      paymentFiles,
      registrations: regs,
      ...catalogueInputs(store.data),
      used: store.data.used,
      state: state(),
      bookkeeping: s.bookkeeping,
      taxman: s.taxman,
      salesPoints: s.salesPoints,
      today: today(),
    };
  }

  function eventDetails(e: TaxEvent): string {
    const parts = [e.pricesCents.map(euros).join(' / ')];
    // With several events on the reference, the title already has the dates.
    if (e.title !== e.name) return parts[0]!;
    if (e.start && e.due) parts.push(span(e.start, e.due));
    else if (e.due) parts.push(`eräpäivä ${formatDate(e.due)}`);
    return parts.filter((p) => p !== '').join(' · ');
  }

  /** Asks, and says whether the event is still there with the status it had: only then may it be changed. */
  async function confirmFor(e: TaxEvent, question: string): Promise<boolean> {
    return (await askConfirm(question)) && active && store.data.events.some((x) => x.id === e.id && x.status === e.status);
  }

  /** Who would be forgotten, when the page has ready results for the event: the end of a question, or ''. */
  function leftOutOf(eventId: string): string {
    const r = shownResults.find((x) => x.event.id === eventId && x.ready);
    const card = shownCards.get(eventId);
    return r && card ? leftOutNote(leftOut(r, card.debts)) : '';
  }

  /** For an event that is not going to be matched, for example one whose payments were checked elsewhere. */
  function closeButton(e: TaxEvent): HTMLElement {
    const close = el('button', {
      className: 'btn btn--ghost btn--sm', text: 'Sulje tarkistamatta', attrs: { type: 'button', 'aria-label': `Sulje tarkistamatta: ${e.title}` },
    });
    close.addEventListener('click', async () => {
      const question = `Suljetaanko ${e.title} tarkistamatta? Tapahtuma merkitään tarkistetuksi, ja sen tallennetut päätökset ` +
        `(${decisionCount(state(), e.id)} kpl) poistetaan.${leftOutOf(e.id)}`;
      if (!(await confirmFor(e, question))) return;
      resultFocus = '';
      change(() => store.update(markChecked(store.data, e.id, new Map())));
    });
    return close;
  }

  async function reopen(e: TaxEvent): Promise<void> {
    const used = store.data.used.filter((u) => u.eventId === e.id).length;
    const question = `Avataanko ${e.title} uudelleen? ${plural(used, 'muualta liitetty maksu', 'muualta liitettyä maksua')} on taas muiden tapahtumien käytettävissä.`;
    if (used > 0 && !(await confirmFor(e, question))) return;
    pendingFocus = { ref: e.id, action: 'select' };
    change(() => store.update(reopenEvent(store.data, e.id)));
  }

  function eventRow(e: TaxEvent): HTMLElement {
    const desc = el('span', { className: 'check__desc', text: eventDetails(e) });
    const box = el('input', { attrs: { type: 'checkbox' }, dataset: { ref: e.id, action: 'select' } });
    box.checked = selected.has(e.id);
    box.disabled = !e.selectable;
    box.addEventListener('change', () => {
      if (box.checked) selected.add(e.id);
      else selected.delete(e.id);
      render();
    });
    const text = el('span', {}, [el('span', { className: 'check__title', text: e.label }), desc]);
    if (e.blockedReason) text.append(el('span', { className: 'check__desc', text: e.blockedReason }));
    // The button is outside the label: pressing it must not select the event.
    return el('div', { className: `tx-event${e.selectable ? '' : ' is-blocked'}` }, [
      el('label', { className: 'check' }, [box, text]),
      closeButton(e),
    ]);
  }

  function renderEvents(events: readonly TaxEvent[]): void {
    const open = events.filter((e) => e.status === 'unchecked');
    const done = events.filter((e) => e.status === 'checked');
    const out: HTMLElement[] = [el('h3', { className: 'tx-group', text: 'Tarkistamattomat' })];
    if (open.length === 0) {
      out.push(el('p', { className: 'sp-empty', text: 'Ei tarkistamattomia tapahtumia. Lisää tapahtuma Vakioviitteissä.' }));
    }
    out.push(...open.map(eventRow));
    if (done.length > 0) {
      const rows = done.map((e) => {
        const again = el('button', { className: 'btn btn--ghost btn--sm', attrs: { type: 'button', 'aria-label': `Avaa uudelleen: ${e.title}` }, dataset: { ref: e.id, action: 'reopen' } }, [icon('rotate'), 'Avaa uudelleen']);
        again.addEventListener('click', () => void reopen(e));
        const info = el('span', { className: 'check__title', text: e.label });
        return el('div', { className: 'tx-event tx-event--done' }, [info, again]);
      });
      const details = el('details', { className: 'tx-checked' }, [
        el('summary', { text: `Tarkistetut (${done.length})` }),
        ...rows,
      ]);
      details.open = checkedOpen;
      details.addEventListener('toggle', () => {
        checkedOpen = details.open;
      });
      out.push(details);
    }
    eventsBox.replaceChildren(...out);
  }

  function renderRange(chosen: readonly TaxEvent[]): void {
    if (chosen.length === 0) {
      rangeBox.replaceChildren(el('p', { className: 'sp-empty', text: 'Valitse ensin vähintään yksi tapahtuma.' }));
      return;
    }
    const s = settings();
    const { from, to } = downloadRange(chosen, today());
    const label = (n: string) => {
      const p = s.salesPoints.find((x) => x.number === n);
      return p ? `${p.label} (${p.number})` : n;
    };
    const main = effectiveSalesPoint(s.taxman, s.salesPoints).value;
    const others = otherSalesPoints(chosen, catalogueInputs(store.data).referencePoints, main);
    rangeBox.replaceChildren(
      el('p', { className: 'tx-range__title', text: `Lataa tiedostot ajalta ${span(from, to)}` }),
      el('ol', { className: 'tx-steps' }, [
        el('li', { text: `OP: lataa tilin tapahtumat CSV-tiedostona ajalta ${span(from, to)}. Tiliote on valinnainen, mutta ilman sitä tilisiirtoja ei tarkisteta.` }),
        el('li', { text: reportInstruction([main, ...others].map(label)) }),
      ]),
      el('p', { className: 'panel__desc', text: TODAY_NOTE }),
    );
  }

  function removePayment(name: string, index: number): void {
    paymentFiles = paymentFiles.filter((f) => f.name !== name);
    render();
    // The removed row's button is gone: focus the next file's remove button, else the previous one, else the picker.
    const buttons = [...list.querySelectorAll<HTMLElement>('.file-row__remove')];
    (buttons[index] ?? buttons[index - 1] ?? pick).focus();
  }

  function renderFiles(run: TaxmanRun | null): void {
    const rows = run
      ? run.files.map((f) => {
          const meta = el('div', { className: 'file-row__meta' }, [
            f.ok ? pill('ok', 'check', 'Luettu') : pill('error', 'alert', 'Ei käytössä'),
            el('span', { text: KIND_LABELS[f.kind] }),
          ]);
          const li = el('li', { className: 'file-row' }, [el('div', { className: 'file-row__name', text: f.name }), meta]);
          if (f.error) li.append(el('p', { className: 'file-row__error', text: f.error }));
          else {
            meta.append(el('span', { text: plural(f.rows, 'rivi', 'riviä') }));
            if (f.from && f.to) meta.append(el('span', { text: span(f.from, f.to) }));
            if (f.coverageNote) li.append(el('p', { className: 'file-row__error', text: f.coverageNote }));
          }
          return { name: f.name, li };
        })
      : paymentFiles.map((f) => ({ name: f.name, li: el('li', { className: 'file-row' }, [el('div', { className: 'file-row__name', text: f.name })]) }));
    for (const [index, { name, li }] of rows.entries()) {
      const remove = el('button', {
        className: 'btn btn--ghost btn--icon btn--danger file-row__remove',
        attrs: { type: 'button', 'aria-label': `Poista ${name}`, title: 'Poista' },
      }, [icon('trash')]);
      remove.addEventListener('click', () => removePayment(name, index));
      li.append(remove);
    }
    list.replaceChildren(...rows.map((r) => r.li));
    if (run && run.duplicates > 0) {
      list.append(el('li', { className: 'bk-hint', text: `${plural(run.duplicates, 'päällekkäinen rivi', 'päällekkäistä riviä')} ohitettu.` }));
    }
  }

  /** The event's registrants when its file is open and its columns and prices are in order. */
  function openRegistrants(eventId: string): readonly Registrant[] | null {
    const reg = registrations[eventId];
    const event = buildEvents(store.data, today()).find((e) => e.id === eventId);
    if (!reg?.table.ok || !event) return null;
    const built = buildRegistrants(reg.table.sheet, reg.mapping, event);
    return built.ready ? built.registrants : null;
  }

  function changeMapping(event: TaxEvent, m: FormMapping): void {
    const reg = registrations[event.id];
    if (!reg) return;
    registrations = { ...registrations, [event.id]: { ...reg, mapping: m } };
    change(() => store.update({ ...store.data, taxman: setMapping(state(), event.id, m) }));
  }

  function renderRegistrations(chosen: readonly TaxEvent[]): void {
    regBox.replaceChildren(...chosen.map((e) => {
      const reg = registrations[e.id];
      const dropEl = el('div', { className: 'dropzone' });
      const fileInput = el('input', {
        attrs: { type: 'file', accept: '.xlsx,.csv', hidden: '', 'aria-label': `Valitse ilmoittautumistiedosto: ${e.title}` },
      });
      const btn = el('button', { className: 'btn btn--secondary', attrs: { type: 'button' }, text: reg ? 'Vaihda tiedosto' : 'Valitse tiedosto' });
      dropEl.append(
        icon('upload', 'icon dropzone__icon'),
        el('p', { className: 'dropzone__title', text: `${e.title}: Ilmoittautumiset` }),
        el('p', { className: 'dropzone__text', text: reg ? reg.fileName : 'Pudota Formsin vienti (.xlsx tai .csv)' }),
        btn,
        fileInput,
      );
      wireDrop(dropEl, fileInput, btn, (files) => void addRegistration(e, files));
      const wrap = el('div', { className: 'tx-registration' }, [dropEl]);
      if (reg && !reg.table.ok) wrap.append(callout('error', reg.table.error));
      if (reg?.table.ok) {
        const host = el('div', { className: 'tx-mapping' });
        renderMapping(host, {
          event: e,
          sheet: reg.table.sheet,
          mapping: reg.mapping,
          notes: reg.notes,
          onChange: (m) => changeMapping(e, m),
          onSaveTemplate: (name) => change(() => deps.saveTemplate(templateFrom(name, reg.mapping))),
        });
        wrap.append(host);
      }
      return wrap;
    }));
  }

  /* ---------------------------------------------------------- Results */

  /** Payment id → id of its own event in the shown results, see MatchResult. */
  let ownEvents: ReadonlyMap<string, string | null> = new Map();
  /** What the shown cards were made of, by event id. */
  let shownCards: ReadonlyMap<string, CardContext> = new Map();
  /** The results of the selected events in the last run. */
  let shownResults: readonly EventResult[] = [];

  function persist(next: TaxmanState, focusId: string | null): void {
    resultFocus = focusId;
    change(() => store.update({ ...store.data, taxman: next }));
  }

  const handlers: ResultHandlers = {
    decide: (id, d) => persist(addDecision(state(), id, d), id),
    decideAll: (id, ds: readonly Decision[]) => persist(ds.reduce((s, d) => addDecision(s, id, d), state()), id),
    undo: (id, d) => persist(removeDecision(state(), id, d), id),
    undoMany: (items, focusId) => persist(items.reduce((s, i) => removeDecision(s, i.eventId, i.d), state()), focusId ?? items[0]?.eventId ?? null),
    clearDecisions: (id) => persist(clearDecisions(state(), id), id),
    markChecked(r) {
      resultFocus = '';
      change(() => store.update(markChecked(store.data, r.event.id, ownEvents)));
    },
    copy(text, done) {
      if (text.trim() === '') {
        toast('Ei kopioitavaa.', { tone: 'info' });
        return;
      }
      void copyText(text).then((ok) => (ok ? toast(done) : toast('Kopiointi ei onnistunut.', { tone: 'error' })));
    },
    ifConfirmed(question, change) {
      if (follow('question')) return;
      const run = shownRun;
      const data = store.data;
      void askConfirm(question).then((yes) => {
        // The question told what would change in these results and this data.
        if (yes && active && run === shownRun && data === store.data) change();
      });
    },
    formClosed() {
      follow('formClosed');
    },
    toDebts(r, list, mode) {
      const { id } = r.event;
      const card = shownCards.get(id);
      if (!card) return;
      const { add, noAmount } = newDebts(list, card.debts, mode);
      const move = () => {
        resultFocus = id;
        change(() => store.update(addDebts(store.data, id, add, today(), newId)));
        toast(`Siirretty perintään: ${add.length}.${noAmountNote(noAmount)}`);
      };
      const question = transferQuestion({ hasStatement: card.hasStatement, hasReport: card.hasReport, suggestions: r.suggestions.length });
      if (question !== null) handlers.ifConfirmed(question, move);
      // Results older than the data are drawn again here too: the treasurer has not seen who would be moved.
      else if (!follow('question')) move();
    },
    setDebtAmount(eventId, debtId, cents) {
      if (follow('question')) return;
      resultFocus = eventId;
      change(() => store.update(setDebtAmount(store.data, debtId, cents)));
    },
  };

  function renderResults(run: TaxmanRun | null, known: readonly TaxEvent[]): void {
    notices.replaceChildren(...(run ? run.notices.map((n) => callout('warn', n)) : []));
    const match = run?.match ?? null;
    ownEvents = match?.ownEvents ?? new Map();
    shownCards = new Map();
    shownResults = match?.events ?? [];
    if (!run || !match) {
      unmatched.replaceChildren();
      results.replaceChildren(run ? el('p', { className: 'panel__desc', text: PLACEHOLDER }) : '');
      return;
    }
    const templates = messageTemplates(settings());
    const multiRef = new Set(match.multiRef.map((p) => p.id));
    const has = (kind: 'statement' | 'report') => run.files.some((f) => f.kind === kind && f.ok);
    const files = { hasStatement: has('statement'), hasReport: has('report') };
    const cardOf = (r: EventResult): CardContext => ({
      ...files, decisions: decisionCount(state(), r.event.id), multiRef, templates, collectionMode, stored: state().decisions, events: match.events,
      debts: linkDebts(store.data.debts, r.event.id, r.registrants.map((x) => x.registrant)),
    });
    shownCards = new Map(match.events.map((r) => [r.event.id, cardOf(r)]));
    results.replaceChildren(
      ...match.conflicts.map((c) => renderConflict(c, match.events, known, handlers, state().decisions)),
      ...match.events.map((r) => renderEventCard(r, handlers, shownCards.get(r.event.id)!)),
    );
    unmatched.replaceChildren(...(match.unmatchedNoRef.length > 0 ? [renderUnmatched(match.unmatchedNoRef, match.events, handlers, state().decisions)] : []));
  }

  /* ----------------------------------------------------------- Wiring */

  regBox.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !(e.target instanceof HTMLElement)) return;
    const order = tabbables(regBox);
    const at = order.indexOf(e.target);
    const to = at + (e.shiftKey ? -1 : 1);
    tabTarget = at >= 0 && to >= 0 && to < order.length ? to : null;
    // The change event of the leaving field fires within this task, before the timer.
    window.setTimeout(() => (tabTarget = null), 0);
  });
  store.onChange(() => void follow(own ? 'own' : 'elsewhere'));
  wireDrop(drop, input, pick, (files) => void addPaymentFiles(files));
  clear.addEventListener('click', () => {
    clearFiles();
    render();
  });

  return {
    open() {
      active = true;
      // A note that was being typed stays if nothing has changed meanwhile.
      if (waiting || !formOpen()) refresh();
      for (const name of unread.splice(0)) tellUnread(name);
    },
    close: reset,
    hasFiles,
    registrantOf: (debt) => registrantOf(debt, store.data.debts, openRegistrants(debt.eventId)),
  };
}
