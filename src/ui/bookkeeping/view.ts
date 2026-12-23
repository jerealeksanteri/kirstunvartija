/**
 * Kirjanpito view: file intake, summary and the cleaned statement. File contents and results live in
 * memory only; they are dropped when the route is left and on "Tyhjennä".
 */
import { detectKind, runBookkeeping, type BookkeepingResult, type BookkeepingRun, type FileKind, type FileStatus } from '../../domain/bookkeeping';
import { readCsv } from '../../domain/bookkeeping/csv';
import { formatCents } from '../../domain/bookkeeping/values';
import { formatDate } from '../../domain/format';
import type { Settings } from '../../domain/settings';
import { isDesktop, saveFile } from '../../services/platform';
import { texts } from '../../texts';
import { askConfirm } from '../confirm';
import { byId, el, icon, type IconName } from '../dom';
import { toast } from '../toast';
import { createIntake, type Entry } from './intake';
import { renderResults } from './results';

export interface BookkeepingView {
  open(): void;
  close(): void;
  /** Whether leaving the page for good would forget files, those that are still being read included. */
  hasFiles(): boolean;
}

const euros = (cents: number) => `${formatCents(cents)} €`;
const range = (from: string, to: string) => (from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`);
/** "5.1.–30.1.2026" within one year, otherwise the full range. */
const spanOf = (from: string, to: string) =>
  from.slice(0, 4) === to.slice(0, 4) && from !== to ? `${formatDate(from).slice(0, -4)}–${formatDate(to)}` : range(from, to);

function pill(tone: 'ok' | 'warn' | 'error' | 'neutral', iconName: IconName, text: string): HTMLElement {
  return el('span', { className: `status${tone === 'neutral' ? '' : ` status--${tone}`}` }, [icon(iconName), text]);
}

type CalloutTone = 'warn' | 'error' | 'neutral';

function callout(tone: CalloutTone, title: string, lines: readonly string[], text?: string): HTMLElement {
  const iconName: IconName = tone === 'neutral' ? 'info' : 'alert';
  const body = el('div', { className: 'callout__body' }, [el('p', { className: 'callout__title', text: title })]);
  if (text) body.append(el('p', { className: 'callout__text', text }));
  if (lines.length > 0) body.append(el('ul', { className: 'callout__list' }, lines.map((l) => el('li', { text: l }))));
  return el('div', { className: `callout callout--${tone} callout--note` }, [icon(iconName), body]);
}

export function createBookkeepingView(deps: { getSettings(): Settings }): BookkeepingView {
  const drop = byId('bk-drop');
  const input = byId<HTMLInputElement>('bk-input');
  const pick = byId<HTMLButtonElement>('bk-pick');
  const list = byId('bk-files');
  const clear = byId<HTMLButtonElement>('bk-clear');
  const summary = byId('bk-summary');
  const summaryBody = byId('bk-summary-body');
  const results = byId('bk-results');

  const intake = createIntake({ ask: askConfirm, onChange: update });
  let downloading = false;

  /* ------------------------------------------------------------ Intake */

  function kindOf(bytes: Uint8Array): FileKind {
    try {
      return detectKind(readCsv(bytes).header, deps.getSettings().bookkeeping);
    } catch {
      return 'unknown';
    }
  }

  async function readFiles(files: readonly File[]): Promise<Entry[]> {
    const incoming: Entry[] = [];
    for (const f of files) {
      let bytes: Uint8Array;
      try {
        bytes = new Uint8Array(await f.arrayBuffer());
      } catch {
        toast(texts.bookkeeping.files.readFailed(f.name), { tone: 'error' });
        continue;
      }
      incoming.push({ name: f.name, bytes, kind: kindOf(bytes) });
    }
    return incoming;
  }

  function reset(): void {
    intake.clear();
    showEmpty();
  }

  function showEmpty(): void {
    input.value = '';
    drop.classList.remove('is-over');
    list.replaceChildren();
    summaryBody.replaceChildren();
    summary.hidden = true;
    clear.hidden = true;
    results.replaceChildren();
  }

  /** Re-runs the whole bookkeeping on every add or remove. */
  function update(): void {
    const entries = intake.entries();
    if (entries.length === 0) {
      showEmpty();
      return;
    }
    const s = deps.getSettings();
    const run = runBookkeeping(entries, s.bookkeeping, s.salesPoints);
    list.replaceChildren(...run.files.map(fileRow));
    renderSummary(run);
    clear.hidden = false;
  }

  /* -------------------------------------------------------- File list */

  function fileRow(f: FileStatus): HTMLElement {
    const words = texts.bookkeeping.files;
    const meta = el('div', { className: 'file-row__meta' }, [
      f.ok ? pill('ok', 'check', words.read) : pill('error', 'alert', words.notUsed),
      el('span', { text: texts.bookkeeping.kinds[f.kind] }),
    ]);
    const li = el('li', { className: 'file-row' }, [el('div', { className: 'file-row__name', text: f.name }), meta]);
    const message = (text: string, link: string | null) => {
      const msg = el('p', { className: 'file-row__error', text });
      if (link) msg.append(' ', el('a', { text: link, attrs: { href: '#/asetukset' } }));
      li.append(msg);
    };
    if (f.error) {
      message(f.error, f.missingColumns ? words.checkColumns : null);
    } else {
      meta.append(el('span', { text: words.rows(f.rows) }));
      if (f.from && f.to) meta.append(el('span', { text: range(f.from, f.to) }));
      if (f.kind === 'report' && f.salesPoints.length > 0) {
        meta.append(el('span', { text: words.salesPoints(f.salesPoints.join(', ')) }));
      }
      if (f.typesNote) message(f.typesNote, words.checkTypes);
    }
    const remove = el('button', {
      className: 'btn btn--ghost btn--icon btn--danger file-row__remove',
      attrs: { type: 'button', 'aria-label': words.removeFile(f.name), title: words.remove },
    }, [icon('trash')]);
    remove.addEventListener('click', () => intake.remove(f.name));
    li.append(remove);
    return li;
  }

  /* ---------------------------------------------------------- Summary */

  function renderSummary(run: BookkeepingRun): void {
    summary.hidden = false;
    const body: HTMLElement[] = [];
    if (run.notice) body.push(callout('neutral', run.notice, []));
    if (run.result) {
      body.push(...summaryOf(run.result));
      renderResults(results, run.result);
    } else {
      results.replaceChildren();
    }
    summaryBody.replaceChildren(el('div', { className: 'bk-summary' }, body));
  }

  function summaryOf(res: BookkeepingResult): HTMLElement[] {
    const words = texts.bookkeeping.summary;
    const out: HTMLElement[] = [];
    const st = res.statement;

    const facts: [string, string][] = [
      // First and last booking date, not the statement's period: a full month often starts after the 1st.
      [words.transactions, `${spanOf(st.from, st.to)} (${st.fileName})`],
      [words.totalRows, String(st.totalRows)],
      [words.removedRows, String(st.removedRows)],
      [words.keptRows, String(st.keptRows)],
    ];
    out.push(
      el('dl', { className: 'kv' }, facts.map(([k, v]) =>
        el('div', { className: 'kv__row' }, [el('dt', { text: k }), el('dd', { text: v })]),
      )),
    );
    if (st.multiMonth) {
      out.push(callout('neutral', words.multiMonth, [], words.multiMonthText));
    }

    const c = res.counts;
    const counts: HTMLElement[] = [
      pill('ok', 'check', words.ok(c.ok)),
      ...(c.difference ? [pill('error', 'alert', words.difference(c.difference))] : []),
      ...(c.check ? [pill('warn', 'alert', words.check(c.check))] : []),
      ...(c.missing ? [pill('error', 'alert', words.missing(c.missing))] : []),
      ...(c.incomplete ? [pill('neutral', 'info', words.incomplete(c.incomplete))] : []),
    ];
    out.push(el('ul', { className: 'bk-counts', attrs: { 'aria-label': words.settlements } }, counts.map((p) => el('li', {}, [p]))));

    if (res.incompleteNotices.length > 0) {
      out.push(callout('neutral', words.incompleteTitle, res.incompleteNotices));
    }
    if (res.needsAction.length > 0) {
      out.push(callout('warn', words.actionTitle, res.needsAction.map(
        (a) => words.unknownType(a.salesPoint, a.rawType, a.count, euros(a.cents)),
      )));
    }

    const info: string[] = [];
    if (res.notOnStatement.length > 0) info.push(words.otherMonths(res.notOnStatement.length));
    if (res.duplicates > 0) info.push(words.duplicates(res.duplicates));
    if (info.length > 0) out.push(callout('neutral', words.noteTitle, info));

    const warnings = warningsOf(res);
    if (warnings.length > 0) out.push(callout('warn', words.checkTitle, warnings));
    // With the gate closed the download callout lists them next to the reasons.
    if (res.gate.open && res.ledgerErrors.length > 0) out.push(callout('error', words.ledgerErrors, res.ledgerErrors));

    out.push(downloadBlock(res));
    const print = el('button', { className: 'btn btn--secondary bk-print', attrs: { type: 'button' } }, [icon('download'), words.print]);
    print.addEventListener('click', () => window.print());
    out.push(print);
    return out;
  }

  function warningsOf(res: BookkeepingResult): string[] {
    const words = texts.bookkeeping.summary;
    const w: string[] = [];
    if (res.suspects.length > 0) {
      const rows = res.suspects
        .map((s) => `${formatDate(s.bookingDate)} ${euros(s.amountCents)}`)
        .join('; ');
      w.push(words.suspects(res.suspects.length, rows));
    }
    const periods = res.matches.flatMap((m) => (m.period ? [m.period] : []));
    const topUps = periods.filter((p) => p.sums.topUp !== 0).length;
    if (topUps > 0) w.push(words.topUps(topUps));
    const refunds = [...res.current, ...res.previousYear].reduce((n, t) => n + t.refunds.length, 0);
    if (refunds > 0) w.push(words.refunds(refunds));
    const unknown = periods.reduce((n, p) => n + p.unknownTypes.reduce((m, u) => m + u.count, 0), 0);
    if (unknown > 0) w.push(words.unknownRows(unknown));
    for (const p of res.unpaid) {
      w.push(words.unpaid(p.salesPointName || p.salesPoint, range(p.firstDate, p.lastDate)));
    }
    return w;
  }

  function downloadBlock(res: BookkeepingResult): HTMLElement {
    const words = texts.bookkeeping.summary;
    const block = el('div', { className: 'bk-download' });
    if (!res.gate.open) {
      // The ledger errors explain the real cause when a saldo chain breaks and its rows turn into "missing".
      block.append(callout('error', words.gateClosed, [...res.gate.reasons, ...res.ledgerErrors]));
    }
    const btn = el('button', { className: 'btn btn--primary', attrs: { type: 'button' } }, [icon('download'), words.download]);
    btn.disabled = !res.gate.open;
    btn.addEventListener('click', () => void download(res));
    block.append(btn);
    // With the gate closed nothing is removed yet; the callout above explains why.
    if (res.gate.open) {
      block.append(el('p', {
        className: 'bk-download__caption',
        text: words.removed(res.statement.removedRows, res.statement.keptRows),
      }));
    }
    return block;
  }

  async function download(res: BookkeepingResult): Promise<void> {
    if (!res.gate.open || !res.cleaned || downloading) return;
    const words = texts.bookkeeping.summary;
    downloading = true;
    try {
      const saved = await saveFile(res.cleaned, {
        fileName: res.cleanedFileName,
        filter: { name: texts.bookkeeping.files.csv, extensions: ['csv'] },
      });
      if (saved) toast(isDesktop ? words.saved : words.downloaded);
    } catch {
      toast(words.saveFailed, { tone: 'error' });
    } finally {
      downloading = false;
    }
  }

  /* ----------------------------------------------------------- Wiring */

  pick.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    void intake.add(() => readFiles(files));
  });
  clear.addEventListener('click', reset);

  let dragDepth = 0;
  drop.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    drop.classList.add('is-over');
  });
  drop.addEventListener('dragover', (e) => e.preventDefault());
  drop.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) drop.classList.remove('is-over');
  });
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    drop.classList.remove('is-over');
    const files = Array.from(e.dataTransfer?.files ?? []);
    void intake.add(() => readFiles(files));
  });

  return {
    open() {
      /* Intake is idle until files arrive; nothing to prepare. */
    },
    close: reset,
    hasFiles: intake.hasFiles,
  };
}
