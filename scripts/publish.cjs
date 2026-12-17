const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { setTimeout: wait } = require('node:timers/promises');

const registry = 'https://registry.npmjs.org/';
const repository = 'git+https://github.com/gildder/netsuite-core.git';
const pathRule = /^package\/(?:LICENSE|README\.md|CHANGELOG\.md|package\.json|docs\/[\w-]+\.md|dist\/[\w-]+\.(?:js|d\.ts))$/;
const sensitive = /-----BEGIN [\w ]*PRIVATE KEY-----|(?:npm_|gh[pousr]_|github_pat_)[a-z0-9_]{20,}|_authToken\s*=|AKIA[A-Z0-9]{16}|(?:password|api[_-]?key|secret)\s*[:=]\s*["'][^"']{8,}|[A-Z]:\\Users\\|\/Users\/[^/]+\/|\b\d{5,}[_-]SB\d+\b/i;

function scan(path, text, terms) {
  const normalize = value => value.toLowerCase().replace(/[\s._-]+/g, '');
  const data = normalize(path + ':' + text);
  if (!pathRule.test(path) || sensitive.test(text) || terms.some(term => data.includes(normalize(term)))) {
    throw new Error('Unsafe package entry');
  }
}

function inspect(m, tag) {
  if (m.name !== 'netsuite-core' || !/^v\d+\.\d+\.\d+$/.test(tag) || tag !== 'v' + m.version ||
      m.repository?.url !== repository || m.publishConfig?.registry !== registry ||
      m.publishConfig.access !== 'public' || m.license !== 'MIT' || m.private) {
    throw new Error('Unexpected package metadata or release tag');
  }
}

function checkArchive(file, tag, terms) {
  const tar = (...args) => execFileSync('tar', args);
  const entries = tar('-tzf', file).toString().trim().split(/\r?\n/);
  const expected = new Set(['package.json', 'README.md', 'LICENSE', 'CHANGELOG.md',
    ...['dist', 'docs'].flatMap(dir => fs.readdirSync(dir).map(name => dir + '/' + name))]);
  for (const path of entries) {
    const local = path.slice('package/'.length);
    if (!pathRule.test(path) || !expected.delete(local)) throw new Error('Unexpected archive entry');
    const bytes = tar('-xOzf', file, path);
    scan(path, bytes.toString(), terms);
    if (local === 'package.json') inspect(JSON.parse(bytes), tag);
    else if (!bytes.equals(fs.readFileSync(local))) throw new Error('Archive differs from tested files');
  }
  if (expected.size) throw new Error('Incomplete archive');
}

async function readVersion(version, request = fetch) {
  const response = await request(registry + 'netsuite-core/' + version, {
    signal: AbortSignal.timeout(15000), cache: 'no-store'
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('npm registry HTTP ' + response.status);
  const data = await response.json();
  if (data.name !== 'netsuite-core' || data.version !== version || !data.dist?.integrity) {
    throw new Error('Unexpected registry response');
  }
  return data.dist.integrity;
}

async function publish(integrity, read, send, pause = wait) {
  let current = await read();
  if (current === null) {
    await send();
    for (let i = 0; i <= 30; i++) {
      current = await read();
      if (current !== null) break;
      if (i < 30) await pause(10000);
    }
  }
  if (current === null) throw new Error('Published package not visible yet; retry this job');
  if (current !== integrity) throw new Error('Registry integrity mismatch');
}

async function main() {
  const { TAG, EXPECTED_INTEGRITY, PRIVATE_TERMS, GITHUB_OUTPUT, GITHUB_REF, GITHUB_EVENT_NAME } = process.env;
  if (!/^v\d+\.\d+\.\d+$/.test(TAG)) throw new Error('Expected a stable tag');
  const version = TAG.slice(1);
  const file = './netsuite-core-' + version + '.tgz';
  const integrity = 'sha512-' + createHash('sha512').update(fs.readFileSync(file)).digest('base64');
  if (process.argv[2] === 'check') {
    const terms = (PRIVATE_TERMS || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (GITHUB_EVENT_NAME === 'push' && !terms.length) throw new Error('Configure PRIVATE_TERMS first');
    checkArchive(file, TAG, terms);
    if (GITHUB_OUTPUT) fs.appendFileSync(GITHUB_OUTPUT, 'integrity=' + integrity + '\n');
    console.log('Verified archive for ' + TAG);
    return;
  }
  if (process.argv[2] !== 'publish' || GITHUB_REF !== 'refs/heads/main' || GITHUB_EVENT_NAME !== 'push' ||
      !process.env.ACTIONS_ID_TOKEN_REQUEST_URL || integrity !== EXPECTED_INTEGRITY) {
    throw new Error('Missing release identity or invalid archive digest');
  }
  await publish(integrity, () => readVersion(version), () => {
    execFileSync('npm', ['publish', file, '--ignore-scripts', '--access=public', '--registry=' + registry],
      { stdio: 'inherit' });
  });
  console.log('Registry integrity verified for ' + TAG);
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { scan, inspect, publish, readVersion };
