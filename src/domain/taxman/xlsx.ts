/** A small, pure XLSX reader for MS Forms exports: no DOM, synchronous. Reads the first sheet as text. */
import { strFromU8, unzipSync } from 'fflate';

export interface Sheet {
  readonly header: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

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

/** Concatenated <t> texts of a fragment, ignoring phonetic runs. */
function textOf(xml: string): string {
  const clean = xml.replace(/<rPh\b[^>]*?(?:\/>|>[\s\S]*?<\/rPh>)/g, '');
  let out = '';
  for (const m of clean.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) out += decode(m[1]!);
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
  if (!bytes) throw new XlsxError(`XLSX-tiedostosta puuttuu osa ${path}`);
  return strFromU8(bytes);
}

function sheetPathOf(files: Record<string, Uint8Array>): string {
  const wb = part(files, 'xl/workbook.xml');
  const sheetTag = /<sheet\b[^>]*>/.exec(wb)?.[0];
  const rid = sheetTag && /\br:id\s*=\s*"([^"]*)"/.exec(sheetTag)?.[1];
  if (!rid) throw new XlsxError('XLSX-tiedostosta ei löydy taulukkoa');
  const rels = part(files, 'xl/_rels/workbook.xml.rels');
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    if (attr(m[0], 'Id') === rid) {
      const target = attr(m[0], 'Target');
      if (!target) break;
      return target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    }
  }
  throw new XlsxError('XLSX-tiedostosta ei löydy taulukon sijaintia');
}

function sharedStrings(files: Record<string, Uint8Array>): string[] {
  if (!files['xl/sharedStrings.xml']) return [];
  const xml = strFromU8(files['xl/sharedStrings.xml']);
  return [...xml.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => textOf(m[1] ?? ''));
}

export function readXlsx(bytes: Uint8Array): Sheet {
  if (!isZip(bytes)) throw new XlsxError('Tiedosto ei ole XLSX-tiedosto');
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new XlsxError('XLSX-tiedostoa ei voi avata');
  }
  const shared = sharedStrings(files);
  const sheetXml = part(files, sheetPathOf(files));

  const grid: string[][] = [];
  for (const rm of sheetXml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row: string[] = [];
    let next = 0;
    for (const cm of (rm[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1]!;
      const body = cm[2] ?? '';
      const ref = attr(attrs, 'r');
      const col = ref ? colIndex(ref) : next;
      next = col + 1;
      const type = attr(attrs, 't');
      const v = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let value = '';
      if (type === 'inlineStr') value = textOf(/<is\b[^>]*>([\s\S]*?)<\/is>/.exec(body)?.[1] ?? '');
      else if (v === undefined) value = '';
      else if (type === 's') value = shared[parseInt(v, 10)] ?? '';
      else if (type === 'b') value = v.trim() === '1' ? 'TRUE' : 'FALSE';
      else value = decode(v);
      while (row.length < col) row.push('');
      row[col] = value;
    }
    grid.push(row);
  }

  const first = grid[0];
  if (!first) throw new XlsxError('XLSX-taulukossa ei ole otsikkoriviä');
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
