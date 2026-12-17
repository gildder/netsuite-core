# netsuite-core

Typed utilities for SuiteScript 2.1. Use native NetSuite modules to query data,
work with records and files, and check governance without adding runtime npm
dependencies.

## Installation

From your SuiteCloud project root, run:

```sh
npm install netsuite-core
```

npm installs the library locally. NetSuite loads the JavaScript files as AMD
modules from the File Cabinet, not from `node_modules`.

## Quick start

1. Copy all `.js` files from `node_modules/netsuite-core/dist/` into
   `src/FileCabinet/SuiteScripts/MyProject/vendor/netsuite-core/`.
   Keep them together so their relative imports resolve.
2. Save the following scheduled script as
   `src/FileCabinet/SuiteScripts/MyProject/check.js`.
3. Include the script and vendor files in your SDF deployment. Configure a
   scheduled script record and deployment for `check.js`, then run it in a sandbox.

```js
/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */
define(['N/log', 'N/runtime', './vendor/netsuite-core/index'], (log, runtime, core) => {
  function execute() {
    const logger = core.createLogger(log, 'Example');
    const usage = core.createGovernance(runtime);

    logger.audit('started', {
      version: core.CORE_VERSION,
      context: core.createRuntime(runtime).context(),
      remaining: usage.remaining()
    });
  }

  return { execute };
});
```

Look for **[Example] started** in the execution log at the Audit level.
The script reports the deployed library version, execution context and remaining
usage units. It does not modify records.

## Deployment and upgrades

Change `MyProject` to your script folder. If you move the entry point, adjust
the relative path in `define` accordingly. When upgrading, refresh the entire
vendor folder from the installed package and redeploy it with your scripts.
Compare `core.CORE_VERSION` in the log with the version shown by
`npm ls netsuite-core`.

## TypeScript

The package includes declarations for the root and individual modules.
With Node16 module resolution, use type-only imports for local type checking:

```ts
import type { RuntimeSource } from 'netsuite-core/runtime';

export function executionContext(runtime: RuntimeSource): string {
  return runtime.executionContext;
}
```

Type imports do not load JavaScript. At runtime, use the AMD path shown above,
not a Node.js `require('netsuite-core')` call.

## API guide

Pass native modules such as `N/runtime` to the corresponding factory. This
also lets you supply test doubles outside NetSuite.

| Task | API |
| --- | --- |
| [Run SuiteQL and paged searches](docs/data.md) | `createQuery`, `createSearch` |
| [Edit records, sublists and files](docs/records.md) | `createRecord`, `createFile` |
| [Send HTTPS requests, cache values and submit tasks](docs/integrations.md) | `createHttp`, `createCache`, `createTask` |
| Inspect execution context and parameters | `createRuntime`, `runtimeInfo`, `readParameter` |
| Check remaining usage units | `createGovernance` |
| Log events and handle errors | `createLogger`, `CoreError`, `success`, `failure` |

### Parameters and error handling

For operations that return a `Result`, check `ok` before reading `data`.
For example, inside `execute` above, read a checkbox parameter without
confusing a valid `false` value with a missing setting:

```js
const flag = core.readParameter(core.createRuntime(runtime), 'custscript_flag', 'boolean');
if (!flag.ok) {
  logger.error('Invalid flag', { code: flag.error.code });
  return;
}
if (flag.data && usage.hasAtLeast(100)) {
  // Run the optional operation here.
}
```

`readParameter` accepts `text`, `number`, `boolean`, `strings` and `date` without
coercion. Missing or blank text returns `MISSING`; a type mismatch returns
`INVALID_TYPE`. Use `createRuntime(runtime).parameter(name)` for the raw value.

`hasAtLeast` includes the threshold. It does not reserve units or reschedule work.

## Security

- Pass user values as bound SuiteQL parameters rather than interpolating SQL.
- Keep credentials and account configuration out of deployed library files.
- Log only the fields you need. Logger details pass through unchanged.
  `failure` exposes the code and message of a `CoreError`, so use only public
  messages. Unexpected errors are reported as `UNEXPECTED`.

## Development

See [AGENTS.md](https://github.com/gildder/netsuite-core/blob/main/AGENTS.md) for branch names, release
rules and checks. On a short-lived branch, update from `origin/main` and run
`npm run release:prepare` before submitting a pull request.

From the library repository, use Node.js 24 and npm:

```sh
npm ci
npm test
npm pack --dry-run
```

The tests build and exercise the AMD modules locally. They do not validate
permissions or behavior in a live NetSuite account.

## Changelog

Maintainers: see the [release checklist](https://github.com/gildder/netsuite-core/blob/main/RELEASING.md)
for automated npm publishing, verification and recovery.

See the [release history](CHANGELOG.md).

## License

[MIT](LICENSE).
