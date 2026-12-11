import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { collectHttp } from './http.js';
import { createPayload } from './payload.js';
import { MAX_RESPONSE_BYTES, TARGET } from './types.js';

vi.mock('axios', () => ({
  default: {
    post: vi.fn(),
    isAxiosError: (e: unknown) => !!e && typeof e === 'object' && 'isAxiosError' in e,
  },
}));
const post = vi.mocked(axios.post);
function respond(body: string, status = 200, headers: Record<string, string> = {}) {
  post.mockResolvedValue({ status, data: Buffer.from(body), headers });
}
beforeEach(() => vi.resetAllMocks());
describe('bounded HTTP collection', () => {
  it('creates fresh, small random JSON', () => {
    const a = createPayload();
    const b = createPayload();
    expect(a.id).not.toBe(b.id);
    expect(a.sample).toBeGreaterThanOrEqual(0);
    expect(a.sample).toBeLessThan(1_000_000);
    expect(Number.isNaN(Date.parse(a.timestamp))).toBe(false);
    expect(Buffer.byteLength(JSON.stringify(a))).toBeLessThan(8192);
  });
  it('posts only to the fixed target with timeout, total deadline, size caps and no redirects', async () => {
    respond('{"echo":true}', 201, { 'content-type': 'application/json\r\n' + 'x'.repeat(150) });
    const payload = createPayload();
    const result = await collectHttp(payload);
    const [, sent, config] = post.mock.calls[0]!;
    expect(post.mock.calls[0]![0]).toBe(TARGET);
    expect(sent).toBe(payload);
    expect(config).toMatchObject({
      timeout: 10_000,
      maxRedirects: 0,
      maxContentLength: MAX_RESPONSE_BYTES,
      maxBodyLength: 8192,
      responseType: 'arraybuffer',
    });
    expect(config?.signal).toBeInstanceOf(AbortSignal);
    expect(config?.validateStatus?.(500)).toBe(true);
    expect(config?.transformResponse).toBeDefined();
    const transform = config?.transformResponse as ((value: unknown) => unknown)[];
    expect(transform[0]?.('raw')).toBe('raw');
    expect(result).toMatchObject({
      success: true,
      statusCode: 201,
      bodyKind: 'json',
      responseBody: { echo: true },
      responseBytes: 13,
      errorCode: null,
    });
    expect(result.contentType).toHaveLength(128);
    expect(result.contentType).not.toContain('\r');
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(result.completedAt.getTime()).toBeGreaterThanOrEqual(result.requestedAt.getTime());
  });
  it.each([300, 404, 500])(
    'persists HTTP %s as a measured failure without retry',
    async (status) => {
      respond('upstream failure', status);
      expect(await collectHttp(createPayload())).toMatchObject({
        statusCode: status,
        success: false,
        errorCode: 'HTTP_ERROR',
        bodyKind: 'text',
        responseBody: 'upstream failure',
      });
      expect(post).toHaveBeenCalledTimes(1);
    },
  );
  it.each(['ECONNABORTED', 'ETIMEDOUT', 'ERR_CANCELED', 'ENOTFOUND', 'ECONNRESET'])(
    'stores safe %s error without secrets',
    async (code) => {
      post.mockRejectedValue({
        isAxiosError: true,
        code,
        message: 'secret-password',
        config: { headers: { authorization: 'secret-password' } },
      });
      const result = await collectHttp(createPayload());
      expect(result.errorCode).toBe(
        ['ENOTFOUND', 'ECONNRESET'].includes(code) ? 'NETWORK_ERROR' : 'TIMEOUT',
      );
      expect(result).toMatchObject({
        statusCode: null,
        bodyKind: 'empty',
        responseBody: null,
        responseBytes: null,
        success: false,
      });
      expect(JSON.stringify(result)).not.toContain('secret-password');
    },
  );
  it('handles an unexpected transport exception safely', async () => {
    post.mockRejectedValue(new Error('private configuration'));
    expect(await collectHttp(createPayload())).toMatchObject({ errorCode: 'NETWORK_ERROR' });
  });
  it('records the adapter response limit without inventing its status or size', async () => {
    post.mockRejectedValue({
      isAxiosError: true,
      code: 'ERR_BAD_RESPONSE',
      message: 'maxContentLength size exceeded',
    });
    expect(await collectHttp(createPayload())).toMatchObject({
      errorCode: 'RESPONSE_TOO_LARGE',
      bodyTruncated: true,
      responseBytes: null,
      statusCode: null,
    });
  });
  it('guards oversize returned buffers even if an adapter bypasses the cap', async () => {
    respond('a'.repeat(MAX_RESPONSE_BYTES + 1));
    expect(await collectHttp(createPayload())).toMatchObject({
      statusCode: 200,
      success: true,
      bodyTruncated: true,
      errorCode: 'RESPONSE_TOO_LARGE',
      responseBody: null,
      responseBytes: null,
    });
  });
  it.each([
    ['', 'empty', null],
    ['null', 'json', null],
    ['"hello"', 'json', 'hello'],
    ['not json', 'text', 'not json'],
  ])('distinguishes %j body', async (body, bodyKind, responseBody) => {
    respond(body as string);
    expect(await collectHttp(createPayload())).toMatchObject({ bodyKind, responseBody });
  });
  it('stores excessively deep or wide JSON as bounded text', async () => {
    for (const body of [
      '['.repeat(35) + '0' + ']'.repeat(35),
      JSON.stringify(Array(10_001).fill(0)),
    ]) {
      respond(body);
      expect(await collectHttp(createPayload())).toMatchObject({
        bodyKind: 'text',
        responseBody: body,
      });
    }
  });
  it('rejects oversized outbound JSON before any request', async () => {
    await expect(collectHttp({ ...createPayload(), tags: ['x'.repeat(8192)] })).rejects.toThrow(
      'Payload too large',
    );
    expect(post).not.toHaveBeenCalled();
  });
});
