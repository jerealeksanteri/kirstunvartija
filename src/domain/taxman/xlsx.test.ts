import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { formsXlsx } from './fixtures';
import { isZip, readXlsx, XlsxError } from './xlsx';

const HEAD = ['ID', 'Sähköposti', 'Nimi'];
const ROW = ['1', 'testi@example.com', 'Testi Asiakas'];

describe('readXlsx', () => {
  it('reads shared strings', () => {
    const s = readXlsx(formsXlsx(HEAD, [ROW]));
    expect(s.header).toEqual(HEAD);
    expect(s.rows).toEqual([ROW]);
  });

  it('reads inline strings and rich text runs, skipping phonetic runs', () => {
    for (const inlineStrings of [true, false]) {
      const s = readXlsx(formsXlsx(HEAD, [ROW], { inlineStrings, richText: true }));
      expect(s.header).toEqual(HEAD);
      expect(s.rows).toEqual([ROW]);
    }
  });

  it('keeps preserved spaces inside cells', () => {
    const s = readXlsx(formsXlsx(HEAD, [['1', ' a  b ', 'x']]));
    expect(s.rows[0]![1]).toBe(' a  b ');
  });

  it('decodes entities', () => {
    const files = unzipSync(formsXlsx(['A'], [['placeholder']]));
    const sst = strFromU8(files['xl/sharedStrings.xml']!).replace('placeholder', '&amp; &lt; &#228; &#xE4;');
    files['xl/sharedStrings.xml'] = strToU8(sst);
    expect(readXlsx(zipSync(files)).rows).toEqual([['& < ä ä']]);
  });

  it('places cells by reference', () => {
    const files = unzipSync(formsXlsx(['a', 'b', 'c'], []));
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml']!).replace(
      '</sheetData>',
      '<row r="2"><c r="A2" t="inlineStr"><is><t>x</t></is></c><c r="B2"/><c r="C2" t="inlineStr"><is><t>z</t></is></c></row><row r="3"/></sheetData>',
    );
    files['xl/worksheets/sheet1.xml'] = strToU8(sheet);
    expect(readXlsx(zipSync(files)).rows).toEqual([['x', '', 'z']]);
  });

  it('pads rows with missing cells', () => {
    const files = unzipSync(formsXlsx(['a', 'b', 'c'], []));
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml']!).replace(
      '</sheetData>',
      '<row r="2"><c r="A2" t="inlineStr"><is><t>x</t></is></c><c r="C2" t="inlineStr"><is><t>z</t></is></c></row></sheetData>',
    );
    files['xl/worksheets/sheet1.xml'] = strToU8(sheet);
    expect(readXlsx(zipSync(files)).rows).toEqual([['x', '', 'z']]);
  });

  it('reads formula strings and booleans', () => {
    const files = unzipSync(formsXlsx(['a', 'b', 'c'], []));
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml']!).replace(
      '</sheetData>',
      '<row r="2"><c r="A2" t="str"><f>1+1</f><v>two</v></c><c r="B2" t="b"><v>1</v></c><c r="C2" t="b"><v>0</v></c></row></sheetData>',
    );
    files['xl/worksheets/sheet1.xml'] = strToU8(sheet);
    expect(readXlsx(zipSync(files)).rows).toEqual([['two', 'TRUE', 'FALSE']]);
  });

  it('keeps numbers as written', () => {
    const s = readXlsx(formsXlsx(HEAD, [['1', 'x', 'y']], { numbers: { B2: 46336.5 } }));
    expect(s.rows[0]![1]).toBe('46336.5');
  });

  it('follows the workbook relationship to the first sheet', () => {
    const s = readXlsx(formsXlsx(HEAD, [ROW], { sheetPath: 'xl/worksheets/data.xml' }));
    expect(s.rows).toEqual([ROW]);
  });

  it('drops empty trailing rows', () => {
    const s = readXlsx(formsXlsx(HEAD, [ROW], { emptyTrailingRows: 3 }));
    expect(s.rows).toHaveLength(1);
  });

  it('suffixes duplicate headers and trims them', () => {
    const s = readXlsx(formsXlsx(['A', ' A ', 'B', 'A'], [['1', '2', '3', '4']]));
    expect(s.header).toEqual(['A', 'A (2)', 'B', 'A (3)']);
  });

  it('refuses a non-zip and a zip without a workbook', () => {
    const txt = new TextEncoder().encode('a;b');
    expect(() => readXlsx(txt)).toThrow(XlsxError);
    expect(() => readXlsx(zipSync({ 'x.txt': strToU8('x') }))).toThrow(XlsxError);
    expect(isZip(txt)).toBe(false);
    expect(isZip(formsXlsx(HEAD, [ROW]))).toBe(true);
  });
});
