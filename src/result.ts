import { CoreError } from './errors';

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

export function success<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function failure(cause: unknown): Result<never> {
  const { code, message } = cause instanceof CoreError
    ? cause
    : new CoreError('UNEXPECTED', 'Unexpected error');
  return { ok: false, error: { code, message } };
}
