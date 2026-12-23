/**
 * Payment-instruction templates.
 *
 * A template is plain text with placeholders and a few line-level marks. The
 * same template renders to e-mail HTML (inline styles, for Gmail/Outlook) and
 * to plain text (chat apps, plain-text mail).
 *
 *   {tapahtuma} {summa} {erapaiva} {viite} {linkki} {saaja} {tilinumero} {bic}
 *   {painike: Teksti}   MobilePay button (plain text: "Teksti: <link>")
 *   # Otsikko           heading
 *   ## Väliotsikko      sub-heading
 *   - Nimi: arvo        row in a two-column details table
 *   > huomautus         small grey note
 *   ---                 divider
 *   **lihavointi**      bold
 *   [ ... ]             shown only when every placeholder inside it has a value
 *
 * A line whose placeholder has no value (e.g. no due date) is left out.
 */

import { texts } from '../texts';

export const PLACEHOLDER_KEYS = ['tapahtuma', 'summa', 'erapaiva', 'viite', 'linkki', 'saaja', 'tilinumero', 'bic'] as const;
export type PlaceholderKey = (typeof PLACEHOLDER_KEYS)[number];
export type TemplateValues = Readonly<Record<PlaceholderKey, string>>;

/** What the editor's quick-insert chips put in the template, by the name of the chip's label. The same in every language. */
const CHIPS = {
  tapahtuma: '{tapahtuma}',
  summa: '{summa}',
  erapaiva: '{erapaiva}',
  viite: '{viite}',
  painike: '{painike: Maksa MobilePaylla}',
  linkki: '{linkki}',
  saaja: '{saaja}',
  tilinumero: '{tilinumero}',
  bic: '{bic}',
} as const;

/** The chips with their labels in the chosen language. */
export function placeholderChips(): readonly { readonly insert: string; readonly label: string }[] {
  const labels = texts.settings.template.fields;
  return (Object.keys(CHIPS) as (keyof typeof CHIPS)[]).map((key) => ({ insert: CHIPS[key], label: labels[key] }));
}

export const DEFAULT_TEMPLATE = `# Maksuohje[: {tapahtuma}]
Maksa **{summa}**[ viimeistään **{erapaiva}**].

## MobilePaylla
{painike: Maksa MobilePaylla}
> Älä muuta summaa tai viestiä.

## Tilisiirtona
- Saaja: {saaja}
- Tilinumero: {tilinumero}
- Summa: {summa}
- Viite: {viite}
- Eräpäivä: {erapaiva}
> [Kirjoita viite {viite} viitekenttään, ei viestikenttään.]

---

# Payment instructions[: {tapahtuma}]
Please pay **{summa}**[ by **{erapaiva}**].

## With MobilePay
{painike: Pay with MobilePay}
> Do not change the amount or message.

## By bank transfer
- Recipient: {saaja}
- IBAN: {tilinumero}
- BIC: {bic}
- Amount: {summa}
- Reference number: {viite}
- Due date: {erapaiva}
> [Enter the reference number {viite} in the reference field, not the message field.]`;

const PLACEHOLDER = /\{\s*([\p{L}_]+)\s*(?::([^}]*))?\}/gu;
const BUTTON_LINE = /^\{\s*painike\s*(?::([^}]*))?\}$/iu;
const DEFAULT_BUTTON_LABEL = 'Maksa MobilePaylla';

/** Placeholders of Maksuvalvonta's messages: the payment keys plus the recipient's name. */
export const MESSAGE_KEYS: readonly string[] = [...PLACEHOLDER_KEYS, 'nimi'];

type Values = Readonly<Record<string, string>>;

const isKey = (k: string, keys: readonly string[] = PLACEHOLDER_KEYS): boolean => keys.includes(k);

/** Value for a placeholder; undefined for unknown names (those are left as literal text). */
function lookup(name: string, v: Values, keys: readonly string[] = PLACEHOLDER_KEYS): string | undefined {
  const k = name.toLowerCase();
  if (k === 'painike') return v['linkki'];
  return isKey(k, keys) ? v[k] : undefined;
}

