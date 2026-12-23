import { formState } from './unsaved';

const stateOf = (node: HTMLElement) => formState(node.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea'));

/** The state in which each form was opened. A form can also go away with its row, so only those on the page count. */
const opened = new Map<HTMLElement, string>();

/** Whether something has been typed or chosen in an open form. */
export function inlineHasUnsaved(): boolean {
  for (const node of opened.keys()) if (!node.isConnected) opened.delete(node);
  return [...opened].some(([node, first]) => stateOf(node) !== first);
}

/** Swaps the actions of a row for an inline form; `close` brings the buttons back, and then `onClosed` is called. */
export function openInline(
  box: HTMLElement,
  opener: HTMLElement,
  build: (close: () => void) => { node: HTMLElement; focus: HTMLElement },
  onClosed: () => void,
): void {
  const kids = [...box.childNodes];
  const close = () => {
    opened.delete(node);
    box.replaceChildren(...kids);
    opener.focus();
    onClosed();
  };
  const { node, focus } = build(close);
  opened.set(node, stateOf(node));
  box.replaceChildren(node);
  focus.focus();
}
