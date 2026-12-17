import { formatDate, formatEuro } from '../domain/format';
import type { SavedLink } from '../domain/saved-link';
import { byId, el, icon, type IconName } from './dom';

export interface SavedListHandlers {
  onCopy(item: SavedLink): void;
  onOpen(item: SavedLink): void;
  onDelete(index: number): void;
}

export interface SavedListView {
  render(list: readonly SavedLink[], highlightIndex?: number): void;
}

/** Owns the "Tallennetut linkit" panel. Rows are built with DOM APIs, never innerHTML. */
export function createSavedList(handlers: SavedListHandlers): SavedListView {
  const host = byId('saved-list');
  const count = byId('saved-count');
  let current: readonly SavedLink[] = [];

  host.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('button[data-action]');
    if (!btn) return;
    const index = Number(btn.dataset.index);
    const item = current[index];
    if (!item) return;
    if (btn.dataset.action === 'copy') handlers.onCopy(item);
    if (btn.dataset.action === 'open') handlers.onOpen(item);
    if (btn.dataset.action === 'delete') handlers.onDelete(index);
  });

  const actionButton = (action: string, index: number, iconName: IconName, label: string, extra = '') =>
    el('button', {
      className: `btn btn--ghost btn--icon ${extra}`.trim(),
      attrs: { type: 'button', 'aria-label': label, title: label.split(':')[0] ?? label },
      dataset: { action, index: String(index) },
    }, [icon(iconName)]);

  const emptyState = () =>
    el('div', { className: 'empty' }, [
      el('div', { className: 'empty__icon' }, [icon('bookmark')]),
      el('p', { className: 'empty__title', text: 'Ei tallennettuja linkkejä' }),
      el('p', { className: 'empty__text', text: 'Tallenna linkki yhteenvedosta, niin löydät sen täältä myöhemmin.' }),
    ]);

  return {
    render(list, highlightIndex) {
      current = list;
      count.textContent = String(list.length);

      if (!list.length) {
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

      const rows = list.map((s, i) => {
        const name = s.event || 'nimetön linkki';
        const tr = el('tr', {}, [
          el('td', { className: s.event ? 'is-strong' : 'is-muted', text: s.event || '—', dataset: { label: 'Tapahtuma' } }),
          el('td', { className: 'is-tabular', text: s.phone, dataset: { label: 'Numero' } }),
          el('td', { className: 'is-num is-strong', text: formatEuro(s.amount), dataset: { label: 'Summa' } }),
          el('td', { className: s.reference ? 'is-tabular' : 'is-tabular is-muted', text: s.reference || '—', dataset: { label: 'Viite' } }),
          el('td', { className: s.start ? 'is-tabular' : 'is-tabular is-muted', text: formatDate(s.start) || '—', dataset: { label: 'Aloitus' } }),
          el('td', { className: s.due ? 'is-tabular' : 'is-tabular is-muted', text: formatDate(s.due) || '—', dataset: { label: 'Eräpäivä' } }),
          el('td', { className: s.status === 'checked' ? '' : 'is-empty', dataset: { label: 'Tila' } }, s.status === 'checked'
            ? [el('span', { className: 'status status--ok' }, [icon('check'), 'Tarkistettu'])]
            : []),
          el('td', { className: 'is-actions' }, [
            el('div', { className: 'row-actions' }, [
              actionButton('copy', i, 'copy', `Kopioi linkki: ${name}`),
              actionButton('open', i, 'edit', `Avaa lomakkeelle: ${name}`),
              actionButton('delete', i, 'trash', `Poista: ${name}`, 'btn--danger'),
            ]),
          ]),
        ]);
        if (i === highlightIndex) tr.classList.add('is-flash');
        return tr;
      });

      host.replaceChildren(
        el('div', { className: 'table-wrap' }, [el('table', { className: 'table' }, [head, el('tbody', {}, rows)])]),
      );
    },
  };
}
