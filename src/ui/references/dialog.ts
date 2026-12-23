/** The window for adding a vakioviite, and for changing, archiving and deleting one. */
import { deleteRef, saveRef, setArchived, type StandardRef } from '../../domain/catalogue';
import type { AppStore } from '../../services/store';
import { askConfirm } from '../confirm';
import { byId, setFieldError } from '../dom';
import { toast } from '../toast';

export interface ReferenceDialog {
  /** Without `reference` a new one is added. `onDone` gets the number after a change, also when it was deleted. */
  open(o: { reference?: string; onDone?(reference: string): void }): void;
}

export function createReferenceDialog(store: AppStore): ReferenceDialog {
  const dialog = byId<HTMLDialogElement>('ref-dialog');
  const title = byId('ref-dialog-title');
  const number = byId<HTMLInputElement>('rd-number');
  const name = byId<HTMLInputElement>('rd-name');
  const deleteError = byId('rd-delete-error');
  const manage = byId('rd-manage');
  const archive = byId('rd-archive');
  /** By the error's key, in the order of the fields. */
  const fields: Readonly<Record<string, HTMLElement>> = { reference: number, name };

  let editing: StandardRef | null = null;
  let onDone: ((reference: string) => void) | undefined;

  function showErrors(errors: Readonly<Record<string, string>>): void {
    for (const [key, field] of Object.entries(fields)) setFieldError(field, byId(`${field.id}-error`), errors[key]);
    deleteError.textContent = '';
    Object.entries(fields).find(([key]) => errors[key])?.[1].focus();
  }

  function finish(reference: string): void {
    dialog.close();
    onDone?.(reference);
  }

  /** Saves the fields, and with `archived` also moves the reference to the archive or back, in one change. */
  function save(archived: boolean | null): void {
    const original = editing?.reference ?? null;
    const data = original !== null && archived !== null ? setArchived(store.data, original, archived) : store.data;
    const out = saveRef(data, { original, reference: number.value, name: name.value });
    showErrors(out.ok ? {} : out.errors);
    if (!out.ok) return;
    const reference = out.reference ?? '';
    store.update(out.data);
    if (archived !== null) toast(`${archived ? 'Arkistoitu' : 'Palautettu'}: ${reference} ${name.value.trim()}`, { tone: 'info' });
    finish(reference);
  }

  async function remove(): Promise<void> {
    if (!editing) return;
    const { reference, name: oldName } = editing;
    showErrors({});
    // Asked only when it can be done, and tried again on the data there is after the answer.
    const refused = deleteRef(store.data, reference);
    if (!refused.ok) {
      deleteError.textContent = refused.errors.reference ?? '';
      return;
    }
    if (!(await askConfirm(`Poistetaanko vakioviite ${reference} ${oldName}? Tätä ei voi perua.`))) return;
    const out = deleteRef(store.data, reference);
    if (!out.ok || !store.data.refs.some((r) => r.reference === reference)) return;
    store.update(out.data);
    toast(`Poistettu: ${reference} ${oldName}`, { tone: 'info' });
    finish(reference);
  }

  byId('ref-form').addEventListener('submit', (e) => {
    e.preventDefault();
    save(null);
  });
  byId('rd-cancel').addEventListener('click', () => dialog.close());
  window.addEventListener('hashchange', () => dialog.close()); // the page it was opened from is gone
  archive.addEventListener('click', () => editing && save(!editing.archived));
  byId('rd-delete').addEventListener('click', () => void remove());

  return {
    open(o) {
      editing = store.data.refs.find((r) => r.reference === o.reference) ?? null;
      onDone = o.onDone;
      title.textContent = editing ? 'Muokkaa vakioviitettä' : 'Uusi vakioviite';
      number.value = editing?.reference ?? '';
      name.value = editing?.name ?? '';
      manage.hidden = !editing;
      archive.textContent = editing?.archived ? 'Palauta' : 'Arkistoi';
      showErrors({});
      dialog.showModal();
    },
  };
}
