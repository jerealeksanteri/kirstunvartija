import type { CsvTable } from './csv';

/** The original bytes minus the removed records' byte ranges; everything else (BOM, blank lines, EOLs) is untouched. */
export function cleanStatement(bytes: Uint8Array, table: CsvTable, removeRecords: readonly number[]): Uint8Array {
  const removed = new Set(removeRecords);
  const ranges = table.records
    .filter((_, i) => removed.has(i))
    .map((r) => [r.byteStart, r.byteEnd] as const)
    .sort((a, b) => a[0] - b[0]);
  if (ranges.length === 0) return bytes;

  const parts: Uint8Array[] = [];
  let pos = 0;
  for (const [start, end] of ranges) {
    parts.push(bytes.subarray(pos, start));
    pos = end;
  }
  parts.push(bytes.subarray(pos));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }

  // The file ended without a newline and its last record is gone: drop the terminator now ending the output.
  const lastRemoved = removed.has(table.records.length - 1);
  if (lastRemoved && bytes[bytes.length - 1] !== 0x0a && out[out.length - 1] === 0x0a) {
    return out.subarray(0, out.length - (out[out.length - 2] === 0x0d ? 2 : 1));
  }
  return out;
}

/** 'tiliote.csv' becomes 'tiliote-ilman-mobilepay.csv'; a name without extension gets '.csv'. */
export function cleanedFileName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  return `${base}-ilman-mobilepay.csv`;
}
