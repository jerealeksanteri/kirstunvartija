/**
 * The app's only way to ask for a confirmation. The browser's own dialogs must not be used: the desktop app replaces
 * them with functions that show nothing and return a promise, so every answer would look like a yes.
 */
import { texts } from '../texts';
import { el } from './dom';

/** A choice that belongs to the question. */
export interface Tick {
  readonly label: string;
  readonly hint: string;
  /** The initial state, and the answer once the question is closed. */
  value: boolean;
}

type Show = (question: string, answer: (ok: boolean) => void, tick?: Tick) => void;

/** Asks questions one at a time through `show`. Anything but a clear yes is a no: an error, or a question already open. */
export function createAsker(show: Show): (question: string, tick?: Tick) => Promise<boolean> {
  let open = false;
  return async (question, tick) => {
    if (open) return false;
    open = true;
    try {
      return await new Promise<boolean>((resolve) => show(question, resolve, tick));
    } catch (error) {
      console.error(error);
      return false;
    } finally {
      open = false;
    }
  };
}

function tickBox(tick: Tick): HTMLElement {
  const input = el('input', { attrs: { type: 'checkbox' } });
  input.checked = tick.value;
  input.addEventListener('change', () => {
    tick.value = input.checked;
  });
  const text = el('span', {}, [
    el('span', { className: 'check__title', text: tick.label }),
    el('span', { className: 'check__desc', text: tick.hint }),
  ]);
  return el('div', { className: 'dialog__tick' }, [el('label', { className: 'check' }, [input, text])]);
}

function showDialog(question: string, answer: (ok: boolean) => void, tick?: Tick): void {
  const cancel = el('button', { className: 'btn btn--secondary', text: texts.common.cancel, attrs: { type: 'button' } });
  const ok = el('button', { className: 'btn btn--primary', text: texts.common.ok, attrs: { type: 'button' } });
  // A new element each time, so a late event of an earlier question cannot answer this one.
  const dialog = el('dialog', { className: 'dialog dialog--confirm', attrs: { 'aria-labelledby': 'confirm-question' } }, [
    el('p', { className: 'panel__body', text: question, attrs: { id: 'confirm-question' } }),
    tick && tickBox(tick),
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

/** Shows the question with OK and Peruuta, and a tick box when there is one. Only OK resolves true. */
export const askConfirm = createAsker(showDialog);
