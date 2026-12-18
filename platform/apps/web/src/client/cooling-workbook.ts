import { balance, type selector } from '@mtpk/content-kit/cooling';
type Table = unknown[][];
type Result = ReturnType<ReturnType<typeof selector>['calculate']>;
/* Локальный экспорт значений в книгу Office Open XML. Без макросов и внешних связей. */

('use strict');
const encoder = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  return c >>> 0;
});
function checksum(bytes: Uint8Array) {
  let state = 0xffffffff;
  for (const b of bytes) state = crcTable[(state ^ b) & 255] ^ (state >>> 8);
  return (state ^ 0xffffffff) >>> 0;
}
// Контейнер ZIP с методом хранения 0. Внутренние имена ASCII.
function pack(parts: Record<string, string>) {
  const bodies = [],
    directory = [];
  let offset = 0,
    size = 0;
  for (const [name, xml] of Object.entries(parts)) {
    const path = encoder.encode(name),
      bytes = encoder.encode(xml);
    const local = new Uint8Array(30 + path.length),
      h = new DataView(local.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(12, 33, true); // 1 января 1980, воспроизводимая дата упаковки
    h.setUint32(14, checksum(bytes), true);
    h.setUint32(18, bytes.length, true);
    h.setUint32(22, bytes.length, true);
    h.setUint16(26, path.length, true);
    local.set(path, 30);
    const entry = new Uint8Array(46 + path.length),
      d = new DataView(entry.buffer);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    entry.set(local.subarray(4, 30), 6);
    d.setUint32(42, offset, true);
    entry.set(path, 46);
    bodies.push(local, bytes);
    directory.push(entry);
    offset += local.length + bytes.length;
    size += entry.length;
  }
  const end = new Uint8Array(22),
    tail = new DataView(end.buffer);
  tail.setUint32(0, 0x06054b50, true);
  tail.setUint16(8, directory.length, true);
  tail.setUint16(10, directory.length, true);
  tail.setUint32(12, size, true);
  tail.setUint32(16, offset, true);
  return new Blob([...bodies, ...directory, end]);
}
// Идентификаторы пространств имён формата XLSX, сетевых запросов нет.
const root = 'http://schemas.openxmlformats.org/';
const office = root + 'officeDocument/2006/relationships',
  pkg = root + 'package/2006/relationships';
const main = root + 'spreadsheetml/2006/main';
const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
const esc = (s: unknown) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function xml(tag: string, body: string, ns = main) {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><' + tag + ' xmlns="' + ns + '">' + body + '</' + tag + '>';
}
function rel(id: number, kind: string, file: string) {
  return '<Relationship Id="rId' + id + '" Type="' + office + '/' + kind + '" Target="' + file + '"/>';
}
function styleSheet() {
  const formats = ['0', '0', '164', '0', '165'];
  const xf = formats.map(
    (num, i) =>
      '<xf numFmtId="' +
      num +
      '" fontId="' +
      (i === 1 ? 1 : i === 3 ? 2 : 0) +
      '" fillId="' +
      (i === 1 ? 2 : i === 3 ? 3 : 0) +
      '" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1" applyNumberFormat="1"><alignment vertical="center" wrapText="1" indent="1"/></xf>',
  );
  return xml(
    'styleSheet',
    '<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.000###"/><numFmt numFmtId="165" formatCode="0.00000E+00"/></numFmts>' +
      '<fonts count="3"><font><sz val="11"/><color rgb="FF18384A"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF09583B"/><name val="Calibri"/></font></fonts>' +
      '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF15596F"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE5F3EF"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5">' +
      xf.join('') +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>',
  );
}
function cell(data: unknown, line: number, col: number, sheet: number, resultRow: boolean) {
  const ref = String.fromCharCode(65 + col) + line;
  const numeric = typeof data === 'number';
  let style = line === 1 ? 1 : 0;
  if (line > 1 && sheet === 1 && col === 1 && data === 'Результат') style = 3;
  if (numeric && col > 0) {
    const a = Math.abs(data);
    if (a >= 1e10 || (a > 0 && a < 0.0001)) style = 4;
    else if ((sheet === 0 || resultRow) && (a === 0 || a >= 0.1)) style = 2;
  }
  return (
    '<c r="' +
    ref +
    '" s="' +
    style +
    '" ' +
    (numeric ? 't="n"><v>' + Number(data.toPrecision(15)) + '</v>' : 't="inlineStr"><is><t xml:space="preserve">' + esc(data) + '</t></is>') +
    '</c>'
  );
}
function worksheet(matrix: Table, widths: number[], sheet: number) {
  const cols = widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>');
  const rows = matrix.map((line, j) => {
    const height =
      j === 0
        ? 36
        : sheet === 0
          ? Math.max(78, Math.ceil(String(line[6]).length / 47) * 18 + 18)
          : Math.max(34, Math.ceil(String(line[3]).length / 23) * 18 + 8);
    return (
      '<row r="' +
      (j + 1) +
      '" ht="' +
      height +
      '" customHeight="1">' +
      line.map((data, i) => cell(data, j + 1, i, sheet, line[1] === 'Результат' || line[1] === 'Подбор')).join('') +
      '</row>'
    );
  });
  const ref = 'A1:' + String.fromCharCode(64 + widths.length) + matrix.length;
  return xml(
    'worksheet',
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="' +
      ref +
      '"/>' +
      '<sheetViews><sheetView workbookViewId="0" showGridLines="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' +
      cols.join('') +
      '</cols><sheetData>' +
      rows.join('') +
      '</sheetData><autoFilter ref="' +
      ref +
      '"/>' +
      '<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.25" footer="0.25"/>' +
      '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>',
  );
}
export function coolingWorkbook(records: Result[]) {
  const overview: Table = [['№', 'Задача', 'Теплоноситель', 'Основной результат', 'Значение', 'Единица', 'Условия подбора', 'Модель или статус']];
  const details: Table = [['№', 'Группа', 'Параметр', 'Значение', 'Единица']];
  records.forEach((r, i) => {
    overview.push([
      i + 1,
      balance.task(r.v),
      r.input[0][1],
      ...r.main,
      (r.selection.model ? r.selection.label + '. ' : '') + r.selection.advice + ' ' + r.note,
      r.selection.code,
    ]);
    for (const [group, rows] of [
      ['Исходные данные', r.input],
      ['Результат', r.rows],
      ['Подбор', [['Модель или статус', r.selection.code, ''], ...(r.v.mode === 'furnace' ? [] : r.selection.metrics)]],
    ] as const) {
      for (const [label, value, unit] of rows) details.push([i + 1, group, label, value, unit]);
    }
  });
  const overrides = [
    ['workbook', 'sheet.main'],
    ['styles', 'styles'],
    ['worksheets/sheet1', 'worksheet'],
    ['worksheets/sheet2', 'worksheet'],
  ];
  const paths = overrides.map(([part, kind]) => '<Override PartName="/xl/' + part + '.xml" ContentType="' + type + kind + '+xml"/>').join('');
  return pack({
    '[Content_Types].xml': xml(
      'Types',
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        paths,
      root + 'package/2006/content-types',
    ),
    '_rels/.rels': xml('Relationships', rel(1, 'officeDocument', 'xl/workbook.xml'), pkg),
    'xl/workbook.xml': xml(
      'workbook',
      '<bookViews><workbookView/></bookViews><sheets xmlns:r="' +
        office +
        '"><sheet name="Спецификация" sheetId="1" r:id="rId1"/><sheet name="Расчёты" sheetId="2" r:id="rId2"/></sheets>',
    ),
    'xl/_rels/workbook.xml.rels': xml(
      'Relationships',
      rel(1, 'worksheet', 'worksheets/sheet1.xml') + rel(2, 'worksheet', 'worksheets/sheet2.xml') + rel(3, 'styles', 'styles.xml'),
      pkg,
    ),
    'xl/styles.xml': styleSheet(),
    'xl/worksheets/sheet1.xml': worksheet(overview, [8, 25, 19, 33, 22, 14, 61, 27], 0),
    'xl/worksheets/sheet2.xml': worksheet(details, [9, 26, 51, 28, 20], 1),
  });
}
