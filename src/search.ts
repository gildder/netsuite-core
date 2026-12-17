import { collectPages, type PageOptions, type UsageCheck } from './query';
import type { Result } from './result';

export interface SearchSource<Options, Row> {
  create(options: Options): {
    runPaged(options: { pageSize: number }): {
      readonly pageRanges: readonly { readonly index: number }[];
      fetch(options: { index: number }): { readonly data: readonly Row[] };
    };
  };
}

export interface SearchRequest<Options, Row, T> extends PageOptions {
  search: Options;
  map(row: Row): T;
}

export function createSearch<Options, Row>(source: SearchSource<Options, Row>, governance: UsageCheck) {
  function execute<T>(request: SearchRequest<Options, Row, T>): Result<T[]> {
    return collectPages(governance, request,
      pageSize => source.create(request.search).runPaged({ pageSize }),
      page => page.data, request.map);
  }
  return { execute };
}
