const test = require('node:test');
const assert = require('node:assert/strict');
const { scan, inspect, publish, readVersion } = require('../scripts/publish.cjs');

test('reject unexpected files, credentials and private terms without printing values', () => {
  scan('package/docs/data.md', 'public guide', []);
  for (const [file, text] of [['.env', ''], ['dist/../secret.js', ''], ['README.md', 'npm_' + 'x'.repeat(36)],
    ['LICENSE', 'Example-Customer'], ['docs/test.md', '-----BEGIN PRIVATE KEY-----']]) {
    assert.throws(() => scan('package/' + file, text, ['Example Customer']), /Unsafe package entry$/);
  }
});

test('require matching package name, version and GitHub repository', () => {
  const m = require('../package.json');
  inspect(m, 'v' + m.version);
  for (const change of [{ name: 'other' }, { version: 'bad' }, { repository: {} }, { publishConfig: {} }]) {
    assert.throws(() => inspect({ ...m, ...change }, 'v' + m.version));
  }
});

test('only registry 404 means absent; errors block publishing', async () => {
  assert.equal(await readVersion('1.2.3', async () => ({ status: 404 })), null);
  await assert.rejects(readVersion('1.2.3', async () => ({ status: 503 })), /503/);
  await assert.rejects(readVersion('1.2.3', async () => ({
    ok: true, status: 200,
    json: async () => ({ name: 'other', version: '1.2.3', dist: { integrity: 'same' } })
  })), /Unexpected registry/);
  let uploads = 0;
  await assert.rejects(publish('same', async () => { throw new Error('offline'); },
    () => uploads++), /offline/);
  assert.equal(uploads, 0);
});

test('publish once, verify eventual visibility and skip an identical retry', async () => {
  let calls = 0;
  const versions = [null, null, 'same', 'same'];
  const run = () => publish('same', async () => versions.shift(), () => calls++, async () => {});
  await run();
  await run();
  assert.equal(calls, 1);
  assert.equal(versions.length, 0);
});

test('reject collisions before and after publication and bound verification retries', async () => {
  let calls = 0;
  for (const sequence of [['different'], [null, 'different']]) {
    await assert.rejects(publish('same', async () => sequence.shift() ?? null,
      () => calls++, async () => {}), /integrity|not visible/);
  }
  assert.equal(calls, 1);
  const counts = { uploads: 0, reads: 0, waits: 0, delay: 0 };
  await assert.rejects(publish('same', async () => { counts.reads++; return null; },
    () => counts.uploads++, async ms => { counts.waits++; counts.delay += ms; }), /not visible/);
  assert.deepEqual(counts, { uploads: 1, reads: 32, waits: 30, delay: 300000 });
});

test('processing can last beyond forty seconds and succeed at the final boundary', async () => {
  for (const visibleAt of [60000, 300000]) {
    let uploads = 0, elapsed = 0, reads = 0;
    await publish('same', async () => { reads++; return elapsed >= visibleAt ? 'same' : null; },
      () => uploads++, async ms => { elapsed += ms; });
    assert.equal(uploads, 1);
    assert.equal(elapsed, visibleAt);
    assert.equal(reads, visibleAt / 10000 + 2);
  }
});
