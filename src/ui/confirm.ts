/**
 * The app's only way to ask for a confirmation. The browser's own dialogs must not be used: the desktop app replaces
 * them with functions that show nothing and return a promise, so every answer would look like a yes.
 */
import { el } from './dom';

/** Asks questions one at a time through `show`. Anything but a clear yes is a no: an error, or a question already open. */
export function createAsker(show: (question: string, answer: (ok: boolean) => void) => void): (question: string) => Promise<boolean> {
  let open = false;
  return async (question) => {
    if (open) return false;
    open = true;
    try {
      return await new Promise<boolean>((resolve) => show(question, resolve));
    } catch (error) {
      console.error(error);
      return false;
    } finally {
      open = false;
    }
  };
}

function showDialog(question: string, answer: (ok: boolean) => void): void {
  const cancel = el('button', { className: 'btn btn--secondary', text: 'Peruuta', attrs: { type: 'button' } });
  const ok = el('button', { className: 'btn btn--primary', text: 'OK', attrs: { type: 'button' } });
  // A new element each time, so a late event of an earlier question cannot answer this one.
  const dialog = el('dialog', { className: 'dialog dialog--confirm', attrs: { 'aria-labelledby': 'confirm-question' } }, [
    el('p', { className: 'panel__body', text: question, attrs: { id: 'confirm-question' } }),
    el('div', { className: 'dialog__foot' }, [cancel, ok]),
  ]);
  const finish = (yes: boolean) => {
    window.removeEventListener('hashchange', refuse);
    dialog.close(); // gives focus back to where it was
    dialog.remove();
    answer(yes);
  };
  const refuse = () => finish(false);

  cancel.addEventListener('click', refuse);
  ok.addEventListener('click', (e) => {
    // The second half of a double click on the button that opened the question is not an answer.
    if (e.detail <= 1) finish(true);
  });
  dialog.addEventListener('close', refuse); // Escape
  window.addEventListener('hashchange', refuse); // the page the question was about is gone

  try {
    document.body.append(dialog);
    dialog.showModal();
    cancel.focus();
  } catch (error) {
    window.removeEventListener('hashchange', refuse);
    dialog.remove();
    throw error;
  }
}

/** Shows the question with OK and Peruuta. Only OK resolves true. */
export const askConfirm = createAsker(showDialog);
