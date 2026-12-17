/** Sales point cards ("Summat myyntipaikoittain"): totals, voucher lines, reference split and refunds. */
import type { SalesPointTotals, VoucherLine } from '../../domain/bookkeeping/reconcile';
import { centsForClipboard, formatCents } from '../../domain/bookkeeping/values';
import { formatDate } from '../../domain/format';
import type { Attachment } from '../../domain/bookkeeping/attachment';
import { copyText } from '../../services/clipboard';
import { isDesktop, saveFile } from '../../services/platform';
import { el, icon } from '../dom';
import { toast } from '../toast';

export const euros = (cents: number) => `${formatCents(cents)} €`;

/** An amount with a button that copies it as `1234,50`. `what` names the figure for screen readers. */
export function amount(cents: number, what: string, copy = true): HTMLElement {
  const wrap = el('span', { className: 'bk-amount' }, [el('span', { text: euros(cents) })]);
  if (!copy) return wrap;
  const btn = el('button', {
    className: 'btn btn--ghost btn--icon bk-copy',
    attrs: { type: 'button', 'aria-label': `Kopioi ${what}: ${centsForClipboard(cents)}`, title: 'Kopioi' },
  }, [icon('copy')]);
  btn.addEventListener('click', () => {
    void copyText(centsForClipboard(cents)).then((ok) =>
      ok ? toast('Kopioitu') : toast('Kopiointi ei onnistunut.', { tone: 'error' }),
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

function voucherRow(line: VoucherLine, what: string): HTMLElement {
  const label = el('td', { attrs: { 'data-label': 'Selite' } }, [el('span', { text: line.label })]);
  // A refund's message tells which event it belongs to; free text, so print hides it.
  if (line.detail) label.append(el('span', { className: 'bk-hint bk-private', text: `”${line.detail}”` }));
  if (line.chooseAccount) label.append(el('span', { className: 'bk-hint', text: 'valitse tili Kitsaassa' }));
  if (line.needsAction) label.append(el('span', { className: 'bk-action' }, [icon('alert'), line.needsAction]));
  const cell = (cents: number, side: string) =>
    td(side, cents === 0 ? '' : amount(cents, `${side.toLowerCase()} ${line.label}, ${what}`), 'is-num');
  return el('tr', {}, [label, cell(line.debit, 'Debet'), cell(line.credit, 'Kredit')]);
}

function voucherTable(t: SalesPointTotals): HTMLElement {
  const what = `myyntipaikka ${t.salesPoint}`;
  const debit = t.voucher.reduce((s, l) => s + l.debit, 0);
  const credit = t.voucher.reduce((s, l) => s + l.credit, 0);
  const foot = el('tfoot', {}, [el('tr', { className: 'bk-total' }, [
    el('th', { text: debit === credit ? 'Yhteensä (debet = kredit)' : 'Yhteensä', attrs: { scope: 'row' } }),
    td('Debet', euros(debit), 'is-num'),
    td('Kredit', euros(credit), 'is-num'),
  ])]);
  return table(`Tositerivit, ${what}`, [{ text: 'Selite' }, { text: 'Debet', num: true }, { text: 'Kredit', num: true }], t.voucher.map((l) => voucherRow(l, what)), foot);
}

function referenceSection(t: SalesPointTotals, gateOpen: boolean): HTMLElement[] {
  if (!t.references) return [];
  const what = `myyntipaikka ${t.salesPoint}`;
  const rows = t.references.map((r) =>
    el('tr', {}, [
      td('Viite', r.reference, 'is-tabular'),
      td('Brutto', amount(r.saleCents, `viite ${r.reference}, ${what}`, gateOpen), 'is-num'),
      td('Maksuja', String(r.count), 'is-num'),
    ]),
  );
  const nr = t.noReference;
  rows.push(el('tr', {}, [
    td('Viite', 'Ilman viitettä'),
    td('Brutto', amount(nr.saleCents, `ilman viitettä, ${what}`, gateOpen), 'is-num'),
    td('Maksuja', String(nr.count), 'is-num'),
  ]));
  const out: HTMLElement[] = [
    el('h4', { className: 'bk-sub', text: 'Myynti viitteittäin' }),
    table(`Myynti viitteittäin, ${what}`, [{ text: 'Viite' }, { text: 'Brutto', num: true }, { text: 'Maksuja', num: true }], rows),
  ];
  if (nr.items.length > 0) {
    const list = el('ul', { className: 'bk-list' }, nr.items.map((i) =>
      el('li', { text: `${formatDate(i.date)} · ${euros(i.cents)} · ${i.message || '(ei viestiä)'}` }),
    ));
    // Messages are free text and may hold personal data, so print hides the whole list.
    out.push(el('details', { className: 'bk-details bk-private' }, [el('summary', { text: `Ilman viitettä (${nr.count}) – näytä maksut` }), list]));
  }
  return out;
}

/** undefined: this card has no attachment button; null: the download gate is closed; otherwise the built attachment. */
export type AttachmentSlot = Attachment | null | undefined;

function attachmentControl(slot: Exclude<AttachmentSlot, undefined>, what: string): HTMLElement {
  if (slot && !slot.ok) return el('p', { className: 'bk-hint bk-noprint', text: slot.error });
  const btn = el('button', {
    className: 'btn btn--secondary btn--sm',
    attrs: { type: 'button', 'aria-label': `Lataa tositteen liite, ${what}` },
  }, [icon('download'), 'Lataa tositteen liite']);
  if (!slot) {
    btn.disabled = true;
    btn.title = 'Ei voi ladata – katso syy yhteenvedosta.';
    return btn;
  }
  let saving = false;
  btn.addEventListener('click', () => {
    if (saving) return;
    saving = true;
    void (async () => {
      try {
        const saved = await saveFile(slot.bytes, { fileName: slot.fileName, filter: { name: 'CSV-tiedosto', extensions: ['csv'] } });
        if (saved) toast(isDesktop ? 'Liite tallennettu' : 'Liite ladattu');
      } catch {
        toast('Liitettä ei voitu tallentaa.', { tone: 'error' });
      } finally {
        saving = false;
      }
    })();
  });
  return btn;
}

export function salesPointCard(t: SalesPointTotals, gateOpen: boolean, attachment?: AttachmentSlot): HTMLElement {
  const what = `myyntipaikka ${t.salesPoint}`;
  const kvRows: [string, number | string][] = [
    ['Myynti brutto', t.totals.sale],
    ['Hyvitykset', t.totals.refund],
    ['Palkkiot', t.totals.fees],
    ...t.totals.other.map((o): [string, number] => [`Muu rivi: ${o.type}`, o.cents]),
    ['Netto', t.totals.net],
    ['Tilityksiä', String(t.settlements)],
  ];
  const kv = el('dl', { className: 'kv' }, kvRows.map(([k, v]) =>
    el('div', { className: 'kv__row' }, [
      el('dt', { text: k }),
      el('dd', {}, [typeof v === 'number' ? amount(v, `${k.toLowerCase()}, ${what}`, gateOpen) : document.createTextNode(v)]),
    ]),
  ));
  const body = el('div', { className: 'panel__body bk-card' }, [kv, el('h4', { className: 'bk-sub', text: 'Tositerivit' })]);

  if (gateOpen) {
    body.append(voucherTable(t));
  } else {
    body.append(el('div', { className: 'callout callout--neutral callout--note' }, [
      icon('info'),
      el('div', { className: 'callout__body' }, [el('p', { className: 'callout__title', text: 'Tositerivejä ei voi ladata – katso syy yhteenvedosta.' })]),
    ]));
  }
  body.append(...referenceSection(t, gateOpen));

  if (t.refunds.length > 0) {
    body.append(
      el('h4', { className: 'bk-sub', text: 'Hyvitykset' }),
      el('ul', { className: 'bk-list' }, t.refunds.map((r) =>
        el('li', {}, [
          `${formatDate(r.date)} · `,
          amount(r.cents, `hyvitys ${formatDate(r.date)}, ${what}`, gateOpen),
          el('span', { className: 'bk-private', text: ` · ${r.message || '(ei viestiä)'}` }),
        ]),
      )),
    );
  }
  if (attachment !== undefined) {
    const parts = [attachmentControl(attachment, what)];
    // The attachment lists payers' names and phone-number fragments.
    if (attachment?.ok) parts.push(el('p', { className: 'bk-hint bk-noprint', text: 'Liite sisältää maksajien nimiä – säilytä se kirjanpidon liitteenä.' }));
    body.append(el('div', { className: 'bk-attachment' }, parts));
  }
  const title = t.name && t.name !== t.salesPoint ? `${t.salesPoint} – ${t.name}` : `Myyntipaikka ${t.salesPoint}`;
  return el('section', { className: 'panel', attrs: { 'aria-label': `Myyntipaikka ${t.salesPoint}` } }, [
    el('div', { className: 'panel__head' }, [el('h3', { text: title })]),
    body,
  ]);
}
