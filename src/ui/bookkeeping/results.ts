/** Reconciliation table, sales point cards and the previous-year section. */
import type { BookkeepingResult } from '../../domain/bookkeeping';
import type { Match, MatchStatus } from '../../domain/bookkeeping/reconcile';
import type { Period } from '../../domain/bookkeeping/settlements';
import { formatDate } from '../../domain/format';
import { texts } from '../../texts';
import { el, icon, type IconName } from '../dom';
import { euros, plainAmount, salesPointCard, td, type AttachmentSlot } from './cards';

const STATUS: Record<MatchStatus, { cls: string; icon: IconName }> = {
  ok: { cls: ' status--ok', icon: 'check' },
  difference: { cls: ' status--error', icon: 'alert' },
  check: { cls: ' status--warn', icon: 'alert' },
  missing: { cls: ' status--error', icon: 'alert' },
  incomplete: { cls: '', icon: 'info' },
};

const range = (from: string, to: string) => (from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`);

function matchRows(m: Match): HTMLElement[] {
  const words = texts.bookkeeping.reconciliation;
  const { columns } = words;
  const s = STATUS[m.status];
  const pill = el('span', { className: `status${s.cls}` }, [icon(s.icon), words.status[m.status]]);
  // A difference only means something for a complete settlement; incomplete and missing ones show none.
  const diff = m.status === 'difference' ? plainAmount(m.differenceCents) : '–';
  // A row without a report shows its reference too, so it can be found in the MobilePay portal.
  const salesPoint = m.status === 'missing' && m.row.reference
    ? el('span', {}, [m.row.salesPoint ?? '', el('span', { className: 'bk-hint is-tabular', text: words.reference(m.row.reference) })])
    : (m.row.salesPoint ?? '');
  const rows = [
    el('tr', {}, [
      td(columns.bookingDate, formatDate(m.row.bookingDate), 'is-tabular'),
      td(columns.salesPoint, salesPoint),
      td(columns.period, m.period ? range(m.period.firstDate, m.period.lastDate) : '–', 'is-tabular'),
      td(columns.statement, euros(m.row.amountCents), 'is-num'),
      td(columns.report, m.period?.payoutCents != null && m.status !== 'incomplete' ? euros(m.period.payoutCents) : '–', 'is-num'),
      td(columns.difference, diff, 'is-num'),
      td(columns.status, pill),
    ]),
  ];
  if (m.notes.length > 0) {
    rows.push(el('tr', { className: 'bk-notes' }, [
      el('td', { attrs: { colspan: '7' } }, [el('ul', { className: 'bk-list' }, m.notes.map((n) => el('li', { text: n })))]),
    ]));
  }
  return rows;
}

function reconciliationTable(res: BookkeepingResult): HTMLElement {
  const { title, columns: c } = texts.bookkeeping.reconciliation;
  const heads = [c.bookingDate, c.salesPoint, c.period, c.statement, c.report, c.difference, c.status];
  return el('div', { className: 'table-wrap' }, [el('table', { className: 'table bk-recon', attrs: { 'aria-label': title } }, [
    el('thead', {}, [el('tr', {}, heads.map((h, i) => el('th', { className: i >= 3 && i <= 5 ? 'is-num' : '', text: h, attrs: { scope: 'col' } })))]),
    el('tbody', {}, res.matches.flatMap(matchRows)),
  ])]);
}

function periodLine(p: Period): HTMLElement {
  const net = p.rows.reduce((sum, r) => (r.type === 'payout' ? sum : sum + r.amountCents), 0);
  const salesPoint = `${p.salesPoint}${p.salesPointName ? ` (${p.salesPointName})` : ''}`;
  const label = texts.bookkeeping.reconciliation.periodNet(salesPoint, range(p.firstDate, p.lastDate));
  return el('li', {}, [`${label} `, plainAmount(net)]);
}

function extras(res: BookkeepingResult): HTMLElement[] {
  const words = texts.bookkeeping.reconciliation;
  const out: HTMLElement[] = [];
  if (res.notOnStatement.length > 0) {
    out.push(el('details', { className: 'bk-details' }, [
      el('summary', { text: words.otherMonths(res.notOnStatement.length) }),
      el('p', { className: 'bk-hint', text: words.otherMonthsText }),
      el('ul', { className: 'bk-list' }, res.notOnStatement.map(periodLine)),
    ]));
  }
  if (res.unpaid.length > 0) {
    out.push(
      el('h4', { className: 'bk-sub', text: words.unpaid }),
      el('p', { className: 'bk-hint', text: words.unpaidText }),
      el('ul', { className: 'bk-list' }, res.unpaid.map(periodLine)),
    );
  }
  if (res.suspects.length > 0) {
    out.push(
      el('h4', { className: 'bk-sub', text: words.suspects }),
      el('ul', { className: 'bk-list' }, res.suspects.map((s) =>
        el('li', {}, [
          `${formatDate(s.bookingDate)} · ${euros(s.amountCents)} · `,
          // The payer is a name, so print hides the sentence.
          el('span', { className: 'bk-private', text: words.suspect(s.payer || words.noPayer) }),
        ]),
      )),
    );
  }
  return out;
}

const netOf = (list: readonly { totals: { net: number } }[]) => list.reduce((n, t) => n + t.totals.net, 0);

export function renderResults(container: HTMLElement, res: BookkeepingResult): void {
  const words = texts.bookkeeping.reconciliation;
  const open = res.gate.open;
  const recon = el('section', { className: 'panel', attrs: { 'aria-labelledby': 'bk-recon-title' } }, [
    el('div', { className: 'panel__head' }, [el('h2', { text: words.title, attrs: { id: 'bk-recon-title' } })]),
    el('div', { className: 'panel__body panel__body--flush' }, [reconciliationTable(res)]),
  ]);
  const more = extras(res);
  if (more.length > 0) recon.append(el('div', { className: 'panel__body bk-card' }, more));

  // One button per sales point: on its current card, or on the previous-year card when it only has rows there.
  const currentPoints = new Set(res.current.map((t) => t.salesPoint));
  const slotOf = (salesPoint: string, isCurrent: boolean): AttachmentSlot => {
    if (!isCurrent && currentPoints.has(salesPoint)) return undefined;
    if (!res.attachments) return null;
    return res.attachments.find((a) => a.salesPoint === salesPoint);
  };

  const nodes: HTMLElement[] = [recon];
  if (res.current.length > 0) {
    nodes.push(el('h2', { className: 'bk-heading', text: words.totals }), ...res.current.map((t) => salesPointCard(t, open, slotOf(t.salesPoint, true))));
  }
  if (res.previousYear.length > 0) {
    nodes.push(
      el('h2', { className: 'bk-heading', text: words.previousYear }),
      el('p', { className: 'bk-hint', text: words.previousYearText }),
      ...res.previousYear.map((t) => salesPointCard(t, open, slotOf(t.salesPoint, false))),
    );
  }
  const cur = netOf(res.current);
  const prev = netOf(res.previousYear);
  const line: (Node | string)[] = [`${words.monthNet} `, plainAmount(cur)];
  if (res.previousYear.length > 0) line.push(` + ${words.previousYearNet} `, plainAmount(prev));
  line.push(' = ', plainAmount(cur + prev), `. ${words.statementTotal(euros(res.removedCents))}`);
  nodes.push(el('p', { className: 'bk-reconline' }, line.map((c) => (typeof c === 'string' ? document.createTextNode(c) : c))));
  container.replaceChildren(...nodes);
}

// Collapsed lists must be open on paper; restore them afterwards.
let reopen: HTMLDetailsElement[] = [];
window.addEventListener('beforeprint', () => {
  reopen = Array.from(document.querySelectorAll<HTMLDetailsElement>('#bk-results details:not([open])'));
  for (const d of reopen) d.open = true;
});
window.addEventListener('afterprint', () => {
  for (const d of reopen) d.open = false;
  reopen = [];
});
