# Changelog

All notable changes to `netsuite-core` are recorded here. This repository keeps a cumulative package; milestone numbers describe when capabilities were added, not separate npm packages.

## 1.0.3

- Extend npm processing verification to five minutes of waits, including a final read.
- Update GitHub Actions to Node.js 24-based releases.

## 1.0.2

- Verify the package archive and publish stable main releases through npm trusted publishing.

## 1.0.1

- Add branch-based version preparation, pull request checks and GitHub releases for squash merges to main.

## 1.0.0

- Declare the public API stable for the 1.x line and expose `CORE_VERSION` from the root module.
- Include typed exports for every module and ship generated AMD artifacts, declarations, docs, and this changelog in the package tarball.
- Local tests do not cover all live NetSuite behavior. Verify your scripts in a sandbox before deploying to production.

## 0.9.0 — release readiness

- Verify versioned exports, subpath declarations, package contents, AMD metadata, and installation in sibling consumer projects.
- Keep SuiteScript dependencies injected so core adapters remain testable outside NetSuite.

## 0.8.0 — File Cabinet documents

- Add file create/load adapters with explicit save behavior.

## 0.7.0 — background tasks

- Add scheduled and Map/Reduce task submission and status adapters.

## 0.6.0 — integrations

- Add HTTPS and private cache adapters with governance checks and safe failures.

## 0.5.0 — records

- Add standard-mode record operations, typed field values, and sublist access.

## 0.4.0 — search

- Add native search filters, columns, and mapped results.

## 0.3.0 — SuiteQL

- Add bound query parameters, pagination, row mapping, and governance checks.

## 0.2.0 — runtime helpers

- Add governance, runtime metadata, and typed script parameter readers.

## 0.1.0 — foundation

- Add structured logging, safe errors, and Result values for SuiteScript 2.1.
