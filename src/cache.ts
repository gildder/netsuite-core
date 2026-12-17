import { CoreError } from './errors';
import { failure, Result, success } from './result';

interface CacheHandle {
  get(options: { key: string }): string | null;
  put(options: { key: string; value: string; ttl?: number }): void;
  remove(options: { key: string }): void;
}

export interface CacheSource {
  getCache(options: { name: string }): CacheHandle;
}

export function createCache(source: CacheSource, name: string) {
  function access<T>(operation: (handle: CacheHandle) => T): Result<T> {
    try {
      return success(operation(source.getCache({ name })));
    } catch {
      return failure(new CoreError('CACHE_FAILED', 'Cache operation failed.'));
    }
  }
  return {
    get: (key: string) => access(cache => cache.get({ key })),
    put: (key: string, value: string, ttl?: number) => access(cache => {
      cache.put(ttl === undefined ? { key, value } : { key, value, ttl });
    }),
    remove: (key: string) => access(cache => { cache.remove({ key }); })
  };
}
