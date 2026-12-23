/** index.html has no texts of its own. It names them in `data-t…` attributes, and they are put in from here. */
import { language, texts } from '../texts';

/** The attributes that can be named, each as `data-t-<attribute>`. `data-t` itself names the text of the element. */
const ATTRIBUTES = ['aria-label', 'title', 'placeholder', 'href'];

/** The text at a dotted path under texts.page; throws when there is none. */
export function pageText(path: string): string {
  let value: unknown = texts.page;
  for (const key of path.split('.')) {
    value = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  }
  if (typeof value !== 'string') throw new Error(`There is no page text ${path}`);
  return value;
}

/** Fills every element that names a text, and sets <html lang>. Called once, as soon as main.ts has set the language. */
export function fillPage(root: Document = document): void {
  for (const element of root.querySelectorAll('[data-t]')) element.textContent = pageText(element.getAttribute('data-t')!);
  for (const attribute of ATTRIBUTES) {
    const naming = `data-t-${attribute}`;
    for (const element of root.querySelectorAll(`[${naming}]`)) element.setAttribute(attribute, pageText(element.getAttribute(naming)!));
  }
  root.documentElement.lang = language;
}
