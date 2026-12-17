const fs = require('node:fs');
const path = require('node:path');

for (const output of ['.build', 'dist']) {
  const root = path.resolve(__dirname, '..');
  const target = path.resolve(root, output);
  if (path.dirname(target) !== root) throw new Error('Refusing to clean outside the project root');
  fs.rmSync(target, { recursive: true, force: true });
}
