/** Typed getElementById that fails loudly when the markup and code drift apart. */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} is missing from index.html`);
  return el as T;
}

type Child = Node | string | null | undefined | false;

interface ElementProps {
  className?: string;
  text?: string;
  attrs?: Record<string, string>;
  dataset?: Record<string, string>;
}

/** Small element factory: el('td', { className: 'is-num', text: '15 €' }). Text is never parsed as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: ElementProps = {},
  children: Child[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props.className) node.className = props.className;
  if (props.text != null) node.textContent = props.text;
  for (const [k, v] of Object.entries(props.attrs ?? {})) node.setAttribute(k, v);
  Object.assign(node.dataset, props.dataset ?? {});
  for (const c of children) if (c) node.append(c);
  return node;
}

export type IconName =
  | 'copy' | 'external' | 'download' | 'bookmark' | 'edit' | 'trash' | 'rotate'
  | 'check' | 'alert' | 'info' | 'chevron' | 'monitor' | 'sun' | 'moon' | 'x' | 'upload' | 'link' | 'plus';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** An icon from the sprite in index.html. Decorative (aria-hidden) by default. */
export function icon(name: IconName, className = 'icon'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

/** Shows a field's error under it; undefined or '' clears it. */
export function setFieldError(input: HTMLElement, msgEl: HTMLElement, msg: string | undefined): void {
  msgEl.textContent = msg ?? '';
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
}

/** Enables or disables a <button> or a link-styled-as-button. */
export function setEnabled(node: HTMLButtonElement | HTMLAnchorElement, enabled: boolean): void {
  if (node instanceof HTMLButtonElement) {
    node.disabled = !enabled;
  } else {
    node.setAttribute('aria-disabled', String(!enabled));
    node.tabIndex = enabled ? 0 : -1;
  }
}
