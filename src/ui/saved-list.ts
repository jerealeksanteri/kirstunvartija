import { formatDate, formatEuro } from '../domain/format';
import type { LinkRow } from '../domain/links';
import { texts } from '../texts';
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

  const actionButton = (action: string, id: string, iconName: IconName, label: string, what: string, extra = '') =>
    el('button', {
      className: `btn btn--ghost btn--icon ${extra}`.trim(),
      attrs: { type: 'button', 'aria-label': `${label}: ${what}`, title: label },
      dataset: { action, id },
    }, [icon(iconName)]);

  const emptyState = () =>
    el('div', { className: 'empty' }, [
      el('div', { className: 'empty__icon' }, [icon('bookmark')]),
      el('p', { className: 'empty__title', text: texts.links.saved.emptyTitle }),
      el('p', { className: 'empty__text', text: texts.links.saved.emptyText }),
    ]);

  return {
    render(rows, highlightId) {
      current = rows;
      count.textContent = String(rows.length);

      if (!rows.length) {
        host.replaceChildren(emptyState());
        return;
      }

      const words = texts.links.saved;
      const { columns } = words;
      const head = el('thead', {}, [
        el('tr', {}, [
          el('th', { text: columns.event, attrs: { scope: 'col' } }),
          el('th', { text: columns.number, attrs: { scope: 'col' } }),
          el('th', { className: 'is-num', text: columns.amount, attrs: { scope: 'col' } }),
          el('th', { text: columns.reference, attrs: { scope: 'col' } }),
          el('th', { text: columns.start, attrs: { scope: 'col' } }),
          el('th', { text: columns.due, attrs: { scope: 'col' } }),
          el('th', { text: columns.status, attrs: { scope: 'col' } }),
          el('th', { className: 'is-actions', attrs: { scope: 'col' } }, [el('span', { className: 'sr-only', text: columns.actions })]),
        ]),
      ]);

      const body = rows.map(({ link, name, oldName, start, due, reference, status }) => {
        const what = name || words.unnamed;
        const tr = el('tr', {}, [
          el('td', { className: name ? 'is-strong' : 'is-muted', dataset: { label: columns.event } }, [
            el('span', {}, [name || '—', oldName && el('span', { className: 'table__old-name', text: oldName })]),
          ]),
          el('td', { className: 'is-tabular', text: link.phone, dataset: { label: columns.number } }),
          el('td', { className: 'is-num is-strong', text: formatEuro(link.amountCents / 100), dataset: { label: columns.amount } }),
          el('td', { className: reference ? 'is-tabular' : 'is-tabular is-muted', text: reference || '—', dataset: { label: columns.reference } }),
          el('td', { className: start ? 'is-tabular' : 'is-tabular is-muted', text: formatDate(start) || '—', dataset: { label: columns.start } }),
          el('td', { className: due ? 'is-tabular' : 'is-tabular is-muted', text: formatDate(due) || '—', dataset: { label: columns.due } }),
          el('td', { className: status === 'checked' ? '' : 'is-empty', dataset: { label: columns.status } }, status === 'checked'
            ? [el('span', { className: 'status status--ok' }, [icon('check'), words.checked])]
            : []),
          el('td', { className: 'is-actions' }, [
            el('div', { className: 'row-actions' }, [
              actionButton('copy', link.id, 'copy', words.copy, what),
              actionButton('open', link.id, 'edit', words.open, what),
              actionButton('delete', link.id, 'trash', texts.common.remove, what, 'btn--danger'),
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
