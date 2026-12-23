/** Maksuvalvonta's result cards (one per event) and the run-level list of payments without a reference. */
import { centsForClipboard, formatCents } from '../../domain/bookkeeping/values';
import { formatDate } from '../../domain/format';
import {
  amountDiffers, debtHints, debtNote, leftOut, leftOutNote, missingCents, newDebts, sharesEmail, type EventDebts,
} from '../../domain/taxman/debts';
import type { TaxEvent } from '../../domain/taxman/events';
import type { DecisionConflict, EventResult, RegistrantResult, RegistrantStatus, Suggestion } from '../../domain/taxman/match';
import type { TaxPayment } from '../../domain/taxman/payments';
import type { Decision } from '../../domain/taxman/store';
import { el, icon, type IconName } from '../dom';
import { openInline } from '../inline';
import {
  eventMessage, personMessage, shortBcc, shortResults, shortWithoutEmail, unpaidBcc, unpaidResults, unpaidWithoutEmail,
  unregisteredText, type MessageTemplates,
} from './copy';

export interface ResultHandlers {
  decide(eventId: string, d: Decision): void;
  decideAll(eventId: string, ds: readonly Decision[]): void;
  undo(eventId: string, d: Decision): void;
  /** Removes several decisions with one write and one render; focus goes to `focusId`'s card, else the first item's. */
  undoMany(items: readonly { eventId: string; d: Decision }[], focusId?: string): void;
  markChecked(r: EventResult): void;
  clearDecisions(eventId: string): void;
  copy(text: string, toastText: string): void;
  /**
   * Asks, and runs `change` on OK if the results are still the ones the question was about. Results older than the
   * data are drawn again instead, and nothing is asked.
   */
  ifConfirmed(question: string, change: () => void): void;
  /** Moves those on `list` who have no case to Perintä; asks first if someone may have paid already. */
  toDebts(r: EventResult, list: readonly RegistrantResult[], mode: 'one' | 'all'): void;
  setDebtAmount(eventId: string, debtId: string, cents: number): void;
  /** An inline form was closed without saving, and its button has focus again. */
  formClosed(): void;
}

export interface CardContext {
  readonly hasStatement: boolean;
  readonly hasReport: boolean;
  /** The event's cases in Perintä. */
  readonly debts: EventDebts;
  /** Stored decisions of the event. */
  readonly decisions: number;
  /** Ids of payments that carry several events' references. */
  readonly multiRef: ReadonlySet<string>;
  readonly templates: MessageTemplates;
  /** Ids of the events whose per-row message button is set to the collection text. Toggled in place. */
  readonly collectionMode: Set<string>;
  /** All stored decisions by event id (for the rejected-suggestion notes). */
  readonly stored: Readonly<Record<string, readonly Decision[]>>;
  /** Every event of the run: a ❓ payment can be linked to a registrant of any ready event. */
  readonly events: readonly EventResult[];
}

type Tone = 'ok' | 'warn' | 'error' | 'neutral';

const euros = (cents: number) => `${formatCents(cents)} €`;
const CHANNEL = { mobilepay: 'MobilePay', transfer: 'Tilisiirto' } as const;
const MULTI_NOTE = 'Maksussa on useamman tapahtuman viite.';
const NO_EMAIL_CONFIRM = 'OP:n tiliotetta ei ole lisätty, joten tilisiirrolla maksaneet ovat listalla. Kopioidaanko silti?';
const AMBIGUOUS_DEBT = 'Samalla sähköpostilla on avoin perintätapaus – tarkista Perinnästä.';
const SHARED_EMAIL = 'Sama sähköposti on usealla – tarkista, että merkintä kuuluu hänelle.';
const DATA_NOTE = 'Kirjanpidon viitejaossa MobilePay-maksut, joiden viestissä on muutakin kuin viite, ovat ilman viitettä -rivillä.';

const TIERS = {
  certain: { label: 'Varma', tone: 'ok', icon: 'check' },
  likely: { label: 'Todennäköinen', tone: 'warn', icon: 'info' },
  weak: { label: 'Heikko', tone: 'warn', icon: 'alert' },
  none: { label: 'Ei osumaa', tone: 'neutral', icon: 'info' },
} as const;

const STATUSES: Record<RegistrantStatus, { label: string; tone: Tone; icon: IconName }> = {
  paid: { label: 'Maksettu', tone: 'ok', icon: 'check' },
  short: { label: 'Vajaa', tone: 'error', icon: 'alert' },
  double: { label: 'Tuplamaksu', tone: 'warn', icon: 'alert' },
  multiple: { label: 'Useampi lippu?', tone: 'warn', icon: 'info' },
  over: { label: 'Liian suuri', tone: 'warn', icon: 'alert' },
  unchecked: { label: 'Summa tarkistamatta', tone: 'neutral', icon: 'info' },
  resolved: { label: 'Selvitetty', tone: 'neutral', icon: 'check' },
  unpaid: { label: 'Maksamatta', tone: 'error', icon: 'x' },
};

