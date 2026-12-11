import axios from 'axios';
import { performance } from 'node:perf_hooks';
import type { Prisma } from '../../generated/prisma/client.js';
import { MAX_RESPONSE_BYTES, TARGET } from './types.js';
import type { Observation, Payload } from './types.js';

// Avoid persisting deeply nested JSON that later consumers cannot safely inspect.
function boundedJson(value: unknown): boolean {
  const pending = [{ value, depth: 0 }];
  let nodes = 0;
  while (pending.length) {
    const item = pending.pop()!;
    if (++nodes > 10_000 || item.depth > 32) return false;
    if (item.value !== null && typeof item.value === 'object') {
      for (const child of Object.values(item.value))
        pending.push({ value: child, depth: item.depth + 1 });
    }
  }
  return true;
}

export async function collectHttp(payload: Payload): Promise<Observation> {
  if (Buffer.byteLength(JSON.stringify(payload)) > 8192) throw new Error('Payload too large');
  const requestedAt = new Date();
  const started = performance.now();
  const result: Observation = {
    requestedAt,
    completedAt: requestedAt,
    latencyMs: 0,
    requestPayload: payload,
    statusCode: null,
    success: false,
    bodyKind: 'empty',
    responseBody: null,
    contentType: null,
    responseBytes: null,
    bodyTruncated: false,
    errorCode: null,
    errorMessage: null,
  };
  try {
    const response = await axios.post<ArrayBuffer>(TARGET, payload, {
      timeout: 10_000,
      signal: AbortSignal.timeout(10_000),
      maxRedirects: 0,
      maxContentLength: MAX_RESPONSE_BYTES,
      maxBodyLength: 8192,
      responseType: 'arraybuffer',
      transformResponse: [(data: unknown) => data],
      validateStatus: () => true,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    });
    result.statusCode = response.status;
    result.success = response.status >= 200 && response.status < 300;
    const contentType = response.headers['content-type'];
    if (typeof contentType === 'string')
      result.contentType = contentType.replace(/[^\x20-\x7e]/g, '').slice(0, 128);
    const body = Buffer.from(response.data);
    if (body.length > MAX_RESPONSE_BYTES) {
      result.bodyTruncated = true;
      result.errorCode = 'RESPONSE_TOO_LARGE';
      result.errorMessage = 'Response exceeded the storage limit';
    } else {
      result.responseBytes = body.length;
      if (body.length) {
        const text = body.toString('utf8');
        result.bodyKind = 'text';
        result.responseBody = text;
        try {
          const json: unknown = JSON.parse(text);
          if (boundedJson(json)) {
            result.bodyKind = 'json';
            result.responseBody = json as Prisma.InputJsonValue | null;
          }
        } catch {
          // Non-JSON HTTP responses remain bounded text.
        }
      }
    }
    if (!result.success && !result.errorCode) {
      result.errorCode = 'HTTP_ERROR';
      result.errorMessage = 'Target returned a non-success HTTP status';
    }
  } catch (error) {
    const code = axios.isAxiosError(error) ? error.code : undefined;
    // Inspect only to classify; never persist provider exceptions or configuration.
    const oversized = axios.isAxiosError(error) && /maxContentLength/i.test(error.message);
    result.bodyTruncated = oversized;
    result.errorCode = oversized
      ? 'RESPONSE_TOO_LARGE'
      : ['ECONNABORTED', 'ETIMEDOUT', 'ERR_CANCELED'].includes(code ?? '')
        ? 'TIMEOUT'
        : 'NETWORK_ERROR';
    result.errorMessage = oversized
      ? 'Response exceeded the storage limit'
      : result.errorCode === 'TIMEOUT'
        ? 'Target did not complete within ten seconds'
        : 'Target request could not be completed';
  }
  result.latencyMs = Math.max(0, performance.now() - started);
  result.completedAt = new Date(Math.max(Date.now(), requestedAt.getTime()));
  return result;
}
