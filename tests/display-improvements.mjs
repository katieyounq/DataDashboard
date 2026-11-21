import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const temporary = fs.mkdtempSync(path.resolve('.display-tests-'));
try {
  fs.writeFileSync(path.join(temporary, 'package.json'), '{"type":"module"}');
  for (const name of ['currentDisplay', 'lossCalculation', 'saveExport', 'exportLossTable', 'sensorLabels', 'configEditor', 'dataConfigCsv', 'csvParser', 'eventColors']) {
    const output = ts.transpileModule(fs.readFileSync(`src/utils/${name}.ts`, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText.replace(/from "\.\/([^".]+)"/g, 'from "./$1.js"');
    fs.writeFileSync(path.join(temporary, `${name}.js`), output);
  }
  const load = (name) => import(pathToFileURL(path.join(temporary, `${name}.js`)).href);
  const current = await load('currentDisplay');
  const range = current.currentDisplayRange([6e-10, 7e-10]);
  assert(range.min > 5.9e-10 && range.min < 6e-10);
  assert(range.max > 7e-10 && range.max < 7.1e-10);
  assert.equal(current.currentDisplayRange([0, 1e-9]).min, 0);
  const flat = current.currentDisplayRange([2e-9, 2e-9]);
  assert(flat.min < 2e-9 && flat.max > 2e-9);
  assert.deepEqual(current.currentDisplayRange([]), { min: 0, max: 1e-12 });

  const loss = await load('lossCalculation');
  assert.equal(new Set(loss.LOSS_COLOR_BANDS.map((band) => loss.lossHeatmapColor(band.min))).size, 11);
  assert.equal(loss.lossHeatmapColor(49), loss.lossHeatmapColor(50));
  assert.equal(loss.lossHeatmapColor(101), loss.lossHeatmapColor(100));
  assert.notEqual(loss.lossHeatmapColor(69), loss.lossHeatmapColor(100));
  const result = loss.computeEventLoss([
    { col6: 4, dacForce: 1, eventCounter: 3 }, { col6: 6, dacForce: 1, eventCounter: 3 },
    { col6: 1, dacForce: 0, eventCounter: 3 }, { col6: 3, dacForce: 0, eventCounter: 3 },
  ], 'col6', 4);
  assert.equal(result.avgHigh, 5); assert.equal(result.avgLow, 2); assert.equal(result.avgOutput, 3.5); assert.equal(result.loss, 75);

  const config = await load('dataConfigCsv');
  const editor = await load('configEditor');
  const labels = await load('sensorLabels');
  const input = 'startTime\teventCounter\twellSelect\teventName\tA5\tB5\textra\r\n11/17/2026 15:33:26\t0\tALL\tStart\t5.083\t5.090\t\r\n';
  const rows = config.parseDataConfigCsvText(input);
  assert.equal(labels.displayWell('A5'), '5A');
  assert.equal(labels.formatSensorText('5A UL vs 5B', labels.buildSensorLabels(rows)), '5A 5.083 UL vs 5B 5.090');
  assert.equal(editor.serializeConfig(rows), input);
  assert.equal(rows[0].headers[4], 'A5');
  const edited = editor.editConfigCell(rows[0], 4, '5.084');
  assert.equal(labels.formatSensorText('5A', labels.buildSensorLabels([edited])), '5A 5.084');

  const excel = await load('exportLossTable');
  assert.equal(excel.rgb('rgba(0, 0, 0, 0)', 'FFFFFF'), 'FFFFFF');
  assert.equal(excel.rgb('rgb(250, 204, 21)', 'FFFFFF'), 'FACC15');
  const cell = (text, { rowSpan = 1, colSpan = 1, header = false, heat = false } = {}) => ({
    textContent: text, innerText: text, rowSpan, colSpan, tagName: header ? 'TH' : 'TD',
    classList: { contains: (name) => name === 'loss-percent' && heat },
    style: { backgroundColor: heat ? 'rgb(250, 204, 21)' : '' },
  });
  globalThis.getComputedStyle = (node) => ({ backgroundColor: node.style.backgroundColor || 'rgba(0, 0, 0, 0)', color: 'rgb(0, 0, 0)' });
  const table = { rows: [
    { cells: [cell('Sensor', {rowSpan: 3, header: true}), cell('ISFET', {rowSpan: 3, header: true}), cell('Event', {colSpan: 4, header: true})] },
    { cells: [cell('Force: col 5: 1.5 V\nHeartbeat magnitude: 0.01 V', {colSpan: 4, header: true})] },
    { cells: ['Avg Output', 'Avg High Output', 'Avg Low Output', 'Loss (%)'].map((text) => cell(text, {header: true})) },
    { cells: [cell('5A 5.083', {rowSpan: 3}), cell('UL'), cell('3.500000'), cell('5.000000'), cell('2.000000'), cell('75.0000', {heat: true})] },
    { cells: [cell('UR'), cell('3.500000'), cell('5.000000'), cell('2.000000'), cell('75.0000', {heat: true})] },
    { cells: [cell('LL'), cell('3.500000'), cell('5.000000'), cell('2.000000'), cell('75.0000', {heat: true})] },
  ] };
  const archive = Buffer.from(excel.buildLossWorkbook(table));
  const files = new Map();
  for (let offset = 0; archive.readUInt32LE(offset) === 0x04034b50;) {
    const size = archive.readUInt32LE(offset + 18), length = archive.readUInt16LE(offset + 26), extra = archive.readUInt16LE(offset + 28);
    const name = archive.toString('utf8', offset + 30, offset + 30 + length);
    const start = offset + 30 + length + extra;
    files.set(name, archive.toString('utf8', start, start + size)); offset = start + size;
  }
  const sheet = files.get('xl/worksheets/sheet1.xml');
  for (const merged of ['A1:A3', 'B1:B3', 'C1:F1', 'C2:F2', 'A4:A6']) assert(sheet.includes(`ref="${merged}"`));
  assert.match(sheet, /r="D4"[^>]*><v>5<\/v>/); assert.match(sheet, /r="E4"[^>]*><v>2<\/v>/);
  assert(sheet.includes('topLeftCell="C4"')); assert(sheet.includes('5A 5.083'));
  const styles = files.get('xl/styles.xml');
  assert(styles.includes('FFFA' + 'CC15')); assert(!styles.includes('<fgColor rgb="FF000000"'));

  const saving = await load('saveExport');
  const existing = new Set(['Session.csv', 'loss-per-event.xlsx']);
  const writes = new Map();
  let selections = 0;
  const folder = {
    name: 'Experiment',
    async getFileHandle(name, options) {
      if (!options?.create && !existing.has(name)) throw new DOMException('Missing', 'NotFoundError');
      existing.add(name);
      return { async createWritable() { return { async write(blob) { writes.set(name, await blob.text()); }, async close() {}, async abort() {} }; } };
    },
  };
  globalThis.window = { async showDirectoryPicker() { selections++; return folder; } };
  saving.setExportSession('Session.csv');
  assert.equal(await saving.saveExport(new Blob(['test']), 'loss-per-event.xlsx'), 'Experiment/loss-per-event (2).xlsx');
  await saving.saveExport(new Blob(['csv']), 'DataConfig-export.csv');
  assert.equal(selections, 1); assert.equal(writes.get('loss-per-event (2).xlsx'), 'test');
  assert(!writes.has('Session.csv')); assert(!writes.has('loss-per-event.xlsx'));
  saving.setExportSession('Missing.csv');
  await assert.rejects(() => saving.chooseDataFolder(), /containing Missing.csv/);
  console.log('Passed current range, percentage bands, high/low averages, sensor labels, CSV preservation, Excel styling/merges, and data-folder export checks.');
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