const DEVIATIONS: readonly RegistrantStatus[] = ['short', 'double', 'multiple', 'over', 'unchecked'];

/** The reject decisions a payment has, in the given events. */
function rejectsOf(stored: CardContext['stored'], ids: readonly string[], paymentId: string): { eventId: string; d: Decision }[] {
  return ids.flatMap((eventId) =>
    (stored[eventId] ?? []).filter((d) => d.type === 'reject' && d.paymentId === paymentId).map((d) => ({ eventId, d })));
}

/** The "Hylätty ehdotus" note with its undo button; null when the payment has no rejections. */
function rejectedNote(items: readonly { eventId: string; d: Decision }[], h: ResultHandlers, who: string): HTMLElement | null {
  if (items.length === 0) return null;
  return el('div', { className: 'tx-rejected' }, [
    el('span', { className: 'bk-hint', text: 'Hylätty ehdotus' }),
    button('Kumoa', 'ghost', () => h.undoMany(items), `Kumoa hylkäys: ${who}`),
  ]);
}

/* ----------------------------------------------------------- Pieces */

function pill(tone: Tone, iconName: IconName, text: string): HTMLElement {
  return el('span', { className: `status${tone === 'neutral' ? '' : ` status--${tone}`}` }, [icon(iconName), text]);
}

const td = (label: string, child: Node | string, className = ''): HTMLElement =>
  el('td', { className, attrs: { 'data-label': label } }, [typeof child === 'string' ? document.createTextNode(child) : child]);

const priv = (text: string, className = ''): HTMLElement => el('span', { className: `bk-private ${className}`.trim(), text });

function button(label: string, kind: 'primary' | 'secondary' | 'ghost', onClick: () => void, aria?: string, iconName?: IconName): HTMLButtonElement {
  const b = el('button', {
    className: `btn btn--${kind} btn--sm`,
    attrs: { type: 'button', ...(aria ? { 'aria-label': aria } : {}) },
  }, [iconName ? icon(iconName) : null, label]);
  b.addEventListener('click', onClick);
  return b;
}

function table(label: string, head: { text: string; num?: boolean }[], body: HTMLElement[]): HTMLElement {
  return el('div', { className: 'table-wrap' }, [
    el('table', { className: 'table tx-table', attrs: { 'aria-label': label } }, [
      el('thead', {}, [el('tr', {}, head.map((h) => el('th', { className: h.num ? 'is-num' : '', text: h.text, attrs: { scope: 'col' } })))]),
      el('tbody', {}, body),
    ]),
  ]);
}

function heading(iconName: IconName, text: string, count?: number): HTMLElement {
  return el('h4', { className: 'bk-sub tx-list-title' }, [icon(iconName), count === undefined ? text : `${text} (${count})`]);
}

/** An amount with a button that copies it as `1234,50`. */
function amount(cents: number, what: string, h: ResultHandlers): HTMLElement {
  const b = el('button', {
    className: 'btn btn--ghost btn--icon bk-copy',
    attrs: { type: 'button', 'aria-label': `Kopioi ${what}: ${centsForClipboard(cents)}`, title: 'Kopioi' },
  }, [icon('copy')]);
  b.addEventListener('click', () => h.copy(centsForClipboard(cents), 'Kopioitu'));
  return el('span', { className: 'bk-amount' }, [el('span', { text: euros(cents) }), b]);
}

function noteForm(close: () => void, onSave: (note: string) => void, what: string): { node: HTMLElement; focus: HTMLElement } {
  const input = el('input', { className: 'input bk-private', attrs: { type: 'text', autocomplete: 'off', 'aria-label': `Huomautus: ${what}`, placeholder: 'Huomautus' } });
  const save = () => onSave(input.value.trim());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      save();
    } else if (e.key === 'Escape') close();
  });
  const node = el('div', { className: 'tx-inline' }, [input, button('Tallenna', 'primary', save), button('Peruuta', 'ghost', close)]);
  return { node, focus: input };
}

export interface LinkGroup {
  readonly eventId: string;
  readonly name: string;
  readonly registrants: readonly { id: string; label: string }[];
}

function linkForm(groups: readonly LinkGroup[], close: () => void, onSave: (eventId: string, registrantId: string) => void): { node: HTMLElement; focus: HTMLElement } {
  const select = el('select', { className: 'input bk-private', attrs: { 'aria-label': 'Ilmoittautunut' } }, [el('option', { text: 'Valitse ilmoittautunut', attrs: { value: '' } })]);
  for (const g of groups) {
    const host = groups.length > 1 ? el('optgroup', { attrs: { label: g.name } }) : select;
    for (const r of g.registrants) host.append(el('option', { text: r.label, attrs: { value: `${g.eventId}\u0000${r.id}` } }));
    if (host !== select) select.append(host);
  }
  const save = button('Liitä', 'primary', () => {
    if (select.value === '') {
      select.focus();
      return;
    }
    const [eventId, registrantId] = select.value.split('\u0000');
    onSave(eventId!, registrantId!);
  });
  select.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  const node = el('div', { className: 'tx-inline' }, [el('div', { className: 'select' }, [select, icon('chevron', 'icon select__chevron')]), save, button('Peruuta', 'ghost', close)]);
  return { node, focus: select };
}

