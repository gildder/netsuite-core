const fs = require('node:fs');
const cache = new Map();
function load(name) {
  if (!cache.has(name)) {
    const source = fs.readFileSync('dist/' + name + '.js', 'utf8');
    new Function('define', source)((deps, factory) => {
      cache.set(name, factory(...deps.map(load)));
    });
  }
  return cache.get(name);
}
module.exports = { load };
