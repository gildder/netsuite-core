const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');
const { createQuery } = load('./query');
const { createSearch } = load('./search');

const enough = { hasAtLeast: () => true };
const map = row => Number(row.id);
const query = 'SELECT id FROM customer WHERE email = ? ORDER BY id';
const params = ["O'Brien@example.com"];

function pages(rows, wrap, calls) {
  return {
    pageRanges: rows.map((_, index) => ({ index })),
    fetch({ index }) {
      calls.push(index);
      return { data: wrap(rows[index]) };
    }
  };
}

test('SuiteQL binds params, maps all pages in order, and checks usage at each boundary', () => {
  const calls = [];
  const api = createQuery({
    runSuiteQLPaged(options) {
      calls.push(options);
      return pages([[{ id: '2' }], [{ id: '7' }]], rows => ({ asMappedResults: () => rows }), calls);
    }
  }, { hasAtLeast: units => (calls.push('usage:' + units), true) });
  assert.deepEqual(api.execute({ query, params, map, minimumUsage: 30, pageSize: 5 }), { ok: true, data: [2, 7] });
  assert.deepEqual(calls, ['usage:30', { query, params, pageSize: 5 }, 'usage:30', 0, 'usage:30', 1]);
});

test('search preserves native filters and columns and maps every result', () => {
  const calls = [];
  const options = { type: 'customer', filters: [['isinactive', 'is', 'F']], columns: ['internalid'] };
  const api = createSearch({
    create(input) {
      calls.push(input);
      return { runPaged(opts) {
        calls.push(opts);
        return pages([[{ id: '1' }], [{ id: '3' }]], rows => rows, calls);
      } };
    }
  }, enough);
  assert.deepEqual(api.execute({ search: options, map }), { ok: true, data: [1, 3] });
  assert.deepEqual(calls, [options, { pageSize: 1000 }, 0, 1]);
});

test('low governance on a later page returns no partial rows and skips that fetch', () => {
  let checks = 0;
  const fetched = [];
  const api = createQuery({
    runSuiteQLPaged: () => pages([[{id: '1'}], [{id: '2'}]], rows => ({ asMappedResults: () => rows }), fetched)
  }, { hasAtLeast: () => ++checks < 3 });
  const result = api.execute({ query, map });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'LOW_GOVERNANCE');
  assert.deepEqual(fetched, [0]);
});

test('invalid paging options and initial low governance do not call the source', () => {
  let calls = 0;
  const api = createSearch({ create() { calls++; } }, { hasAtLeast: () => false });
  for (const opts of [{ pageSize: 4 }, { pageSize: 1001 }, { minimumUsage: -1 }, {}]) {
    const result = api.execute({ search: { type: 'customer' }, map, ...opts });
    assert.equal(result.error.code, Object.keys(opts).length ? 'INVALID_OPTIONS' : 'LOW_GOVERNANCE');
  }
  assert.equal(calls, 0);
});

test('native and mapper errors do not expose implementation details', () => {
  const boom = () => { throw new Error('sensitive value'); };
  const native = createQuery({ runSuiteQLPaged: boom }, enough);
  const mapper = createQuery({
    runSuiteQLPaged: () => pages([[{}]], rows => ({ asMappedResults: () => rows }), [])
  }, enough);
  for (const api of [native, mapper]) {
    assert.deepEqual(api.execute({ query, map: boom }), { ok: false, error: { code: 'UNEXPECTED', message: 'Unexpected error' } });
  }
});