const registrantGroup = (r: EventResult): LinkGroup => ({
  eventId: r.event.id,
  name: r.event.title,
  registrants: r.registrants.map((x) => ({ id: x.registrant.id, label: x.registrant.email ? `${x.registrant.displayName} · ${x.registrant.email}` : x.registrant.displayName })),
});

/** The registrants of every ready event, grouped by event, for "Liitä ilmoittautuneeseen…". */
const linkGroups = (events: readonly EventResult[]): LinkGroup[] => events.filter((e) => e.ready).map(registrantGroup);

/* ------------------------------------------------- Payment rows (❓) */

/** One payment without a registrant: link and resolve buttons. `groups` are the registrants it can be linked to. */
function paymentRow(
  p: TaxPayment, groups: readonly LinkGroup[], resolveId: string, h: ResultHandlers, multi: boolean,
  rejects: readonly { eventId: string; d: Decision }[],
): HTMLElement {
  const actions = el('div', { className: 'tx-actions' });
  if (groups.length > 0) {
    const link = button('Liitä ilmoittautuneeseen…', 'secondary', () =>
      openInline(actions, link, (close) => linkForm(groups, close, (eventId, registrantId) => h.decide(eventId, { type: 'assign', paymentId: p.id, registrantId })), () => h.formClosed()));
    actions.append(link);
  }
  const resolve = button('Merkitse selvitetyksi…', 'secondary', () =>
    openInline(actions, resolve, (close) => noteForm(close, (note) => h.decide(resolveId, { type: 'resolvePayment', paymentId: p.id, note }), p.payerName), () => h.formClosed()));
  actions.append(resolve);
  const message = el('td', { attrs: { 'data-label': 'Viesti' } }, [priv(p.texts.join(' ').trim() || '—')]);
  if (multi) message.append(el('span', { className: 'bk-hint', text: MULTI_NOTE }));
  const rejected = rejectedNote(rejects, h, p.payerName);
  if (rejected) message.append(rejected);
  return el('tr', {}, [
    td('Nimi', priv(p.payerName || '—'), 'is-strong'),
    td('Summa', euros(p.amountCents), 'is-num'),
    td('Päivä', formatDate(p.date), 'is-tabular'),
    td('Kanava', CHANNEL[p.channel]),
    message,
    td('Toiminnot', actions, 'is-actions'),
  ]);
}

const PAYMENT_HEAD = [{ text: 'Nimi' }, { text: 'Summa', num: true }, { text: 'Päivä' }, { text: 'Kanava' }, { text: 'Viesti' }, { text: 'Toiminnot' }];

export function renderUnmatched(
  list: readonly TaxPayment[], events: readonly EventResult[], h: ResultHandlers, stored: CardContext['stored'] = {},
): HTMLElement {
  const groups = linkGroups(events);
  const resolveId = (events.find((e) => e.ready) ?? events[0])?.event.id ?? '';
  const ids = events.map((e) => e.event.id);
  const title = el('h2', { text: 'Viitteettömät maksut, joille ei löytynyt ilmoittautunutta', attrs: { id: 'tx-unmatched-title' } });
  return el('section', { className: 'panel tx-card', attrs: { 'aria-labelledby': 'tx-unmatched-title' } }, [
    el('div', { className: 'panel__head' }, [title]),
    el('div', { className: 'panel__body panel__body--flush' }, [
      table('Viitteettömät maksut', PAYMENT_HEAD, list.map((p) => paymentRow(p, groups, resolveId, h, false, rejectsOf(stored, ids, p.id)))),
    ]),
  ]);
}

/* ------------------------------------------------- Decision conflicts */

/** The payment of a conflict, from the event whose decision took it. */
function conflictPayment(c: DecisionConflict, events: readonly EventResult[]): TaxPayment | null {
  const e = events.find((x) => x.event.id === c.winner);
  if (!e) return null;
  const assigned = e.registrants.flatMap((r) => r.payments.map((l) => l.payment));
  return [...assigned, ...e.resolvedPayments.map((x) => x.payment)].find((p) => p.id === c.paymentId) ?? null;
}

/**
 * R12: a payment decided in several events. Says where it counts; the button removes the other events' decisions
 * (Kumoa in the event it counts in moves it to the other event instead).
 */
