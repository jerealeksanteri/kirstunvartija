/** Vakioviitteet: the standard references and their events. */
import { deleteEvent, deletionCounts, eventLabel, eventTitle } from '../../domain/catalogue';
import type { AppStore } from '../../services/store';
import { texts } from '../../texts';
import { askConfirm } from '../confirm';
import { byId, el, icon, type IconName } from '../dom';
import type { EventDialog } from '../event-dialog';
import { toast } from '../toast';
import { createReferenceDialog } from './dialog';
import { deletionQuestion, eventDetails, eventKey, neighbour, refKey, refNote, refRows, rowKeys, type EventRow, type RefRow } from './rows';

export interface ReferencesView {
  open(): void;
}

/** A button on the page: its row and what it does. */
interface Place {
  readonly row: string;
  readonly action: string;
}

export function createReferencesView(
  store: AppStore,
  deps: { dialog: EventDialog; onMakeLink(eventId: string): void },
): ReferencesView {
  const view = byId('references-view');
  const title = byId('rf-title');
  const list = byId('rf-list');
  const archivedPanel = byId<HTMLDetailsElement>('rf-archived');
  const archivedTitle = byId('rf-archived-title');
  const archivedList = byId('rf-archived-list');
  const refDialog = createReferenceDialog(store);

  let rows = refRows(store.data);

  /** The rows that can be seen, and so can have focus. */
  const visible = (): RefRow[] => [...rows.listed, ...(archivedPanel.open ? rows.archived : [])];

  /* ---------- Focus ---------- */
  const buttons = () => [...view.querySelectorAll<HTMLButtonElement>('button[data-row]')];

  /** To the same button, or when its row has left `before`, to the row beside it. */
  function focusAt(place: Place, before: readonly RefRow[]): void {
    const keys = rowKeys(visible());
    const row = keys.includes(place.row) ? place.row : neighbour(before, keys, place.row);
    const inRow = buttons().filter((b) => b.dataset.row === row);
    (inRow.find((b) => b.dataset.action === place.action) ?? inRow.find((b) => b.dataset.action === 'edit') ?? title).focus();
  }

  /* ---------- Render ---------- */
  function button(place: Place, iconName: IconName, text: string, what: string, extra = ''): HTMLButtonElement {
    return el('button', {
      className: `btn btn--ghost btn--sm ${extra}`.trim(),
      attrs: { type: 'button', 'aria-label': `${text}: ${what}` },
      dataset: { ...place },
    }, [icon(iconName), text]);
  }

  function eventItem(item: EventRow): HTMLElement {
    const words = texts.references.list;
    const { event } = item;
    const row = eventKey(event.id);
    const what = eventLabel(event, store.data.events);
    const checked = event.status === 'checked';
    return el('li', { className: 'rf-event' }, [
      el('div', { className: 'rf-event__text' }, [
        el('span', { className: 'rf-event__name', text: event.name }),
        el('span', { className: 'rf-event__details', text: eventDetails(item) }),
        el('span', { className: `status${checked ? ' status--ok' : ''}` }, [checked && icon('check'), checked ? words.checked : words.open]),
      ]),
      el('div', { className: 'rf-actions' }, [
        button({ row, action: 'link' }, 'link', words.makeLink, what),
        button({ row, action: 'edit' }, 'edit', texts.common.edit, what),
        button({ row, action: 'delete' }, 'trash', texts.common.remove, what, 'btn--danger'),
      ]),
    ]);
  }

  function refItem(item: RefRow): HTMLElement {
    const words = texts.references.list;
    const { reference, name } = item.ref;
    const row = refKey(reference);
    const what = `${reference} ${name}`;
    const note = refNote(item);
    return el('div', { className: 'rf-ref' }, [
      el('div', { className: 'rf-ref__head' }, [
        el('h3', { className: 'rf-ref__title' }, [el('span', { className: 'rf-ref__number', text: reference }), ` ${name}`]),
        el('div', { className: 'rf-actions' }, [
          button({ row, action: 'edit' }, 'edit', texts.common.edit, what),
          button({ row, action: 'new' }, 'plus', words.newEvent, what),
        ]),
      ]),
      item.events.length > 0 && el('ul', { className: 'rf-events' }, item.events.map(eventItem)),
      note && el('p', { className: 'rf-note', text: note }),
    ]);
  }

  function render(): void {
    const words = texts.references.list;
    const now = document.activeElement;
    const { row, action } = now instanceof HTMLElement && view.contains(now) ? now.dataset : {};
    const before = visible();

    rows = refRows(store.data);
    const { listed, archived } = rows;
    list.replaceChildren(...(listed.length > 0
      ? listed.map(refItem)
      : [el('p', { className: 'rf-empty', text: archived.length > 0 ? words.allArchived : words.empty })]));
    archivedPanel.hidden = archived.length === 0;
    if (archivedPanel.hidden) archivedPanel.open = false;
    archivedTitle.textContent = words.archivedTitle(archived.length);
    archivedList.replaceChildren(...archived.map(refItem));

    if (row && action) focusAt({ row, action }, before);
  }

  /* ---------- Actions ---------- */
  async function removeEvent(id: string, place: Place): Promise<void> {
    const event = store.data.events.find((e) => e.id === id);
    if (!event) return;
    const name = eventTitle(event, store.data.events);
    if (!(await askConfirm(deletionQuestion(name, deletionCounts(store.data, id))))) return;
    if (!store.data.events.some((e) => e.id === id)) return;
    const before = visible();
    store.update(deleteEvent(store.data, id));
    toast(texts.references.deleted(name), { tone: 'info' });
    focusAt(place, before);
  }

  /** A window has focus while the page is drawn again, so focus is given back afterwards. */
  function act(place: Place, id: string): void {
    const before = visible();
    const isEvent = place.row === eventKey(id);
    if (place.action === 'link') deps.onMakeLink(id);
    else if (place.action === 'delete') void removeEvent(id, place);
    else if (place.action === 'new') deps.dialog.open({ reference: id, onSaved: () => focusAt(place, before) });
    else if (isEvent) deps.dialog.open({ eventId: id, onSaved: () => focusAt(place, before) });
    else refDialog.open({ reference: id, onDone: (reference) => focusAt({ ...place, row: refKey(reference) }, before) });
  }

  view.addEventListener('click', (e) => {
    const { row, action } = (e.target as Element).closest<HTMLElement>('button[data-row]')?.dataset ?? {};
    if (row && action) act({ row, action }, row.slice(row.indexOf(':') + 1));
  });
  byId('rf-new').addEventListener('click', () => refDialog.open({}));
  store.onChange(() => {
    if (!view.hidden) render();
  });

  return {
    open() {
      archivedPanel.open = false;
      render();
    },
  };
}
