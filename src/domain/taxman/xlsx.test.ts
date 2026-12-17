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

  const patchSheet = (header: string[], rowsXml: string, tweak = (x: string) => x): Uint8Array => {
    const files = unzipSync(formsXlsx(header, []));
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml']!).replace('</sheetData>', `${rowsXml}</sheetData>`);
    files['xl/worksheets/sheet1.xml'] = strToU8(tweak(sheet));
    return zipSync(files);
  };

  it('accepts namespace prefixes on the scanned tags', () => {
    const files = unzipSync(formsXlsx(['H1', 'H2'], [['a', 'b']]));
    for (const name of ['xl/worksheets/sheet1.xml', 'xl/sharedStrings.xml', 'xl/workbook.xml']) {
      const xml = strFromU8(files[name]!).replace(/<(\/?)(c|row|sheet|si|t|r|v|is|rPh)\b/g, '<$1x:$2');
      files[name] = strToU8(xml);
    }
    const s = readXlsx(zipSync(files));
    expect(s.header).toEqual(['H1', 'H2']);
    expect(s.rows).toEqual([['a', 'b']]);
  });

  it('treats a self-closing <t/> as empty without swallowing later text', () => {
    const bytes = patchSheet(
      ['a', 'b'],
      '<row r="2"><c r="A2" t="inlineStr"><is><t xml:space="preserve"/></is></c><c r="B2" t="inlineStr"><is><t>later</t></is></c></row>',
    );
    expect(readXlsx(bytes).rows).toEqual([['', 'later']]);
  });

  it('places cells without a reference sequentially', () => {
    const bytes = patchSheet(
      ['a', 'b', 'c'],
      '<row><c t="inlineStr"><is><t>x</t></is></c><c t="inlineStr"><is><t>y</t></is></c><c t="inlineStr"><is><t>z</t></is></c></row>',
    );
    expect(readXlsx(bytes).rows).toEqual([['x', 'y', 'z']]);
  });

  it('treats a reference without column letters like a missing one', () => {
    const bytes = patchSheet(
      ['a', 'b'],
      '<row><c r="1" t="inlineStr"><is><t>x</t></is></c><c r="2" t="inlineStr"><is><t>y</t></is></c></row>',
    );
    expect(readXlsx(bytes).rows).toEqual([['x', 'y']]);
  });

  it('decodes _xHHHH_ escapes in string text', () => {
    const bytes = patchSheet(
      ['a', 'b', 'c'],
      '<row><c t="inlineStr"><is><t>l1_x000D__x000A_l2</t></is></c><c t="inlineStr"><is><t>_x005F_x000D_</t></is></c><c t="str"><v>q_x000A_r</v></c></row>',
    );
    expect(readXlsx(bytes).rows).toEqual([['l1\r\nl2', '_x000D_', 'q\nr']]);
  });
});
