/** A small, pure XLSX reader for MS Forms exports: no DOM, synchronous. Reads the first sheet as text. */
import { strFromU8, unzipSync } from 'fflate';

export interface Sheet {
  readonly header: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** The messages are technical: the reader of the registrations shows its own text instead. */
export class XlsxError extends Error {}

export function isZip(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try {
        return String.fromCodePoint(code);
      } catch {
        return m;
      }
    }
    return ENTITIES[e] ?? m;
  });
}

/** Excel escapes characters as _xHHHH_; _x005F_ is a literal underscore. */
function unescapeX(s: string): string {
  return s.replace(/_x([0-9a-fA-F]{4})_/g, (_m, h: string) => {
    const code = parseInt(h, 16);
    return code === 0x5f ? '_' : String.fromCharCode(code);
  });
}

/** Concatenated <t> texts of a fragment, ignoring phonetic runs. */
function textOf(xml: string): string {
  const clean = xml.replace(/<(?:\w+:)?rPh\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?rPh>)/g, '');
  let out = '';
  for (const m of clean.matchAll(/<(?:\w+:)?t\b(?:\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?t>)/g)) out += unescapeX(decode(m[1] ?? ''));
  return out;
}

function attr(attrs: string, name: string): string | undefined {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*"([^"]*)"`).exec(attrs);
  return m ? decode(m[1]!) : undefined;
}

function colIndex(ref: string): number {
  const letters = /^[A-Za-z]+/.exec(ref)?.[0].toUpperCase() ?? '';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function part(files: Record<string, Uint8Array>, path: string): string {
  const bytes = files[path];
  if (!bytes) throw new XlsxError(`The XLSX file has no part ${path}`);
  return strFromU8(bytes);
}

function sheetPathOf(files: Record<string, Uint8Array>): string {
  const wb = part(files, 'xl/workbook.xml');
  const sheetTag = /<(?:\w+:)?sheet\b[^>]*>/.exec(wb)?.[0];
  const rid = sheetTag && /\br:id\s*=\s*"([^"]*)"/.exec(sheetTag)?.[1];
  if (!rid) throw new XlsxError('The XLSX file has no sheet');
  const rels = part(files, 'xl/_rels/workbook.xml.rels');
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    if (attr(m[0], 'Id') === rid) {
      const target = attr(m[0], 'Target');
      if (!target) break;
      return target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    }
  }
  throw new XlsxError('The XLSX file does not tell where the sheet is');
}

function sharedStrings(files: Record<string, Uint8Array>): string[] {
  if (!files['xl/sharedStrings.xml']) return [];
  const xml = strFromU8(files['xl/sharedStrings.xml']);
  return [...xml.matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map((m) => textOf(m[1] ?? ''));
}

export function readXlsx(bytes: Uint8Array): Sheet {
  if (!isZip(bytes)) throw new XlsxError('The file is not an XLSX file');
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new XlsxError('The XLSX file cannot be unzipped');
  }
  const shared = sharedStrings(files);
  const sheetXml = part(files, sheetPathOf(files));

  const grid: string[][] = [];
  for (const rm of sheetXml.matchAll(/<(?:\w+:)?row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const row: string[] = [];
    let next = 0;
    for (const cm of (rm[1] ?? '').matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const attrs = cm[1]!;
      const body = cm[2] ?? '';
      const ref = attr(attrs, 'r');
      const refCol = ref ? colIndex(ref) : -1;
      const col = refCol >= 0 ? refCol : next;
      next = col + 1;
      const type = attr(attrs, 't');
      const v = /<(?:\w+:)?v\b(?:\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?v>)/.exec(body)?.[1];
      let value = '';
      if (type === 'inlineStr') value = textOf(/<(?:\w+:)?is\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?is>)/.exec(body)?.[1] ?? '');
      else if (v === undefined) value = '';
      else if (type === 's') value = shared[parseInt(v, 10)] ?? '';
      else if (type === 'b') value = v.trim() === '1' ? 'TRUE' : 'FALSE';
      else if (type === 'str') value = unescapeX(decode(v));
      else value = decode(v);
      while (row.length < col) row.push('');
      row[col] = value;
    }
    grid.push(row);
  }

  const first = grid[0];
  if (!first) throw new XlsxError('The XLSX sheet has no header row');
  const seen = new Map<string, number>();
  const header = first.map((h) => {
    const base = h.trim();
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} (${n})`;
  });
  const rows = grid
    .slice(1)
    .filter((r) => r.some((c) => c.trim() !== ''))
    .map((r) => header.map((_, i) => r[i] ?? ''));
  return { header, rows };
}