export function renderConflict(
  c: DecisionConflict, events: readonly EventResult[], known: readonly TaxEvent[], h: ResultHandlers, stored: CardContext['stored'],
): HTMLElement {
  // An event that is not selected has no result, so the titles come from `known`, every event.
  const name = (id: string) => known.find((e) => e.id === id)?.title ?? id;
  const title = `Sama maksu on päätetty useammassa tapahtumassa (${c.eventIds.map(name).join(', ')}). ` +
    `Se lasketaan tapahtumaan ${name(c.winner)}. Poista ylimääräinen päätös.`;
  const body = el('div', { className: 'callout__body' }, [el('p', { className: 'callout__title', text: title })]);
  const p = conflictPayment(c, events);
  if (p) {
    body.append(el('p', { className: 'callout__text' }, [priv(p.payerName || '—'), ` · ${euros(p.amountCents)} · ${formatDate(p.date)} · ${CHANNEL[p.channel]}`]));
  }
  const extra = c.eventIds.filter((id) => id !== c.winner).flatMap((eventId) =>
    (stored[eventId] ?? []).filter((d) => (d.type === 'assign' || d.type === 'resolvePayment') && d.paymentId === c.paymentId).map((d) => ({ eventId, d })));
  if (extra.length > 0) {
    const losers = [...new Set(extra.map((x) => x.eventId))];
    const selected = (id: string) => events.some((e) => e.event.id === id);
    // A decision in an event that is not selected is invisible now (and would win if that event were selected).
    const question = `Poistetaanko maksun päätös tapahtumista ${losers.map(name).join(', ')}? Maksu lasketaan sen jälkeen vain tapahtumaan ${name(c.winner)}.` +
      losers.filter((id) => !selected(id)).map((id) => ` Tapahtumaa ${name(id)} ei ole valittu, joten et näe sen päätöstä nyt.`).join('');
    const who = p ? p.payerName || `${euros(p.amountCents)}, ${formatDate(p.date)}` : c.paymentId;
    body.append(el('div', { className: 'tx-confirm' }, [
      button('Poista ylimääräinen päätös', 'secondary', () => {
        h.ifConfirmed(question, () => h.undoMany(extra, c.winner));
      }, `Poista ylimääräinen päätös: ${who}`, 'trash'),
    ]));
  }
  return el('div', { className: 'callout callout--warn callout--note' }, [icon('alert'), body]);
}

/* ------------------------------------------------------ Event card */

function candidateName(r: EventResult, id: string): string {
  return r.registrants.find((x) => x.registrant.id === id)?.registrant.displayName ?? id;
}

function suggestionRow(r: EventResult, s: Suggestion, h: ResultHandlers, stored: CardContext['stored']): HTMLElement {
  const id = r.event.id;
  const tier = TIERS[s.tier];
  const p = s.payment;
  const accept = s.candidates.map((c) =>
    button(
      s.candidates.length > 1 ? `Hyväksy: ${candidateName(r, c)}` : 'Hyväksy',
      'primary',
      () => h.decide(id, { type: 'assign', paymentId: p.id, registrantId: c }),
      `Hyväksy: ${candidateName(r, c)}, maksaja ${p.payerName}`,
    ),
  );
  const reject = button('Hylkää', 'ghost', () => h.decideAll(id, s.candidates.map((c): Decision => ({ type: 'reject', paymentId: p.id, registrantId: c }))), `Hylkää ehdotus, maksaja ${p.payerName}`);
  const names = s.candidates.map((c) => candidateName(r, c));
  const who = el('td', { attrs: { 'data-label': 'Ehdotus' } }, [priv(names.join(' / '))]);
  const reasonCell = td('Syy', s.reason ?? '—');
  const rejected = rejectedNote(rejectsOf(stored, [id], p.id), h, p.payerName);
  if (rejected) reasonCell.append(rejected);
  return el('tr', {}, [
    td('Taso', pill(tier.tone, tier.icon, tier.label)),
    td('Maksaja', priv(p.payerName || '—'), 'is-strong'),
    who,
    td('Viesti', priv(p.texts.join(' ').trim() || '—')),
    td('Summa', euros(p.amountCents), 'is-num'),
    td('Päivä', formatDate(p.date), 'is-tabular'),
    td('Kanava', CHANNEL[p.channel]),
    reasonCell,
    td('Toiminnot', el('div', { className: 'tx-actions' }, [...accept, reject]), 'is-actions'),
  ]);
}

const SUGGESTION_HEAD = [
  { text: 'Taso' }, { text: 'Maksaja' }, { text: 'Ehdotus' }, { text: 'Viesti' }, { text: 'Summa', num: true },
  { text: 'Päivä' }, { text: 'Kanava' }, { text: 'Syy' }, { text: 'Toiminnot' },
];

function suggestionsSection(r: EventResult, h: ResultHandlers, stored: CardContext['stored']): HTMLElement | null {
  if (r.suggestions.length === 0) return null;
  const strong = r.suggestions.filter((s) => s.tier !== 'weak');
  const weak = r.suggestions.filter((s) => s.tier === 'weak');
  const out = el('section', { className: 'tx-list' }, [heading('alert', 'Kuitattavat ehdotukset', r.suggestions.length)]);
  if (strong.length > 0) out.append(table('Kuitattavat ehdotukset', SUGGESTION_HEAD, strong.map((s) => suggestionRow(r, s, h, stored))));
  if (weak.length > 0) {
    out.append(el('h5', { className: 'tx-subgroup', text: 'Heikot ehdotukset' }), table('Heikot ehdotukset', SUGGESTION_HEAD, weak.map((s) => suggestionRow(r, s, h, stored))));
  }
  return out;
}

