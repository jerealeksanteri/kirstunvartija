/**
 * Bookkeeper's Helper view: file intake, summary and the cleaned statement. File contents and results live in
 * memory only; they are dropped when the route is left and on "Tyhjennä".
 */
import { detectKind, runBookkeeping, type BookkeepingResult, type BookkeepingRun, type FileKind, type FileStatus, type InputFile } from '../../domain/bookkeeping';
import { readCsv } from '../../domain/bookkeeping/csv';
import { formatCents } from '../../domain/bookkeeping/values';
import { formatDate } from '../../domain/format';
import type { Settings } from '../../domain/settings';
import { isDesktop, saveFile } from '../../services/platform';
import { byId, el, icon, type IconName } from '../dom';
import { toast } from '../toast';
import { renderResults } from './results';

export interface BookkeepingView {
  open(): void;
  close(): void;
}

interface Entry extends InputFile {
  readonly kind: FileKind;
}

const KIND_LABELS: Record<FileKind, string> = {
  statement: 'OP:n tiliote',
  report: 'MobilePay-raportti',
  unknown: 'Tuntematon',
};

const euros = (cents: number) => `${formatCents(cents)} €`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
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

  let entries: Entry[] = [];
  /** Bumped by every reset so a file read that finishes after leaving the page is ignored. */
  let generation = 0;
  let downloading = false;

  /* ------------------------------------------------------------ Intake */

  function kindOf(bytes: Uint8Array): FileKind {
    try {
      return detectKind(readCsv(bytes).header, deps.getSettings().bookkeeping);
    } catch {
      return 'unknown';
    }
  }

  async function addFiles(files: readonly File[]): Promise<void> {
    if (files.length === 0) return;
    const gen = generation;
    const incoming: Entry[] = [];
    for (const f of files) {
      let bytes: Uint8Array;
      try {
        bytes = new Uint8Array(await f.arrayBuffer());
      } catch {
        toast(`Tiedostoa ${f.name} ei voitu lukea.`, { tone: 'error' });
        continue;
      }
      incoming.push({ name: f.name, bytes, kind: kindOf(bytes) });
    }
    if (gen !== generation) return;

    for (const entry of incoming) {
      entries = entries.filter((e) => e.name !== entry.name); // the same file again replaces itself
      if (entry.kind === 'statement') {
        const old = entries.find((e) => e.kind === 'statement');
        if (old) {
          if (!confirm(`Korvataanko tiliote ${old.name} tiedostolla ${entry.name}?`)) continue;
          entries = entries.filter((e) => e !== old);
        }
      }
      entries.push(entry);
    }
    update();
  }

  function removeEntry(name: string): void {
    entries = entries.filter((e) => e.name !== name);
    update();
  }

  function reset(): void {
    generation++;
    entries = [];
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
    if (entries.length === 0) {
      reset();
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
    const meta = el('div', { className: 'file-row__meta' }, [
      f.ok ? pill('ok', 'check', 'Luettu') : pill('error', 'alert', 'Ei käytössä'),
      el('span', { text: KIND_LABELS[f.kind] }),
    ]);
    const li = el('li', { className: 'file-row' }, [el('div', { className: 'file-row__name', text: f.name }), meta]);
    if (f.error) {
      const msg = el('p', { className: 'file-row__error', text: f.error });
      if (/sarakkeet/i.test(f.error)) {
        msg.append(' ', el('a', { text: 'Tarkista sarakkeiden nimet asetuksista.', attrs: { href: '#/asetukset' } }));
      }
      li.append(msg);
    } else {
      meta.append(el('span', { text: plural(f.rows, 'rivi', 'riviä') }));
      if (f.from && f.to) meta.append(el('span', { text: range(f.from, f.to) }));
      if (f.kind === 'report' && f.salesPoints.length > 0) {
        meta.append(el('span', { text: `Myyntipaikat: ${f.salesPoints.join(', ')}` }));
      }
    }
    const remove = el('button', {
      className: 'btn btn--ghost btn--icon btn--danger file-row__remove',
      attrs: { type: 'button', 'aria-label': `Poista ${f.name}`, title: 'Poista' },
    }, [icon('trash')]);
    remove.addEventListener('click', () => removeEntry(f.name));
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
    const out: HTMLElement[] = [];
    const st = res.statement;

    const facts: [string, string][] = [
      // First and last booking date, not the statement's period: a full month often starts after the 1st.
      ['Tiliotteen tapahtumat', `${spanOf(st.from, st.to)} (${st.fileName})`],
      ['Rivejä yhteensä', String(st.totalRows)],
      ['Poistetaan (MobilePay)', String(st.removedRows)],
      ['Jää tiliotteelle', String(st.keptRows)],
    ];
    out.push(
      el('dl', { className: 'kv' }, facts.map(([k, v]) =>
        el('div', { className: 'kv__row' }, [el('dt', { text: k }), el('dd', { text: v })]),
      )),
    );
    if (st.multiMonth) {
      out.push(callout('neutral', 'Tiliote kattaa useamman kuukauden.', [], 'Tarkista, että tositteet kirjataan oikeille kuukausille.'));
    }

    const c = res.counts;
    const counts: HTMLElement[] = [
      pill('ok', 'check', `${c.ok} täsmää`),
      ...(c.difference ? [pill('error', 'alert', `${c.difference} summa eroaa`)] : []),
      ...(c.check ? [pill('warn', 'alert', `${c.check} tarkistettava`)] : []),
      ...(c.missing ? [pill('error', 'alert', `${c.missing} ilman raporttia`)] : []),
      ...(c.incomplete ? [pill('neutral', 'info', `${c.incomplete} odottaa laajempaa raporttia`)] : []),
    ];
    out.push(el('ul', { className: 'bk-counts', attrs: { 'aria-label': 'Tilitykset tiliotteella' } }, counts.map((p) => el('li', {}, [p]))));

    if (res.incompleteNotices.length > 0) {
      out.push(callout('neutral', 'Raportti alkaa kesken tilitysjakson:', res.incompleteNotices));
    }
    if (res.needsAction.length > 0) {
      out.push(callout('warn', 'Vaatii toimenpiteen:', res.needsAction.map(
        (a) => `Myyntipaikka ${a.salesPoint}: tuntematon rivityyppi ${a.rawType} (${a.count} kpl, ${euros(a.cents)})`,
      )));
    }

    const info: string[] = [];
    if (res.notOnStatement.length > 0) {
      info.push(`${plural(res.notOnStatement.length, 'tilitys', 'tilitystä')} muilta kuukausilta, ei vaikutusta.`);
    }
    if (res.duplicates > 0) info.push(`${plural(res.duplicates, 'päällekkäinen rivi', 'päällekkäistä riviä')} ohitettu.`);
    if (info.length > 0) out.push(callout('neutral', 'Huomioitavaa:', info));

    const warnings = warningsOf(res);
    if (warnings.length > 0) out.push(callout('warn', 'Tarkista ennen kirjausta:', warnings));
    // With the gate closed the download callout lists them next to the reasons.
    if (res.gate.open && res.ledgerErrors.length > 0) out.push(callout('error', 'Raportin rivejä ei voitu lukea:', res.ledgerErrors));

    out.push(downloadBlock(res));
    const print = el('button', { className: 'btn btn--secondary bk-print', attrs: { type: 'button' } }, [icon('download'), 'Tulosta']);
    print.addEventListener('click', () => window.print());
    out.push(print);
    return out;
  }

  function warningsOf(res: BookkeepingResult): string[] {
    const w: string[] = [];
    if (res.suspects.length > 0) {
      const rows = res.suspects
        .map((s) => `${formatDate(s.bookingDate)} ${euros(s.amountCents)}`)
        .join('; ');
      w.push(
        `${plural(res.suspects.length, 'tiliotteen rivi muistuttaa', 'tiliotteen riviä muistuttaa')} MobilePay-tilitystä, ` +
          `mutta maksaja ei ole MobilePay. Se jää tiliotteelle: ${rows}.`,
      );
    }
    const periods = res.matches.flatMap((m) => (m.period ? [m.period] : []));
    const topUps = periods.filter((p) => p.sums.topUp !== 0).length;
    if (topUps > 0) w.push(`${topUps} tilityksellä on saldon täydennys. Kirjaa lasku sen maksun yhteydessä.`);
    const refunds = [...res.current, ...res.previousYear].reduce((n, t) => n + t.refunds.length, 0);
    if (refunds > 0) w.push(`${plural(refunds, 'hyvitys', 'hyvitystä')} raporteissa. Tarkista, että ne on kirjattu oikein.`);
    const unknown = periods.reduce((n, p) => n + p.unknownTypes.reduce((m, u) => m + u.count, 0), 0);
    if (unknown > 0) w.push(`${plural(unknown, 'tuntemattoman tyyppinen rivi', 'tuntemattoman tyyppistä riviä')} raporteissa. Selvitä ne ennen kirjaamista.`);
    for (const p of res.unpaid) {
      w.push(`Myyntipaikan ${p.salesPointName || p.salesPoint} rivejä ${range(p.firstDate, p.lastDate)} ei ole vielä tilitetty.`);
    }
    return w;
  }

  function downloadBlock(res: BookkeepingResult): HTMLElement {
    const block = el('div', { className: 'bk-download' });
    if (!res.gate.open) {
      // The ledger errors explain the real cause when a saldo chain breaks and its rows turn into "missing".
      block.append(callout('error', 'Puhdistettua tiliotetta ja tositerivejä ei voi ladata:', [...res.gate.reasons, ...res.ledgerErrors]));
    }
    const btn = el('button', { className: 'btn btn--primary', attrs: { type: 'button' } }, [icon('download'), 'Lataa puhdistettu tiliote']);
    btn.disabled = !res.gate.open;
    btn.addEventListener('click', () => void download(res));
    block.append(btn);
    // With the gate closed nothing is removed yet; the callout above explains why.
    if (res.gate.open) {
      block.append(el('p', {
        className: 'bk-download__caption',
        text: `Poistettu ${plural(res.statement.removedRows, 'MobilePay-rivi', 'MobilePay-riviä')}, jäljellä ${res.statement.keptRows}.`,
      }));
    }
    return block;
  }

  async function download(res: BookkeepingResult): Promise<void> {
    if (!res.gate.open || !res.cleaned || downloading) return;
    downloading = true;
    try {
      const saved = await saveFile(res.cleaned, {
        fileName: res.cleanedFileName,
        filter: { name: 'CSV-tiedosto', extensions: ['csv'] },
      });
      if (saved) toast(isDesktop ? 'Puhdistettu tiliote tallennettu' : 'Puhdistettu tiliote ladattu');
    } catch {
      toast('Tiedostoa ei voitu tallentaa. Yritä uudelleen.', { tone: 'error' });
    } finally {
      downloading = false;
    }
  }

  /* ----------------------------------------------------------- Wiring */

  pick.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    void addFiles(files);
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
    void addFiles(Array.from(e.dataTransfer?.files ?? []));
  });

  return {
    open() {
      /* Intake is idle until files arrive; nothing to prepare. */
    },
    close: reset,
  };
}
