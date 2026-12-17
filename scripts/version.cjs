const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

function nextVersion(base, branch) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(base)) {
    throw new Error('Expected a stable major.minor.patch version');
  }
  const match = /^(feature|release|hotfix|fix|refactor|docs|chore|ci)\/.+$/.exec(branch);
  if (!match) throw new Error('Unsupported branch; see AGENTS.md');
  const [major, minor, patch] = base.split('.').map(BigInt);
  if (match[1] === 'release') return [major + 1n, 0, 0].join('.');
  if (match[1] === 'feature') return [major, minor + 1n, 0].join('.');
  return [major, minor, patch + 1n].join('.');
}

function checkVersion(base, branch, actual) {
  const expected = nextVersion(base, branch);
  if (actual !== expected) {
    throw new Error('Expected ' + expected + '; update from main and run npm run release:prepare');
  }
  return expected;
}

function releaseTag(parents, base, branch, actual) {
  if (parents.length !== 1) throw new Error('Use squash merging only');
  return 'v' + checkVersion(base, branch, actual);
}

function prepare(version) {
  const manifest = require('../package.json');
  const lock = require('../package-lock.json');
  const entry = fs.readFileSync('src/index.ts', 'utf8');
  const declaration = "export const CORE_VERSION = '" + manifest.version + "';";
  if (!entry.includes(declaration)) throw new Error('CORE_VERSION does not match package.json');
  manifest.version = lock.version = lock.packages[''].version = version;
  fs.writeFileSync('package.json', JSON.stringify(manifest, null, 2) + '\n');
  fs.writeFileSync('package-lock.json', JSON.stringify(lock, null, 2) + '\n');
  fs.writeFileSync('src/index.ts', entry.replace(declaration, "export const CORE_VERSION = '" + version + "';"));
  console.log('Prepared ' + version);
}

if (require.main === module) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const versionAt = ref => JSON.parse(git('show', ref + ':package.json')).version;
  const mode = process.argv[2];
  if (mode === 'prepare') {
    prepare(nextVersion(versionAt('refs/remotes/origin/main'), git('branch', '--show-current')));
  } else if (mode === 'check') {
    checkVersion(versionAt(process.env.BASE_SHA), process.env.BRANCH, versionAt('HEAD'));
  } else if (mode === 'tag') {
    const parents = git('show', '-s', '--format=%P', 'HEAD').split(' ').filter(Boolean);
    console.log(releaseTag(parents, versionAt('HEAD^'), process.env.BRANCH, versionAt('HEAD')));
  } else {
    throw new Error('Expected prepare, check or tag');
  }
}

module.exports = { nextVersion, checkVersion, releaseTag };
