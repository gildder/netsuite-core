import { CoreError } from './errors';
import type { createGovernance } from './governance';
import { failure, success, type Result } from './result';

export type UsageCheck = Pick<ReturnType<typeof createGovernance>, 'hasAtLeast'>;
export type QueryRow = Readonly<Record<string, unknown>>;
export type QueryParameter = string | number | boolean;

export interface PageOptions {
  pageSize?: number;
  minimumUsage?: number;
}

interface NativePages<Page> {
  readonly pageRanges: readonly { readonly index: number }[];
  fetch(options: { index: number }): Page;
}

export interface QuerySource {
  runSuiteQLPaged(options: {
    query: string;
    params?: readonly QueryParameter[];
    pageSize: number;
  }): NativePages<{ readonly data: { asMappedResults(): QueryRow[] } }>;
}

export interface QueryRequest<T> extends PageOptions {
  query: string;
  params?: readonly QueryParameter[];
  map(row: QueryRow): T;
}

/** @internal Shared traversal; the root API exposes only the source-specific factories. */
export function collectPages<Page, Row, T>(
  governance: UsageCheck, options: PageOptions,
  open: (pageSize: number) => NativePages<Page>,
  rows: (page: Page) => readonly Row[], map: (row: Row) => T
): Result<T[]> {
  const { pageSize = 1000, minimumUsage = 10 } = options;
  try {
    if (!Number.isInteger(pageSize) || pageSize < 5 || pageSize > 1000 ||
        !Number.isSafeInteger(minimumUsage) || minimumUsage < 0) {
      throw new CoreError('INVALID_OPTIONS', 'Invalid page size or minimum usage.');
    }
    const checkUsage = () => {
      if (!governance.hasAtLeast(minimumUsage)) {
        throw new CoreError('LOW_GOVERNANCE', 'Insufficient remaining usage.');
      }
    };
    checkUsage();
    const pages = open(pageSize);
    const data: T[] = [];
    for (const { index } of pages.pageRanges) {
      checkUsage();
      for (const row of rows(pages.fetch({ index }))) data.push(map(row));
    }
    return success(data);
  } catch (error) {
    return failure(error);
  }
}

export function createQuery(source: QuerySource, governance: UsageCheck) {
  function execute<T>(request: QueryRequest<T>): Result<T[]> {
    return collectPages(governance, request,
      pageSize => source.runSuiteQLPaged({ query: request.query, params: request.params, pageSize }),
      page => page.data.asMappedResults(), request.map);
  }
  return { execute };
}
