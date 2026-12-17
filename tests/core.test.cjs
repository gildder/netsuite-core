const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { load } = require('./load.cjs');
const core = load('./index');
test('AMD exposes the public API', () => {
  assert.deepEqual(Object.keys(core).sort(), ['CORE_VERSION', 'CoreError', 'createCache', 'createFile', 'createGovernance', 'createHttp', 'createLogger', 'createQuery', 'createRecord', 'createRuntime', 'createSearch', 'createTask', 'failure', 'readParameter', 'runtimeInfo', 'success']);
});

test('routes structured events through the injected log module', () => {
  for (const level of ['debug', 'audit', 'error', 'emergency']) {
    const calls = [];
    const logger = core.createLogger({ [level]: entry => calls.push(entry) }, 'Inventory');
    logger[level]('sync', { count: 3 });
    assert.deepEqual(calls, [{ title: '[Inventory] sync', details: { count: 3 } }]);
  }
});

test('preserves a business error code and public message', () => {
  const error = new core.CoreError('INVALID', 'Invalid input');
  assert.ok(error instanceof Error);
  assert.equal(error.code, 'INVALID');
  assert.equal(error.message, 'Invalid input');
  assert.deepEqual(core.failure(error), { ok: false, error: { code: 'INVALID', message: 'Invalid input' } });
});

test('does not expose unexpected error details', () => {
  assert.deepEqual(core.failure(new Error('internal detail')), {
    ok: false, error: { code: 'UNEXPECTED', message: 'Unexpected error' }
  });
});

test('preserves falsy success data', () => {
  assert.deepEqual(core.success(0), { ok: true, data: 0 });
});


test('runtime reads the current context and preserves falsy parameters', () => {
  const runtime = core.createRuntime({
    executionContext: 'SCHEDULED',
    getCurrentScript: () => ({ getParameter: ({ name }) => name === 'flag' ? false : null })
  });
  assert.equal(runtime.context(), 'SCHEDULED');
  assert.equal(runtime.parameter('flag'), false);
  assert.equal(runtime.parameter('missing'), null);
});

test('generic package exposes each independent entry', () => {
  assert.equal(require('../package.json').name, 'netsuite-core');
  for (const name of ['logger', 'errors', 'result', 'runtime', 'governance', 'parameters', 'query', 'search', 'record', 'file', 'http', 'cache', 'task']) {
    assert.ok(fs.existsSync('dist/' + name + '.js'));
    assert.ok(fs.existsSync('dist/' + name + '.d.ts'));
  }
});

test('release metadata is consistent and exposed by the AMD root', () => {
  const manifest = require('../package.json');
  const lock = require('../package-lock.json');
  assert.match(manifest.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.packages[''].version, manifest.version);
  assert.equal(manifest.private, undefined);
  assert.equal(manifest.license, 'MIT');
  assert.equal(load('index').CORE_VERSION, manifest.version);
});

test('build output contains no stale AMD modules', () => {
  const sourceNames = fs.readdirSync(require('node:path').join(__dirname, '..', 'src'))
    .filter((file) => file.endsWith('.ts')).map((file) => file.slice(0, -3)).sort();
  const amdNames = fs.readdirSync(require('node:path').join(__dirname, '..', 'dist'))
    .filter((file) => file.endsWith('.js')).map((file) => file.slice(0, -3)).sort();
  assert.deepEqual(amdNames, sourceNames);
});

test('package exports resolve typed and AMD subpaths for every public module', () => {
  const manifest = require('../package.json');
  const sourceFiles = fs.readdirSync(require('node:path').join(__dirname, '..', 'src'))
    .filter((file) => file.endsWith('.ts'));
  assert.ok(manifest.exports['./*']);
  for (const file of sourceFiles) {
    const moduleName = file.slice(0, -3);
    assert.ok(fs.existsSync(require('node:path').join(__dirname, '..', 'dist', `${moduleName}.js`)), moduleName);
    assert.ok(fs.existsSync(require('node:path').join(__dirname, '..', 'dist', `${moduleName}.d.ts`)), moduleName);
  }
});


test('all AMD entries start with the SuiteScript version block', () => {
  for (const name of ['index', 'errors', 'logger', 'result', 'runtime', 'governance', 'parameters', 'query', 'search', 'record', 'file', 'http', 'cache', 'task']) {
    const js = fs.readFileSync('dist/' + name + '.js', 'utf8');
    assert.match(js, /^\/\*\*\r?\n \* @NApiVersion 2\.1\r?\n \*\/\r?\ndefine\(/, name);
  }
});

test('governance reads fresh units and checks the inclusive threshold', () => {
  let units = 50;
  const usage = core.createGovernance({ getCurrentScript: () => ({ getRemainingUsage: () => units }) });
  assert.equal(usage.remaining(), 50);
  assert.equal(usage.hasAtLeast(50), true);
  units = 49;
  assert.equal(usage.hasAtLeast(50), false);
  assert.throws(() => usage.hasAtLeast(-1), RangeError);
});

test('runtimeInfo returns a snapshot without copying personal details', () => {
  const source = {
    accountId: 'TEST', envType: 'SANDBOX', executionContext: 'SCHEDULED',
    getCurrentUser: () => ({ id: -4, role: 3, email: 'private' })
  };
  assert.deepEqual(core.runtimeInfo(source), {
    accountId: 'TEST', environment: 'SANDBOX', context: 'SCHEDULED', userId: -4, roleId: 3
  });
});

test('typed parameters validate native types without coercion or leaking values', () => {
  const read = (value, kind) => core.readParameter({ parameter: () => value }, 'param', kind);
  for (const [kind, value] of [['boolean', false], ['number', 0], ['text', 'test'],
    ['strings', ['a']], ['date', new Date(0)]]) {
    assert.deepEqual(read(value, kind), { ok: true, data: value });
  }
  for (const value of [null, undefined, '  ']) {
    assert.equal(read(value, 'text').error.code, 'MISSING');
  }
  for (const [kind, value] of [['number', 'private'], ['number', NaN], ['boolean', 'F'],
    ['date', new Date(NaN)], ['strings', [1]], ['text', 42]]) {
    assert.deepEqual(read(value, kind), {
      ok: false, error: { code: 'INVALID_TYPE', message: 'Unexpected parameter type.' }
    });
  }
  const result = core.readParameter({ parameter() { throw Error('private'); } }, 'param', 'text');
  assert.deepEqual(result, core.failure(new Error()));
});