function hasEmptyPlaceholder(text: string, v: Values, keys: readonly string[]): boolean {
  for (const m of text.matchAll(PLACEHOLDER)) {
    const value = lookup(m[1]!, v, keys);
    if (value !== undefined && value.trim() === '') return true;
  }
  return false;
}

/* ------------------------------------------------------------------ Parsing */

type Block =
  | { readonly kind: 'blank' }
  | { readonly kind: 'divider' }
  | { readonly kind: 'h2' | 'h3' | 'note' | 'text'; readonly text: string }
  | { readonly kind: 'row'; readonly label: string; readonly value: string }
  | { readonly kind: 'button'; readonly label: string };

function parse(template: string, v: Values, keys: readonly string[] = PLACEHOLDER_KEYS): Block[] {
  const blocks: Block[] = [];
  for (const raw of template.replace(/\r\n?/g, '\n').split('\n')) {
    if (raw.trim() === '') {
      blocks.push({ kind: 'blank' });
      continue;
    }
    const line = raw.replace(/\[([^[\]]*)\]/g, (_, inner: string) => (hasEmptyPlaceholder(inner, v, keys) ? '' : inner)).trim();
    if (hasEmptyPlaceholder(line, v, keys)) continue;

    let m: RegExpExecArray | null;
    if (/^-{3,}$/.test(line)) blocks.push({ kind: 'divider' });
    else if ((m = BUTTON_LINE.exec(line))) blocks.push({ kind: 'button', label: m[1]?.trim() || DEFAULT_BUTTON_LABEL });
    else if ((m = /^##\s*(.*)$/.exec(line))) { if (m[1]) blocks.push({ kind: 'h3', text: m[1] }); }
    else if ((m = /^#\s*(.*)$/.exec(line))) { if (m[1]) blocks.push({ kind: 'h2', text: m[1] }); }
    else if ((m = /^>\s?(.*)$/.exec(line))) { if (m[1]) blocks.push({ kind: 'note', text: m[1] }); }
    else if ((m = /^-\s+([^:]+):\s*(.*)$/.exec(line))) blocks.push({ kind: 'row', label: m[1]!.trim(), value: m[2]! });
    else blocks.push({ kind: 'text', text: line });
  }
  return blocks;
}

/* --------------------------------------------------------------- Plain text */

function inlinePlain(text: string, v: Values, keys: readonly string[]): string {
  return text
    .replace(PLACEHOLDER, (whole, name: string, arg?: string) =>
      name.toLowerCase() === 'painike' ? `${arg?.trim() || DEFAULT_BUTTON_LABEL}: ${v['linkki']}` : (lookup(name, v, keys) ?? whole))
    .replace(/\*\*(.+?)\*\*/g, '$1');
}

export function renderPlain(template: string, v: TemplateValues): string {
  return renderPlainWith(template, v, PLACEHOLDER_KEYS);
}

/** Like renderPlain, over any key set; unknown keys stay literal. */
export function renderPlainWith(template: string, v: Values, keys: readonly string[]): string {
  return parse(template, v, keys)
    .map((b) => {
      switch (b.kind) {
        case 'blank': return '';
        case 'divider': return '—';
        case 'row': return `${inlinePlain(b.label, v, keys)}: ${inlinePlain(b.value, v, keys)}`;
        case 'button': return `${b.label}: ${v['linkki']}`;
        default: return inlinePlain(b.text, v, keys);
      }
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* ------------------------------------------------------------------- E-mail */

// E-mail clients drop <style> blocks, so everything is inline; the button is a
// table cell so it also renders in Outlook.
const C = { ink: '#141821', muted: '#4b5365', line: '#e1e4ea', font: 'Arial, Helvetica, sans-serif' };

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

function link(href: string, text: string, accent: string): string {
  return `<a href="${escapeHtml(href)}" style="color:${accent};word-break:break-all;">${escapeHtml(text)}</a>`;
}

function inlineHtml(text: string, v: TemplateValues, accent: string): string {
  const tokens: string[] = [];
  const marked = text.replace(PLACEHOLDER, (whole, name: string, arg?: string) => {
    const k = name.toLowerCase();
    let html: string;
    if (k === 'linkki') html = link(v.linkki, v.linkki, accent);
    else if (k === 'painike') html = link(v.linkki, arg?.trim() || DEFAULT_BUTTON_LABEL, accent);
    else {
      const value = lookup(k, v);
      if (value === undefined) return whole;
      html = escapeHtml(value);
    }
    tokens.push(html);
    return `\u0000${tokens.length - 1}\u0000`;
  });
  return escapeHtml(marked)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\u0000(\d+)\u0000/g, (_, i: string) => tokens[Number(i)] ?? '');
}

function button(label: string, href: string, accent: string): string {
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin:0 0 10px;"><tr>` +
    `<td style="background:${accent};border-radius:6px;">` +
    `<a href="${escapeHtml(href)}" style="display:inline-block;padding:11px 20px;font-family:${C.font};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;">${escapeHtml(label)}</a>` +
    `</td></tr></table>`
  );
}

export interface HtmlOptions {
  /** Button and link colour; must keep white text readable (≥4.5:1). */
  readonly accent: string;
}

export function renderHtml(template: string, v: TemplateValues, { accent }: HtmlOptions): string {
  const blocks = parse(template, v);
  const out: string[] = [];
  const inline = (t: string) => inlineHtml(t, v, accent);

  for (let i = 0; i < blocks.length; ) {
    const b = blocks[i]!;
    switch (b.kind) {
      case 'blank':
        i++;
        break;
      case 'divider':
        out.push(`<hr style="border:0;border-top:1px solid ${C.line};margin:28px 0;">`);
        i++;
        break;
      case 'h2':
        out.push(`<h2 style="margin:0 0 6px;font-size:20px;line-height:1.3;color:${C.ink};">${inline(b.text)}</h2>`);
        i++;
        break;
      case 'h3':
        out.push(`<h3 style="margin:22px 0 10px;font-size:15px;line-height:1.3;color:${C.ink};">${inline(b.text)}</h3>`);
        i++;
        break;
      case 'button':
        out.push(button(b.label, v.linkki, accent));
        i++;
        break;
      case 'row': {
        const rows: string[] = [];
        for (let r = blocks[i]; r?.kind === 'row'; r = blocks[++i]) {
          rows.push(
            `<tr><td style="padding:5px 24px 5px 0;color:${C.muted};white-space:nowrap;vertical-align:top;">${inline(r.label)}</td>` +
            `<td style="padding:5px 0;font-weight:bold;color:${C.ink};">${inline(r.value)}</td></tr>`,
          );
        }
        out.push(`<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-size:15px;margin:0 0 12px;">${rows.join('')}</table>`);
        break;
      }
      case 'text':
      case 'note': {
        const kind = b.kind;
        const lines: string[] = [];
        for (let r = blocks[i]; r?.kind === kind; r = blocks[++i]) lines.push(inline(r.text));
        const style = kind === 'note' ? `margin:0 0 14px;font-size:13px;color:${C.muted};` : 'margin:0 0 14px;';
        out.push(`<p style="${style}">${lines.join('<br>')}</p>`);
        break;
      }
    }
  }

  return `<div style="font-family:${C.font};font-size:15px;line-height:1.5;color:${C.ink};max-width:560px;">${out.join('')}</div>`;
}

/* ------------------------------------------------------------------- Checks */

/** Problems worth showing in the editor. None of them block saving. */
export function findTemplateIssues(template: string, keys: readonly string[] = PLACEHOLDER_KEYS, requireLink = true): string[] {
  const words = texts.settings.template;
  const issues: string[] = [];
  const unknown = new Set<string>();
  let hasLink = false;
  for (const m of template.matchAll(PLACEHOLDER)) {
    const k = m[1]!.toLowerCase();
    if (k === 'painike' || k === 'linkki') hasLink = true;
    else if (!isKey(k, keys)) unknown.add(m[0]);
  }
  for (const u of unknown) issues.push(words.unknownField(u));
  if (requireLink && !hasLink) issues.push(words.noLink);
  return issues;
}
