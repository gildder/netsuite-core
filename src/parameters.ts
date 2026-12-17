import { CoreError } from './errors';
import { failure, success, type Result } from './result';
import type { createRuntime } from './runtime';

export interface ParameterTypes {
  text: string;
  number: number;
  boolean: boolean;
  strings: string[];
  date: Date;
}

function matches<K extends keyof ParameterTypes>(
  value: unknown, kind: K
): value is ParameterTypes[K] {
  switch (kind) {
    case 'text': return typeof value === 'string';
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'boolean': return typeof value === 'boolean';
    case 'strings': return Array.isArray(value) && value.every(item => typeof item === 'string');
    case 'date': return value instanceof Date && Number.isFinite(value.getTime());
    default: return false;
  }
}

export function readParameter<K extends keyof ParameterTypes>(
  runtime: Pick<ReturnType<typeof createRuntime>, 'parameter'>,
  name: string,
  kind: K
): Result<ParameterTypes[K]> {
  try {
    const value = runtime.parameter(name);
    if (value == null || (typeof value === 'string' && !value.trim())) {
      return failure(new CoreError('MISSING', 'Parameter is required.'));
    }
    if (!matches(value, kind)) {
      return failure(new CoreError('INVALID_TYPE', 'Unexpected parameter type.'));
    }
    return success(value);
  } catch (error) {
    return failure(error);
  }
}
