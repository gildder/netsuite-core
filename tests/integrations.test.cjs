const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');
const { createHttp } = load('./http');
const { createCache } = load('./cache');
const { createTask } = load('./task');

test('HTTPS sends the supplied options once and preserves server response codes', () => {
  const calls = [];
  const response = { code: 429, body: 'busy', headers: { 'Retry-After': '30' } };
  const client = createHttp({ request(options) { calls.push(options); return response; } });
  const options = { method: 'POST', url: 'https://example.test/api', headers: { Accept: 'text/plain' }, body: 'data' };
  assert.deepEqual(client.request(options), { ok: true, data: response });
  assert.deepEqual(calls, [options]);
});

test('HTTPS transport exceptions are redacted; low governance prevents the request', () => {
  let calls = 0;
  const source = { request() { calls++; throw Error('secret'); } };
  const input = { method: 'GET', url: 'https://example.test' };
  assert.equal(createHttp(source).request(input).error.code, 'HTTPS_REQUEST_FAILED');
  assert.equal(createHttp(source, { hasAtLeast: () => false }).request(input).error.code, 'LOW_GOVERNANCE');
  assert.equal(calls, 1);
});

test('private cache distinguishes misses from empty strings and forwards TTL and removal', () => {
  const values = new Map();
  const ns = { getCache({ name }) {
    assert.equal(name, 'labels');
    return {
      get: ({ key }) => values.get(key) ?? null,
      put({ key, value, ttl }) { assert.equal(ttl, 360); values.set(key, value); },
      remove: ({ key }) => values.delete(key)
    };
  } };
  const cache = createCache(ns, 'labels');
  assert.deepEqual(cache.get('en'), { ok: true, data: null });
  assert.equal(cache.put('en', '', 360).ok, true);
  assert.deepEqual(cache.get('en'), { ok: true, data: '' });
  assert.equal(cache.remove('en').ok, true);
  assert.deepEqual(cache.get('en'), { ok: true, data: null });
  assert.equal(createCache({ getCache() { throw Error('internal'); } }, 'x').get('k').error.code, 'CACHE_FAILED');
});

test('scheduled and Map/Reduce submissions use native kinds and yield a pollable ID', () => {
  const calls = [];
  const ns = {
    TaskType: { SCHEDULED_SCRIPT: 'S', MAP_REDUCE: 'M' },
    create(options) { calls.push(options); return { submit: () => 'job-' + calls.length }; },
    checkStatus({ taskId }) { assert.equal(taskId, 'job-2'); return { status: 'COMPLETE' }; }
  };
  const tasks = createTask(ns);
  const options = { scriptId: 'customscript_job', deploymentId: 'customdeploy_job', params: { quantity: 1 } };
  assert.deepEqual(tasks.submitScheduled(options), { ok: true, data: 'job-1' });
  assert.deepEqual(tasks.submitMapReduce(options), { ok: true, data: 'job-2' });
  assert.deepEqual(calls, [{ ...options, taskType: 'S' }, { ...options, taskType: 'M' }]);
  assert.deepEqual(tasks.status('job-2'), { ok: true, data: 'COMPLETE' });
  assert.equal(createTask(ns, { hasAtLeast: () => false }).submitScheduled(options).error.code, 'LOW_GOVERNANCE');
  assert.equal(calls.length, 2);
});

test('task submission exceptions are not retried or exposed', () => {
  let attempts = 0;
  const tasks = createTask({
    TaskType: { SCHEDULED_SCRIPT: 'S', MAP_REDUCE: 'M' },
    create: () => ({ submit() { attempts++; throw Error('account details'); } }),
    checkStatus() { throw Error('account details'); }
  });
  assert.deepEqual(tasks.submitMapReduce({ scriptId: 'example' }), {
    ok: false, error: { code: 'TASK_SUBMIT_FAILED', message: 'Task submission failed.' }
  });
  assert.equal(attempts, 1);
  assert.equal(tasks.status('unknown').error.code, 'TASK_STATUS_FAILED');
});
