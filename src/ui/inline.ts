/** Swaps the actions of a row for an inline form; `close` brings the buttons back, and then `onClosed` is called. */
export function openInline(
  box: HTMLElement,
  opener: HTMLElement,
  build: (close: () => void) => { node: HTMLElement; focus: HTMLElement },
  onClosed: () => void,
): void {
  const kids = [...box.childNodes];
  const close = () => {
    box.replaceChildren(...kids);
    opener.focus();
    onClosed();
  };
  const { node, focus } = build(close);
  box.replaceChildren(node);
  focus.focus();
}
