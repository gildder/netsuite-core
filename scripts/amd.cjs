const fs = require('node:fs');

// Only relative imports between these entry points belong in the core.
const entries = ['errors', 'logger', 'result', 'runtime', 'governance', 'parameters',
  'query', 'search', 'record', 'file', 'http', 'cache', 'task', 'index'];
for (const entry of entries) {
  const source = fs.readFileSync('.build/' + entry + '.js', 'utf8');
  const dependencies = [];
  const body = source.replace(/\brequire\("([^"]+)"\)/g, (_, path) => {
    if (!entries.some(name => path === './' + name)) {
      throw new Error('Unexpected runtime dependency: ' + path);
    }
    if (!dependencies.includes(path)) dependencies.push(path);
    return 'dependency' + dependencies.indexOf(path);
  });
  if (/\brequire\s*\(|\bmodule\./.test(body)) throw new Error('Unsupported CommonJS in ' + entry);
  const params = dependencies.map((_, i) => 'dependency' + i);
  fs.writeFileSync('dist/' + entry + '.js', [
    '/**',
    ' * @NApiVersion 2.1',
    ' */',
    'define(' + JSON.stringify(dependencies) + ', function (' + params.join(', ') + ') {',
    '  "use strict";',
    '  const exports = {};',
    body,
    '  return exports;',
    '});',
    ''
  ].join('\n'));
}
