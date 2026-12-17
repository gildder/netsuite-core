# npm release checklist

Every accepted branch prefix releases a stable version, including documentation
and CI changes. A GitHub Release alone does **not** confirm npm publication.

## One-time setup — before merging the automation PR

- [ ] Check npm ownership of `netsuite-core`, enable 2FA and compare the latest
  public version with the proposed version. Resolve any conflict before merging.
- [ ] In GitHub, verify the main ruleset: PR required, squash only, strict
  `verify`, no bypass, force pushes or deletion. Protect existing v* tags from
  updates and deletion without preventing creation.
- [ ] Create the GitHub environment `npm-production`. Allow deployments from
  the **branch** `main` only, not tags. No required reviewers for hands-off releases.
- [ ] Add the GitHub Actions **repository secret** `PRIVATE_TERMS`: one internal
  name or identifier per line, no tokens. Never commit the list. Only the main
  archive check receives it; a missing list stops the release before tagging.
- [ ] On npmjs.com, open the package settings and add a GitHub Actions trusted
  publisher: owner `gildder`, repository `netsuite-core`, workflow `trunk.yml`,
  environment `npm-production`. Allow direct `npm publish`, not just staging.
  Do not grant separate dist-tag management. No NPM_TOKEN or NODE_AUTH_TOKEN.
- [ ] Review changes to workflow and publication code. Use GitHub-hosted runners,
  Node.js 24 and npm >= 11.5.1. Only the final job has `id-token: write`.
- [ ] Confirm package name, MIT license, repository URL, homepage, issues URL,
  public access and registry. See [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/).

## Each PR and release

- [ ] Update from origin/main. Run `npm run release:prepare` and review the
  version in package.json, both lockfile entries and CORE_VERSION. Review CHANGELOG.md.
- [ ] Check the branch increment, clean install, online audit, build and tests.
  PRs may inspect the tarball but must not create tags, publish or receive secrets.
- [ ] Review the archive allowlist, required files, credential patterns and private
  references. Pattern checks are not a substitute for reviewing the diff.
- [ ] Squash merge. Confirm the main run validated the merged PR, checked the
  archive against tested files, recorded its SHA-512 and uploaded that exact file.
- [ ] Verify that the tag matches the merge SHA and GitHub Release. Confirm the
  downstream job verified the digest, published without lifecycle scripts via OIDC
  and compared the registry's dist.integrity with the original digest.
- [ ] Check `npm view netsuite-core version dist-tags --registry=https://registry.npmjs.org/`,
  the npm provenance link and a clean consumer installation before announcing.
- [ ] After the first successful OIDC release, review npm token restrictions and
  revoke obsolete publishing credentials only with explicit maintainer approval.

## Troubleshooting

- A missing or rejected credential, missing private terms, registry error or audit
  finding requires investigation. Do not disable checks or add an npm token.
- For an interrupted publish, re-run failed jobs on the original run. Only an
  exact-version HTTP 404 permits a publish attempt. Identical registry integrity
  means success without another upload. A different digest is a hard stop.
- If registry visibility lags, wait and re-run the failed job.
  The job allows up to 30 ten-second waits and checks once more after the final
  wait (five minutes of delays, plus registry request time). It never retries
  the upload within that verification loop; registry errors still fail closed.
  The job timeout is 20 minutes to accommodate slow registry responses.
  Do not move a tag, overwrite a version or force an older version to latest.
  If the uploaded artifact
  expired, investigate and compare hashes before re-running the full workflow.
- A release does not deploy SuiteScript to a NetSuite account.
