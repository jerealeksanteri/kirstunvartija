import { formatDate, formatEuro } from '../domain/format';
import type { LinkRow } from '../domain/links';
import { byId, el, icon, type IconName } from './dom';

export interface SavedListHandlers {
  onCopy(row: LinkRow): void;
  onOpen(row: LinkRow): void;
  onDelete(row: LinkRow): void;
}

export interface SavedListView {
  render(rows: readonly LinkRow[], highlightId?: string | null): void;
}

/** Owns the "Tallennetut linkit" panel. Rows are built with DOM APIs, never innerHTML. */
export function createSavedList(handlers: SavedListHandlers): SavedListView {
  const host = byId('saved-list');
  const count = byId('saved-count');
  let current: readonly LinkRow[] = [];

  host.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('button[data-action]');
    const row = btn && current.find((r) => r.link.id === btn.dataset.id);
    if (!row) return;
    if (btn.dataset.action === 'copy') handlers.onCopy(row);
    if (btn.dataset.action === 'open') handlers.onOpen(row);
    if (btn.dataset.action === 'delete') handlers.onDelete(row);
  });

  const actionButton = (action: string, id: string, iconName: IconName, label: string, extra = '') =>
    el('button', {
      className: `btn btn--ghost btn--icon ${extra}`.trim(),
      attrs: { type: 'button', 'aria-label': label, title: label.split(':')[0] ?? label },
      dataset: { action, id },
    }, [icon(iconName)]);

  const emptyState = () =>
    el('div', { className: 'empty' }, [
      el('div', { className: 'empty__icon' }, [icon('bookmark')]),
      el('p', { className: 'empty__title', text: 'Ei tallennettuja linkkejä' }),
      el('p', { className: 'empty__text', text: 'Tallenna linkki yhteenvedosta, niin löydät sen täältä myöhemmin.' }),
    ]);

  return {
    render(rows, highlightId) {
      current = rows;
      count.textContent = String(rows.length);

      if (!rows.length) {
        host.replaceChildren(emptyState());
        return;
      }

      const head = el('thead', {}, [
        el('tr', {}, [
          el('th', { text: 'Tapahtuma', attrs: { scope: 'col' } }),
          el('th', { text: 'Numero', attrs: { scope: 'col' } }),
          el('th', { className: 'is-num', text: 'Summa', attrs: { scope: 'col' } }),
          el('th', { text: 'Viite', attrs: { scope: 'col' } }),
          el('th', { text: 'Aloitus', attrs: { scope: 'col' } }),
          el('th', { text: 'Eräpäivä', attrs: { scope: 'col' } }),
          el('th', { text: 'Tila', attrs: { scope: 'col' } }),
          el('th', { className: 'is-actions', attrs: { scope: 'col' } }, [el('span', { className: 'sr-only', text: 'Toiminnot' })]),
        ]),
      ]);

      const body = rows.map(({ link, name, oldName, start, due, reference, status }) => {
        const what = name || 'nimetön linkki';
        const tr = el('tr', {}, [
          el('td', { className: name ? 'is-strong' : 'is-muted', dataset: { label: 'Tapahtuma' } }, [
            el('span', {}, [name || '—', oldName && el('span', { className: 'table__old-name', text: oldName })]),
          ]),
          el('td', { className: 'is-tabular', text: link.phone, dataset: { label: 'Numero' } }),
          el('td', { className: 'is-num is-strong', text: formatEuro(link.amountCents / 100), dataset: { label: 'Summa' } }),
          el('td', { className: reference ? 'is-tabular' : 'is-tabular is-muted', text: reference || '—', dataset: { label: 'Viite' } }),
          el('td', { className: start ? 'is-tabular' : 'is-tabular is-muted', text: formatDate(start) || '—', dataset: { label: 'Aloitus' } }),
          el('td', { className: due ? 'is-tabular' : 'is-tabular is-muted', text: formatDate(due) || '—', dataset: { label: 'Eräpäivä' } }),
          el('td', { className: status === 'checked' ? '' : 'is-empty', dataset: { label: 'Tila' } }, status === 'checked'
            ? [el('span', { className: 'status status--ok' }, [icon('check'), 'Tarkistettu'])]
            : []),
          el('td', { className: 'is-actions' }, [
            el('div', { className: 'row-actions' }, [
              actionButton('copy', link.id, 'copy', `Kopioi linkki: ${what}`),
              actionButton('open', link.id, 'edit', `Avaa lomakkeelle: ${what}`),
              actionButton('delete', link.id, 'trash', `Poista: ${what}`, 'btn--danger'),
            ]),
          ]),
        ]);
        if (link.id === highlightId) tr.classList.add('is-flash');
        return tr;
      });

      host.replaceChildren(
        el('div', { className: 'table-wrap' }, [el('table', { className: 'table' }, [head, el('tbody', {}, body)])]),
      );
    },
  };
}