/** Payments whose suggestion was rejected and that are in no other list; Kumoa brings them back. */
function rejectedSection(r: EventResult, h: ResultHandlers, stored: CardContext['stored']): HTMLElement | null {
  if (r.rejected.length === 0) return null;
  const id = r.event.id;
  const rows = r.rejected.map((p) => {
    const note = rejectedNote(rejectsOf(stored, [id], p.id), h, p.payerName);
    return el('tr', {}, [
      td('Päivä', formatDate(p.date), 'is-tabular'),
      td('Summa', euros(p.amountCents), 'is-num'),
      td('Kanava', CHANNEL[p.channel]),
      td('Maksaja', priv(p.payerName || '—'), 'is-strong'),
      td('Viesti', priv(p.texts.join(' ').trim() || '—')),
      td('Toiminnot', note ?? '—', 'is-actions'),
    ]);
  });
  return el('section', { className: 'tx-list' }, [
    heading('info', 'Hylätyt ehdotukset', r.rejected.length),
    table('Hylätyt ehdotukset', [{ text: 'Päivä' }, { text: 'Summa', num: true }, { text: 'Kanava' }, { text: 'Maksaja' }, { text: 'Viesti' }, { text: 'Toiminnot' }], rows),
  ]);
}

/** The registrant's case in Perintä, or that it is not clear whose the open case is; null when there is none. */
function debtMark(r: EventResult, rr: RegistrantResult, h: ResultHandlers, ctx: CardContext): HTMLElement | null {
  const { id, displayName } = rr.registrant;
  const debt = ctx.debts.byRegistrant.get(id);
  if (!debt) {
    return ctx.debts.ambiguous.has(id) ? el('div', { className: 'tx-debt' }, [el('span', { className: 'bk-hint', text: AMBIGUOUS_DEBT })]) : null;
  }
  const missing = missingCents(rr);
  return el('div', { className: 'tx-debt' }, [
    el('span', { className: 'bk-hint', text: debtNote(rr, debt) }),
    el('a', {
      className: 'btn btn--ghost btn--sm', text: 'Avaa Perinnässä',
      attrs: { href: `#/perinta/${encodeURIComponent(debt.id)}`, 'aria-label': `Avaa Perinnässä: ${displayName}` },
    }),
    missing !== null && amountDiffers(rr, debt)
      && button('Päivitä perinnän summa', 'secondary', () => h.setDebtAmount(r.event.id, debt.id, missing), `Päivitä perinnän summa: ${displayName}`),
  ]);
}

/** Moves everyone on the list who can be moved; null when there is nobody. */
function moveAllButton(label: string, r: EventResult, list: readonly RegistrantResult[], h: ResultHandlers, ctx: CardContext): HTMLElement | null {
  return newDebts(list, ctx.debts, 'all').add.length > 0 ? button(label, 'secondary', () => h.toDebts(r, list, 'all')) : null;
}

/** Remaining amount rows: name, e-mail, expected, and the actions of an unpaid or short registrant. */
function registrantRow(r: EventResult, rr: RegistrantResult, h: ResultHandlers, ctx: CardContext, opts: { message: boolean; status: boolean }): HTMLElement {
  const id = r.event.id;
  const name = rr.registrant.displayName;
  const actions = el('div', { className: 'tx-actions' });
  if (opts.message) {
    actions.append(button('Kopioi viesti', 'secondary', () =>
      h.copy(personMessage(r, rr, ctx.templates, ctx.collectionMode.has(id)), 'Viesti kopioitu'), `Kopioi viesti: ${name}`));
  }
  const resolve = button('Merkitse selvitetyksi…', 'secondary', () =>
    openInline(actions, resolve, (close) => noteForm(close, (note) => h.decide(id, { type: 'resolveRegistrant', registrantId: rr.registrant.id, note }), name), () => h.formClosed()));
  actions.append(resolve);
  if (newDebts([rr], ctx.debts, 'one').add.length > 0) {
    actions.append(button('Siirrä perintään', 'secondary', () => h.toDebts(r, [rr], 'one'), `Siirrä perintään: ${name}`));
  }
  const cells = [
    td('Nimi', priv(name || '—'), 'is-strong'),
    td('Sähköposti', priv(rr.registrant.email || '—'), 'is-muted'),
    td('Odotettu', rr.registrant.expectedCents === null ? '—' : euros(rr.registrant.expectedCents), 'is-num'),
  ];
  if (opts.status) {
    const s = STATUSES[rr.status];
    const info = el('td', { attrs: { 'data-label': 'Tila' } }, [pill(s.tone, s.icon, s.label)]);
    if (rr.message) info.append(el('span', { className: 'bk-hint', text: rr.message }));
    cells.push(info, td('Maksut', paymentsList(r, rr, h)));
  }
  const last = td('Toiminnot', actions, 'is-actions');
  // Outside the buttons, so that an open form does not hide it.
  const mark = debtMark(r, rr, h, ctx);
  if (mark) last.append(mark);
  cells.push(last);
  return el('tr', {}, cells);
}

