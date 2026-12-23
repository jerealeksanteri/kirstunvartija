/** Sales point cards ("Summat myyntipaikoittain"): totals, voucher lines, reference split and refunds. */
import type { SalesPointTotals, VoucherLine } from '../../domain/bookkeeping/reconcile';
import { centsForClipboard, formatCents } from '../../domain/bookkeeping/values';
import { formatDate } from '../../domain/format';
import type { Attachment } from '../../domain/bookkeeping/attachment';
import { copyText } from '../../services/clipboard';
import { isDesktop, saveFile } from '../../services/platform';
import { texts } from '../../texts';
import { el, icon } from '../dom';
import { toast } from '../toast';

export const euros = (cents: number) => `${formatCents(cents)} €`;

/** An amount without a copy button. */
export const plainAmount = (cents: number): HTMLElement => el('span', { className: 'bk-amount' }, [el('span', { text: euros(cents) })]);

/** An amount with a button that copies it as `1234,50`. `what` names the figure for screen readers. */
function amount(cents: number, what: string, copy = true): HTMLElement {
  const wrap = plainAmount(cents);
  if (!copy) return wrap;
  const words = texts.bookkeeping.card;
  const btn = el('button', {
    className: 'btn btn--ghost btn--icon bk-copy',
    attrs: { type: 'button', 'aria-label': words.copyFigure(what, centsForClipboard(cents)), title: texts.common.copy },
  }, [icon('copy')]);
  btn.addEventListener('click', () => {
    void copyText(centsForClipboard(cents)).then((ok) =>
      ok ? toast(texts.common.copied) : toast(texts.common.copyFailed, { tone: 'error' }),
    );
  });
  wrap.append(btn);
  return wrap;
}

export const td = (label: string, child: Node | string, className = ''): HTMLElement =>
  el('td', { className, attrs: { 'data-label': label } }, [typeof child === 'string' ? document.createTextNode(child) : child]);

function table(label: string, head: { text: string; num?: boolean }[], body: HTMLElement[], foot?: HTMLElement): HTMLElement {
  const t = el('table', { className: 'table', attrs: { 'aria-label': label } }, [
    el('thead', {}, [el('tr', {}, head.map((h) => el('th', { className: h.num ? 'is-num' : '', text: h.text, attrs: { scope: 'col' } })))]),
    el('tbody', {}, body),
  ]);
  if (foot) t.append(foot);
  return el('div', { className: 'table-wrap' }, [t]);
}

function voucherRow(line: VoucherLine, salesPoint: string): HTMLElement {
  const words = texts.bookkeeping.card;
  const label = el('td', { attrs: { 'data-label': words.description } }, [el('span', { text: line.label })]);
  // A refund's message tells which event it belongs to; free text, so print hides it.
  if (line.detail) label.append(el('span', { className: 'bk-hint bk-private', text: texts.common.quoted(line.detail) }));
  if (line.chooseAccount) label.append(el('span', { className: 'bk-hint', text: words.chooseAccount }));
  if (line.needsAction) label.append(el('span', { className: 'bk-action' }, [icon('alert'), line.needsAction]));
  const cell = (cents: number, side: string, what: string) => td(side, cents === 0 ? '' : amount(cents, what), 'is-num');
  return el('tr', {}, [
    label,
    cell(line.debit, words.debit, words.debitOf(line.label, salesPoint)),
    cell(line.credit, words.credit, words.creditOf(line.label, salesPoint)),
  ]);
}

function voucherTable(t: SalesPointTotals): HTMLElement {
  const words = texts.bookkeeping.card;
  const debit = t.voucher.reduce((s, l) => s + l.debit, 0);
  const credit = t.voucher.reduce((s, l) => s + l.credit, 0);
  const foot = el('tfoot', {}, [el('tr', { className: 'bk-total' }, [
    el('th', { text: debit === credit ? words.totalBalanced : words.total, attrs: { scope: 'row' } }),
    td(words.debit, euros(debit), 'is-num'),
    td(words.credit, euros(credit), 'is-num'),
  ])]);
  const head = [{ text: words.description }, { text: words.debit, num: true }, { text: words.credit, num: true }];
  return table(words.voucherOf(t.salesPoint), head, t.voucher.map((l) => voucherRow(l, t.salesPoint)), foot);
}

