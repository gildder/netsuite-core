const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');
const { createRecord } = load('./record');
const { createFile } = load('./file');

test('record create/load use standard mode; fields and zero-based lines do not save implicitly', () => {
  const calls = [];
  const rows = [{ quantity: 1 }];
  const native = {
    getValue({ fieldId }) { return this[fieldId]; },
    setValue({ fieldId, value }) { this[fieldId] = value; },
    getLineCount({ sublistId }) { assert.equal(sublistId, 'item'); return rows.length; },
    getSublistValue({ sublistId, fieldId, line }) { assert.equal(sublistId, 'item'); return rows[line][fieldId]; },
    setSublistValue({ sublistId, fieldId, line, value }) { assert.equal(sublistId, 'item'); rows[line][fieldId] = value; },
    save() { calls.push('save'); return 19; }
  };
  const records = createRecord({
    create(options) { calls.push(options); return native; },
    load(options) { calls.push(options); return native; }
  });
  assert.equal(records.create('salesorder').ok, true);
  const record = records.load('salesorder', 17).data;
  assert.equal(record.set('memo', '').ok, true);
  assert.equal(record.get('memo').data, '');
  assert.equal(record.lineCount('item').data, 1);
  assert.equal(record.setLine('item', 'quantity', 0, 5).ok, true);
  assert.equal(record.getLine('item', 'quantity', 0).data, 5);
  assert.equal(record.getLine('item', 'quantity', -1).error.code, 'INVALID_LINE');
  assert.deepEqual(calls, [{ type: 'salesorder', isDynamic: false }, { type: 'salesorder', id: 17, isDynamic: false }]);
  assert.deepEqual(record.save(), { ok: true, data: 19 });
  assert.equal(calls.at(-1), 'save');
});

test('file create/load return a readable document; only save writes to the cabinet', () => {
  const calls = [];
  const native = { getContents() { return 'a,b'; }, save() { calls.push('save'); return 24; } };
  const files = createFile({
    load(options) { calls.push(options); return native; },
    create(options) { calls.push(options); return native; }
  });
  const options = { name: 'export.csv', fileType: 'CSV', contents: 'a,b', folder: 7 };
  const file = files.create(options).data;
  assert.equal(files.load('reports/export.csv').data.read().data, 'a,b');
  assert.equal(file.read().data, 'a,b');
  assert.deepEqual(calls, [options, { id: 'reports/export.csv' }]);
  assert.deepEqual(file.save(), { ok: true, data: 24 });
  assert.deepEqual(calls.at(-1), 'save');
});

test('native errors produce safe failures, without leaking record or cabinet details', () => {
  function fail() { throw new Error('private account details'); }
  const expected = { ok: false, error: { code: 'UNEXPECTED', message: 'Unexpected error' } };
  assert.deepEqual(createRecord({ load: fail }).load('invoice', 9), expected);
  assert.deepEqual(createFile({ create: () => ({ save: fail }) }).create({ name: 'a', fileType: 'CSV' }).data.save(), expected);
});