/** The payments of a registrant; those that exist because of a decision can be undone. */
function paymentsList(r: EventResult, rr: RegistrantResult, h: ResultHandlers): HTMLElement {
  if (rr.payments.length === 0) return el('span', { className: 'is-muted', text: '—' });
  return el('ul', { className: 'bk-list tx-payments' }, rr.payments.map((l) => {
    const how = l.how === 'auto' ? 'automaattinen' : 'päätöksellä';
    const li = el('li', {}, [`${formatDate(l.payment.date)} · ${CHANNEL[l.payment.channel]} · ${euros(l.payment.amountCents)} · ${how}`]);
    if (l.how === 'auto') {
      const d: Decision = { type: 'reject', paymentId: l.payment.id, registrantId: rr.registrant.id };
      li.append(' ', button('Ei kuulu tälle', 'ghost', () => h.decide(r.event.id, d), `Ei kuulu tälle: ${rr.registrant.displayName}, ${euros(l.payment.amountCents)}`));
    }
    if (l.how === 'decision') {
      const d: Decision = { type: 'assign', paymentId: l.payment.id, registrantId: rr.registrant.id };
      li.append(' ', button('Kumoa', 'ghost', () => h.undo(r.event.id, d), `Kumoa kohdistus: ${rr.registrant.displayName}, ${euros(l.payment.amountCents)}`));
    }
    return li;
  }));
}

function bccBlock(label: string, noun: string, text: string, missing: string[], h: ResultHandlers, ctx: CardContext, guard: boolean): HTMLElement {
  const b = button(label, 'secondary', () => {
    const copy = () => h.copy(text, 'Sähköpostit kopioitu');
    if (text !== '' && guard && !ctx.hasStatement) h.ifConfirmed(NO_EMAIL_CONFIRM, copy);
    else copy();
  }, undefined, 'copy');
  const wrap = el('div', { className: 'tx-bcc' }, [b]);
  if (missing.length > 0) wrap.append(el('p', { className: 'bk-hint' }, [`${missing.length} ${noun} ei ole sähköpostia: `, priv(missing.join(', '))]));
  return wrap;
}

function modeToggle(id: string, ctx: CardContext): HTMLElement {
  const make = (label: string, collection: boolean) => {
    const b = el('button', { className: 'btn btn--ghost btn--sm', attrs: { type: 'button', 'aria-pressed': String(ctx.collectionMode.has(id) === collection) }, text: label });
    return b;
  };
  const remind = make('Muistutus', false);
  const collect = make('Perintä', true);
  const set = (collection: boolean) => {
    if (collection) ctx.collectionMode.add(id);
    else ctx.collectionMode.delete(id);
    remind.setAttribute('aria-pressed', String(!collection));
    collect.setAttribute('aria-pressed', String(collection));
  };
  remind.addEventListener('click', () => set(false));
  collect.addEventListener('click', () => set(true));
  return el('div', { className: 'tx-toggle bk-noprint', attrs: { role: 'group', 'aria-label': 'Rivien viesti' } }, [el('span', { className: 'bk-hint', text: 'Rivien viesti:' }), remind, collect]);
}

/** Event-level reminder and collection copy buttons and the toggle for the row buttons. */
function messageTools(r: EventResult, h: ResultHandlers, ctx: CardContext): HTMLElement[] {
  return [
    el('div', { className: 'tx-actions' }, [
      button('Kopioi muistutusviesti', 'secondary', () => h.copy(eventMessage(r, ctx.templates, false), 'Viesti kopioitu')),
      button('Kopioi perintäviesti', 'secondary', () => h.copy(eventMessage(r, ctx.templates, true), 'Viesti kopioitu')),
    ]),
    modeToggle(r.event.id, ctx),
  ];
}

function unpaidSection(r: EventResult, h: ResultHandlers, ctx: CardContext): HTMLElement | null {
  const unpaid = unpaidResults(r);
  if (unpaid.length === 0) return null;
  const out = el('section', { className: 'tx-list' }, [heading('x', 'Maksamatta', unpaid.length)]);
  out.append(
    el('div', { className: 'tx-toolbar' }, [
      bccBlock('Kopioi sähköpostit (BCC)', 'maksamattomalla', unpaidBcc(r), unpaidWithoutEmail(r), h, ctx, true),
      ...messageTools(r, h, ctx),
      moveAllButton('Siirrä kaikki perintään', r, unpaid, h, ctx),
    ]),
    table('Maksamatta', [{ text: 'Nimi' }, { text: 'Sähköposti' }, { text: 'Odotettu', num: true }, { text: 'Toiminnot' }],
      unpaid.map((rr) => registrantRow(r, rr, h, ctx, { message: true, status: false }))),
  );
  return out;
}

