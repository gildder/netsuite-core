# netsuite-core contributor guide

## Scope and architecture

- Maintain a company-neutral TypeScript library for SuiteScript 2.1. No customer
  configuration, credentials, live account IDs, local paths or private work logs.
  Use English for code, tests, documentation and commits. Preserve the MIT license.
- Use Node 24 and npm. TypeScript is a development dependency. Do not introduce
  runtime npm dependencies or import NetSuite modules at library initialization.
  Inject native modules in factories; keep deployment and business rules in consumers.
- Keep strict TypeScript and ES2019. Edit src/, never .build/ or dist/. The build
  cleans generated files, compiles CommonJS and converts static sibling imports
  to anonymous AMD with SuiteScript headers via scripts/amd.cjs. Preserve relative
  dependencies and ship declarations. Consumers vendor dist/*.js together via SDF.
- src/index.ts is the public root. Preserve typed subpaths, exports and CORE_VERSION.
  When adding a module, update root exports, API inventory tests, docs and examples.
  Do not break public contracts outside a major release.

## Adapter contracts

- errors/result: return discriminated Result values for fallible operations.
  Expose only intentional CoreError details; sanitize unexpected exceptions.
  logger passes details through: never log secrets, payloads or personal identifiers.
- runtime/parameters/governance: read live values, preserve false and zero, validate
  without coercion. Threshold checks are inclusive and do not reserve usage.
- query/search: bind SuiteQL values, use deterministic unique ordering, validate
  pagination, check usage before fetches and return no partial data on failure.
- record/file: standard mode, zero-based sublists and explicit save. No implicit writes.
- http/cache/task: preserve HTTP status, use private cache scope and avoid automatic
  retries of operations with side effects. See docs/data.md, docs/records.md and
  docs/integrations.md for detailed contracts.

## Trunk-based development

Use short-lived branches from current main. One PR, one squash commit, one tag.
Never push directly to main. Do not create a long-lived develop or release branch.

| Branch | Increment | From 1.2.3 |
| --- | --- | --- |
| release/* | major (breaking changes) | 2.0.0 |
| feature/* | minor (compatible additions) | 1.3.0 |
| fix/*, hotfix/*, refactor/*, docs/*, chore/*, ci/* | patch | 1.2.4 |

1. Fetch origin/main and integrate its latest changes into your branch. Use a
   nonempty description after the slash. Other prefixes fail validation.
2. Run `npm ci` and `npm run release:prepare` from the project root. The command
   derives the version from origin/main and your branch, not the current working
   version. Commit package.json, package-lock.json and src/index.ts together.
   Repeat after updating from main. For forks, ensure origin/main matches upstream.
3. Add a failing regression test before a behavior change. Use native test doubles
   and tests/load.cjs to exercise the built AMD interface. Run `npm test` and
   `npm pack --dry-run`. Inspect package contents. Never claim sandbox validation
   based on mock tests. Update README.md for usage and CHANGELOG.md for changes.
4. Use Conventional Commits, no AI attribution. Open a PR to main. Keep the branch
   name stable and wait for the verify check. Squash merge only.

## Repository settings and delivery

Maintainers must enable Actions, allow squash merges only and protect main with
a ruleset requiring pull requests, the verify check and an up-to-date branch.
Disallow bypass, deletion and force pushes. Protect v* tags from update/deletion
but permit creation by the workflow. These are GitHub settings, not enforced by
this file. Bootstrap the workflow through a reviewed PR before requiring its check.

.github/workflows/trunk.yml validates the PR version, audits dependencies, builds,
tests and inspects the package. A main push must match exactly one merged PR and
one new single-parent commit. The release job creates vX.Y.Z at that exact SHA
and a GitHub Release. Only publish-npm may request an OIDC token. It publishes
the verified archive, not a rebuild. Never give PR tests write or OIDC access.

If PR metadata is delayed or an API request fails, inspect the run and re-run
the failed jobs for the original SHA. Never move a conflicting tag. Resolve stale
versions before merging. Review workflow or release-script changes carefully.
Follow [the release checklist](RELEASING.md). Never store npm tokens or deploy
to NetSuite in this workflow. Do not publish manually to bypass a failed check.
