/** The window for adding an event, together with a new vakioviite when needed, and for changing one. */
import { attachableLinks, saveEventWithRef, type EventItem } from '../domain/catalogue';
import { toIsoDate } from '../domain/format';
import { newId } from '../domain/settings';
import { compareRefs } from '../domain/taxman/references';
import type { AppStore } from '../services/store';
import { texts } from '../texts';
import { byId, setFieldError } from './dom';

export interface EventDialog {
  /** Without `eventId` a new event is added, under `reference` when it is given. */
  open(o: { eventId?: string; reference?: string; onSaved?(eventId: string): void }): void;
}

/** Option value of "Uusi vakioviite…"; never a reference, which has only digits. */
const NEW_REF = 'new';

/** A half-typed date reads as empty: it must be an error, not a missing date. */
const dateValue = (input: HTMLInputElement): string => (input.validity.badInput ? 'incomplete' : input.value);

export function createEventDialog(store: AppStore): EventDialog {
  const dialog = byId<HTMLDialogElement>('event-dialog');
  const title = byId('event-dialog-title');
  const reference = byId<HTMLSelectElement>('ev-reference');
  const newRefFields = byId('ev-new-ref');
  const number = byId<HTMLInputElement>('ev-number');
  const refName = byId<HTMLInputElement>('ev-ref-name');
  const name = byId<HTMLInputElement>('ev-name');
  const start = byId<HTMLInputElement>('ev-start');
  const due = byId<HTMLInputElement>('ev-due');
  const attachField = byId('ev-attach-field');
  const attachTitle = byId('ev-attach-title');
  const attach = byId<HTMLInputElement>('ev-attach');
  /** By the error's key, in the order of the fields. */
  const fields: Readonly<Record<string, HTMLElement>> = {
    reference, newReference: number, newName: refName, name, start, due,
  };

  let editing: EventItem | null = null;
  let onSaved: ((eventId: string) => void) | undefined;

  function renderReferences(selected: string): void {
    const words = texts.references;
    const refs = store.data.refs
      .filter((r) => !r.archived || r.reference === selected)
      .sort((a, b) => compareRefs(a.reference, b.reference));
    reference.replaceChildren(
      new Option(words.eventDialog.chooseReference, ''),
      ...refs.map((r) => {
        const label = `${r.reference} · ${r.name}`;
        return new Option(r.archived ? words.archived(label) : label, r.reference);
      }),
      new Option(words.eventDialog.newReference, NEW_REF),
    );
    reference.value = selected || (refs.length > 0 ? '' : NEW_REF);
  }

  function syncReference(): void {
    newRefFields.hidden = reference.value !== NEW_REF;
    const count = editing ? 0 : attachableLinks(store.data, reference.value);
    attachField.hidden = count === 0;
    attach.checked = false;
    attachTitle.textContent = texts.references.eventDialog.attach(count);
  }

  function showErrors(errors: Readonly<Record<string, string>>): void {
    for (const [key, field] of Object.entries(fields)) setFieldError(field, byId(`${field.id}-error`), errors[key]);
    Object.entries(fields).find(([key]) => errors[key])?.[1].focus();
  }

  function save(): void {
    const newRef = reference.value === NEW_REF ? { reference: number.value, name: refName.value } : null;
    const out = saveEventWithRef(store.data, newRef, {
      id: editing?.id ?? null,
      reference: reference.value,
      name: name.value,
      start: dateValue(start),
      due: dateValue(due),
      attachLinks: attach.checked,
    }, newId);
    showErrors(out.ok ? {} : out.errors);
    if (!out.ok) return;
    store.update(out.data);
    dialog.close();
    if (out.id) onSaved?.(out.id);
  }

  byId('event-form').addEventListener('submit', (e) => {
    e.preventDefault();
    save();
  });
  byId('ev-cancel').addEventListener('click', () => dialog.close());
  window.addEventListener('hashchange', () => dialog.close()); // the page it was opened from is gone
  reference.addEventListener('change', syncReference);

  return {
    open(o) {
      editing = store.data.events.find((e) => e.id === o.eventId) ?? null;
      onSaved = o.onSaved;
      title.textContent = editing ? texts.references.eventDialog.editTitle : texts.references.eventDialog.newTitle;
      renderReferences(editing?.reference ?? o.reference ?? '');
      number.value = '';
      refName.value = '';
      name.value = editing?.name ?? '';
      // A moved event can be without a start: it stays empty, so that it is asked.
      start.value = editing ? editing.start : toIsoDate(new Date());
      due.value = editing?.due ?? '';
      syncReference();
      showErrors({});
      dialog.showModal();
    },
  };
}