function unregisteredSection(r: EventResult, h: ResultHandlers, ctx: CardContext): HTMLElement | null {
  if (r.unregistered.length === 0) return null;
  const groups = linkGroups(ctx.events);
  return el('section', { className: 'tx-list' }, [
    heading('info', 'Maksaneet ilman ilmoittautumista', r.unregistered.length),
    el('div', { className: 'tx-toolbar' }, [button('Kopioi lista', 'secondary', () => h.copy(unregisteredText(r), 'Lista kopioitu'), undefined, 'copy')]),
    table('Maksaneet ilman ilmoittautumista', PAYMENT_HEAD,
      r.unregistered.map((p) => paymentRow(p, groups, r.event.id, h, ctx.multiRef.has(p.id), rejectsOf(ctx.stored, [r.event.id], p.id)))),
  ]);
}

function deviationsSection(r: EventResult, h: ResultHandlers, ctx: CardContext): HTMLElement | null {
  const rows = r.registrants.filter((x) => DEVIATIONS.includes(x.status));
  if (rows.length === 0) return null;
  const shorts = shortResults(r);
  const out = el('section', { className: 'tx-list' }, [heading('alert', 'Summapoikkeamat', rows.length)]);
  if (shorts.length > 0) {
    const tools: (HTMLElement | null)[] = [bccBlock('Kopioi vajaasti maksaneiden sähköpostit (BCC)', 'vajaasti maksaneella', shortBcc(r), shortWithoutEmail(r), h, ctx, false)];
    if (unpaidResults(r).length === 0) tools.push(...messageTools(r, h, ctx));
    tools.push(moveAllButton('Siirrä vajaasti maksaneet perintään', r, shorts, h, ctx));
    out.append(el('div', { className: 'tx-toolbar' }, tools));
  }
  out.append(table('Summapoikkeamat',
    [{ text: 'Nimi' }, { text: 'Sähköposti' }, { text: 'Odotettu', num: true }, { text: 'Tila' }, { text: 'Maksut' }, { text: 'Toiminnot' }],
    rows.map((rr) => registrantRow(r, rr, h, ctx, { message: rr.status === 'short', status: true }))));
  return out;
}

function resolvedSection(r: EventResult, h: ResultHandlers, ctx: CardContext): HTMLElement | null {
  const people = r.registrants.filter((x) => x.status === 'resolved');
  if (people.length + r.resolvedPayments.length === 0) return null;
  const id = r.event.id;
  const registrants = r.registrants.map((x) => x.registrant);
  const undo = (d: Decision, what: string) => button('Kumoa', 'ghost', () => h.undo(id, d), `Kumoa selvitys: ${what}`);
  const rows = [
    ...people.map((rr) => {
      const last = td('Toiminnot', undo({ type: 'resolveRegistrant', registrantId: rr.registrant.id, note: rr.note ?? '' }, rr.registrant.displayName), 'is-actions');
      const mark = debtMark(r, rr, h, ctx);
      if (mark) last.append(mark);
      const note = td('Huomautus', priv(rr.note ?? '—'));
      if (sharesEmail(rr.registrant, registrants)) note.append(el('span', { className: 'bk-hint', text: SHARED_EMAIL }));
      return el('tr', {}, [
        td('Selvitetty', priv(rr.registrant.displayName || '—'), 'is-strong'),
        td('Tieto', 'Ilmoittautunut'),
        note,
        last,
      ]);
    }),
    ...r.resolvedPayments.map(({ payment: p, note }) => el('tr', {}, [
      td('Selvitetty', priv(p.payerName || '—'), 'is-strong'),
      td('Tieto', `Maksu ${euros(p.amountCents)} · ${formatDate(p.date)} · ${CHANNEL[p.channel]}`),
      td('Huomautus', priv(note || '—')),
      td('Toiminnot', undo({ type: 'resolvePayment', paymentId: p.id, note }, p.payerName), 'is-actions'),
    ])),
  ];
  return el('section', { className: 'tx-list' }, [
    heading('check', 'Selvitetyt', rows.length),
    table('Selvitetyt', [{ text: 'Nimi' }, { text: 'Tieto' }, { text: 'Huomautus' }, { text: 'Toiminnot' }], rows),
  ]);
}

function paidSection(r: EventResult, h: ResultHandlers, ctx: CardContext): HTMLElement | null {
  const paid = r.registrants.filter((x) => x.status === 'paid');
  if (paid.length === 0) return null;
  const rows = paid.map((rr) => {
    const last = td('Maksut', paymentsList(r, rr, h));
    const mark = debtMark(r, rr, h, ctx);
    if (mark) last.append(mark);
    return el('tr', {}, [
      td('Nimi', priv(rr.registrant.displayName || '—'), 'is-strong'),
      td('Sähköposti', priv(rr.registrant.email || '—'), 'is-muted'),
      td('Odotettu', rr.registrant.expectedCents === null ? '—' : euros(rr.registrant.expectedCents), 'is-num'),
      last,
    ]);
  });
  return el('details', { className: 'tx-list tx-paid' }, [
    el('summary', {}, [icon('check'), `Maksettu (${paid.length})`]),
    table('Maksettu', [{ text: 'Nimi' }, { text: 'Sähköposti' }, { text: 'Odotettu', num: true }, { text: 'Maksut' }], rows),
  ]);
}

