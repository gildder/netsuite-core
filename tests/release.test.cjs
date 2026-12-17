const test = require('node:test');
const assert = require('node:assert/strict');
const { nextVersion, checkVersion, releaseTag } = require('../scripts/version.cjs');

for (const [prefix, expected] of Object.entries({
  feature: '1.3.0', release: '2.0.0', hotfix: '1.2.4', fix: '1.2.4',
  docs: '1.2.4', refactor: '1.2.4', chore: '1.2.4', ci: '1.2.4'
})) {
  test(prefix + ' increments the correct version component', () => {
    assert.equal(nextVersion('1.2.3', prefix + '/example'), expected);
  });
}

test('reject unsupported branches, stale versions and malformed versions', () => {
  for (const branch of ['main', 'feature/', 'unknown/x', 'release-candidate/x']) {
    assert.throws(() => nextVersion('1.2.3', branch));
  }
  assert.throws(() => nextVersion('1.2.3-beta', 'fix/x'));
  assert.throws(() => checkVersion('1.2.3', 'fix/x', '1.2.3'));
});

test('release only a single-parent merge with the expected version', () => {
  assert.equal(releaseTag(['base'], '1.2.3', 'feature/x', '1.3.0'), 'v1.3.0');
  assert.throws(() => releaseTag(['base', 'other'], '1.2.3', 'feature/x', '1.3.0'));
  assert.throws(() => releaseTag(['base'], '1.2.3', 'feature/x', '1.2.4'));
});
