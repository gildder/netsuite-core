import { CoreError } from './errors';
import { failure, Result, success } from './result';
import type { createGovernance } from './governance';

export interface HttpRequest {
  method: 'DELETE' | 'GET' | 'HEAD' | 'PATCH' | 'POST' | 'PUT';
  url: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface HttpResponse {
  code: number;
  headers: object;
  body: string;
}

export interface HttpsSource {
  request(options: HttpRequest): HttpResponse;
}

export function createHttp(source: HttpsSource, governance?: Pick<ReturnType<typeof createGovernance>, 'hasAtLeast'>) {
  function request(options: HttpRequest): Result<HttpResponse> {
    try {
      if (governance && !governance.hasAtLeast(10)) {
        return failure(new CoreError('LOW_GOVERNANCE', 'Insufficient usage for HTTPS request.'));
      }
      const { code, headers, body } = source.request(options);
      return success({ code, headers, body });
    } catch {
      return failure(new CoreError('HTTPS_REQUEST_FAILED', 'HTTPS request failed.'));
    }
  }
  return { request };
}