function summary(r: EventResult, h: ResultHandlers, ctx: CardContext): HTMLElement {
  const t = r.totals;
  const line = (label: string, cents: number, count?: number) =>
    el('li', {}, [`${label}${count === undefined ? '' : ` ${count} kpl`} `, amount(cents, label.toLowerCase(), h)]);
  const out = el('div', { className: 'tx-summary' }, [
    el('p', { className: 'tx-summary__main' }, [
      'Odotettu ', amount(t.expectedCents, 'odotettu', h), ` (${t.registrants} ilmoittautunutta)   Saatu `, amount(t.receivedCents, 'saatu', h),
    ]),
    el('ul', { className: 'tx-channels' }, [
      line('MobilePay viitteellä', t.mobilepayRef.cents, t.mobilepayRef.count),
      line('MobilePay ilman viitettä', t.mobilepayNoRef.cents, t.mobilepayNoRef.count),
      line('Tilisiirto', t.transfer.cents, t.transfer.count),
    ]),
  ]);
  // Payments that are not in "Saatu": several events' references (R11) and payments marked resolved.
  const besides = [
    { label: 'Lisäksi usean tapahtuman viitteellä', what: 'usean tapahtuman viitteellä', c: t.multiRef },
    { label: 'Lisäksi selvitetyiksi merkittyjä maksuja', what: 'selvitetyiksi merkityt maksut', c: t.resolved },
  ].filter((b) => b.c.count > 0);
  if (besides.length > 0) {
    out.append(el('ul', { className: 'tx-channels' }, besides.map((b) =>
      el('li', {}, [`${b.label}: ${b.c.count} kpl, `, amount(b.c.cents, b.what, h)]))));
  }
  const notes: string[] = [];
  if (t.resolvedRegistrants > 0) notes.push(`Selvitetyksi merkittyjä ilmoittautuneita ${t.resolvedRegistrants} (ei mukana odotetussa summassa).`);
  if (t.unmapped > 0) notes.push(`${t.unmapped} ilmoittautuneen summa jäi mäppäämättä, joten sitä ei tarkistettu.`);
  notes.push(...debtHints(r, ctx.debts));
  for (const n of notes) out.append(el('p', { className: 'bk-hint', text: n }));
  out.append(
    el('div', { className: 'tx-counts' }, [
      pill('ok', 'check', `${t.paid} maksettu`),
      pill(t.suggestions > 0 ? 'warn' : 'neutral', 'alert', `${t.suggestions} kuitattavaa`),
      pill(t.unpaid > 0 ? 'error' : 'neutral', 'x', `${t.unpaid} maksamatta`),
      pill(t.unregistered > 0 ? 'warn' : 'neutral', 'info', `${t.unregistered} ilman ilmoittautumista`),
      pill(t.deviations > 0 ? 'warn' : 'neutral', 'alert', `${t.deviations} summapoikkeamaa`),
    ]),
    el('p', { className: 'bk-hint', text: DATA_NOTE }),
  );
  return out;
}

export function renderEventCard(r: EventResult, h: ResultHandlers, ctx: CardContext): HTMLElement {
  const id = r.event.id;
  const name = r.event.title;
  const title = el('h2', { text: r.event.label, attrs: { tabindex: '-1' }, dataset: { heading: id } });
  const head = el('div', { className: 'panel__head' }, [title]);
  const actions = el('div', { className: 'tx-actions bk-noprint' });
  actions.append(button('Merkitse tarkistetuksi', 'primary', () => {
    h.ifConfirmed(`Merkitäänkö ${name} tarkistetuksi? Tapahtuman tallennetut päätökset (${ctx.decisions} kpl) poistetaan.${leftOutNote(leftOut(r, ctx.debts))}`, () => h.markChecked(r));
  }, `Merkitse tarkistetuksi: ${name}`));
  if (ctx.decisions > 0) {
    actions.append(button('Poista tallennetut päätökset', 'ghost', () => {
      h.ifConfirmed(`Poistetaanko tapahtuman ${name} tallennetut päätökset (${ctx.decisions} kpl)?`, () => h.clearDecisions(id));
    }, `Poista tallennetut päätökset: ${name}`, 'trash'));
  }
  head.append(actions);
  const body = el('div', { className: 'panel__body tx-card__body' });
  if (!r.ready) {
    body.append(el('p', { className: 'panel__desc', text: r.notReadyReason ?? '' }));
    const resolved = resolvedSection(r, h, ctx);
    if (resolved) body.append(resolved);
  } else {
    const parts = [
      summary(r, h, ctx), suggestionsSection(r, h, ctx.stored), rejectedSection(r, h, ctx.stored), unpaidSection(r, h, ctx), unregisteredSection(r, h, ctx),
      deviationsSection(r, h, ctx), resolvedSection(r, h, ctx), paidSection(r, h, ctx),
    ];
    body.append(...parts.filter((p): p is HTMLElement => p !== null));
  }
  return el('section', { className: 'panel tx-card', dataset: { card: id }, attrs: { 'aria-label': name } }, [head, body]);
}
