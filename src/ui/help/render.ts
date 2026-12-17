import { Marked, type Renderer, type Tokens } from 'marked';

/** GitHub's heading-anchor rule: lower-case, drop punctuation except '-' and '_', spaces → '-'. Duplicates get -1, -2 … */
export function headingSlug(text: string, seen?: Map<string, number>): string {
  const base = text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
  if (!seen) return base;
  const n = seen.get(base);
  seen.set(base, (n ?? -1) + 1);
  return n === undefined ? base : `${base}-${n + 1}`;
}

export interface RenderedHelp {
  readonly html: string;
  readonly toc: readonly { readonly id: string; readonly text: string; readonly level: 2 | 3 }[];
}

const escapeAttr = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Markdown → HTML: headings get ids (headingSlug); '#id' links → '#/ohje/id'; '../public/ohje/x.png' → 'ohje/x.png'; external http(s) links get data-external. */
export function renderHelp(markdown: string): RenderedHelp {
  const seen = new Map<string, number>();
  const toc: { id: string; text: string; level: 2 | 3 }[] = [];
  const marked = new Marked();

  marked.use({
    renderer: {
      heading(this: Renderer, { tokens, depth }: Tokens.Heading): string {
        const text = this.parser.parseInline(tokens);
        const plain = tokens.map((t) => ('text' in t ? String(t.text) : t.raw)).join('');
        const id = headingSlug(plain, seen);
        if (depth === 2 || depth === 3) toc.push({ id, text: plain, level: depth });
        return `<h${depth} id="${escapeAttr(id)}">${text}</h${depth}>\n`;
      },
      link(this: Renderer, { href, title, tokens }: Tokens.Link): string {
        const text = this.parser.parseInline(tokens);
        const t = title ? ` title="${escapeAttr(title)}"` : '';
        if (href.startsWith('#')) return `<a href="#/ohje/${escapeAttr(href.slice(1))}"${t}>${text}</a>`;
        if (/^https?:\/\//i.test(href)) return `<a href="${escapeAttr(href)}"${t} data-external>${text}</a>`;
        return `<a href="${escapeAttr(href)}"${t}>${text}</a>`;
      },
      image({ href, title, text }: Tokens.Image): string {
        const src = href.replace(/^(\.\.\/)?public\//, '');
        const t = title ? ` title="${escapeAttr(title)}"` : '';
        return `<img src="${escapeAttr(src)}" alt="${escapeAttr(text)}"${t} loading="lazy">`;
      },
      blockquote(this: Renderer, { tokens }: Tokens.Blockquote): string {
        return `<div class="callout callout--note"><div class="callout__body">${this.parser.parse(tokens)}</div></div>\n`;
      },
    },
  });

  const html = marked.parse(markdown, { async: false });
  return { html, toc };
}