function referenceSection(t: SalesPointTotals, gateOpen: boolean): HTMLElement[] {
  if (!t.references) return [];
  const words = texts.bookkeeping.card;
  const rows = t.references.map((r) =>
    el('tr', {}, [
      td(words.reference, r.reference, 'is-tabular'),
      td(words.gross, amount(r.saleCents, words.referenceOf(r.reference, t.salesPoint), gateOpen), 'is-num'),
      td(words.payments, String(r.count), 'is-num'),
    ]),
  );
  const nr = t.noReference;
  rows.push(el('tr', {}, [
    td(words.reference, words.noReference),
    td(words.gross, amount(nr.saleCents, words.noReferenceOf(t.salesPoint), gateOpen), 'is-num'),
    td(words.payments, String(nr.count), 'is-num'),
  ]));
  const out: HTMLElement[] = [
    el('h4', { className: 'bk-sub', text: words.byReference }),
    table(words.byReferenceOf(t.salesPoint), [{ text: words.reference }, { text: words.gross, num: true }, { text: words.payments, num: true }], rows),
  ];
  if (nr.items.length > 0) {
    const list = el('ul', { className: 'bk-list' }, nr.items.map((i) =>
      el('li', { text: `${formatDate(i.date)} · ${euros(i.cents)} · ${i.message || words.noMessage}` }),
    ));
    // Messages are free text and may hold personal data, so print hides the whole list.
    out.push(el('details', { className: 'bk-details bk-private' }, [el('summary', { text: words.showNoReference(nr.count) }), list]));
  }
  return out;
}

/** undefined: this card has no attachment button; null: the download gate is closed; otherwise the built attachment. */
export type AttachmentSlot = Attachment | null | undefined;

function attachmentControl(slot: Exclude<AttachmentSlot, undefined>, salesPoint: string): HTMLElement {
  const words = texts.bookkeeping.card;
  if (slot && !slot.ok) return el('p', { className: 'bk-hint bk-noprint', text: slot.error });
  const btn = el('button', {
    className: 'btn btn--secondary btn--sm',
    attrs: { type: 'button', 'aria-label': words.attachmentOf(salesPoint) },
  }, [icon('download'), words.attachment]);
  if (!slot) {
    btn.disabled = true;
    btn.title = words.attachmentClosed;
    return btn;
  }
  let saving = false;
  btn.addEventListener('click', () => {
    if (saving) return;
    saving = true;
    void (async () => {
      try {
        const saved = await saveFile(slot.bytes, { fileName: slot.fileName, filter: { name: texts.bookkeeping.files.csv, extensions: ['csv'] } });
        if (saved) toast(isDesktop ? words.attachmentSaved : words.attachmentDownloaded);
      } catch {
        toast(words.attachmentFailed, { tone: 'error' });
      } finally {
        saving = false;
      }
    })();
  });
  return btn;
}

export function salesPointCard(t: SalesPointTotals, gateOpen: boolean, attachment?: AttachmentSlot): HTMLElement {
  const words = texts.bookkeeping.card;
  const kvRows: [string, number | string][] = [
    [words.grossSales, t.totals.sale],
    [words.refunds, t.totals.refund],
    [words.fees, t.totals.fees],
    ...t.totals.other.map((o): [string, number] => [words.other(o.type), o.cents]),
    [words.net, t.totals.net],
    [words.settlements, String(t.settlements)],
  ];
  const kv = el('dl', { className: 'kv' }, kvRows.map(([k, v]) =>
    el('div', { className: 'kv__row' }, [
      el('dt', { text: k }),
      el('dd', {}, [typeof v === 'number' ? amount(v, words.figureOf(k.toLowerCase(), t.salesPoint), gateOpen) : document.createTextNode(v)]),
    ]),
  ));
  const body = el('div', { className: 'panel__body bk-card' }, [kv, el('h4', { className: 'bk-sub', text: words.voucher })]);

  if (gateOpen) {
    body.append(voucherTable(t));
  } else {
    body.append(el('div', { className: 'callout callout--neutral callout--note' }, [
      icon('info'),
      el('div', { className: 'callout__body' }, [el('p', { className: 'callout__title', text: words.voucherClosed })]),
    ]));
  }
  body.append(...referenceSection(t, gateOpen));

  if (t.refunds.length > 0) {
    body.append(
      el('h4', { className: 'bk-sub', text: words.refunds }),
      el('ul', { className: 'bk-list' }, t.refunds.map((r) =>
        el('li', {}, [
          `${formatDate(r.date)} · `,
          amount(r.cents, words.refundOf(formatDate(r.date), t.salesPoint), gateOpen),
          el('span', { className: 'bk-private', text: ` · ${r.message || words.noMessage}` }),
        ]),
      )),
    );
  }
  if (attachment !== undefined) {
    const parts = [attachmentControl(attachment, t.salesPoint)];
    // The attachment lists payers' names and phone-number fragments.
    if (attachment?.ok) parts.push(el('p', { className: 'bk-hint bk-noprint', text: words.attachmentNote }));
    body.append(el('div', { className: 'bk-attachment' }, parts));
  }
  const title = t.name && t.name !== t.salesPoint ? `${t.salesPoint} – ${t.name}` : words.title(t.salesPoint);
  return el('section', { className: 'panel', attrs: { 'aria-label': words.title(t.salesPoint) } }, [
    el('div', { className: 'panel__head' }, [el('h3', { text: title })]),
    body,
  ]);
}
