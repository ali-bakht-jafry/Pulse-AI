import { describe, expect, it } from 'vitest';
import { extractFeatures, payloadFallback } from './features.js';
const record = (responseBody: unknown, bodyKind = 'json') => ({
  responseBody,
  bodyKind,
  requestPayload: { sample: 1 },
  bodyTruncated: false,
  responseBytes: null,
  contentType: null,
});
describe('bounded deterministic response structure extraction', () => {
  it('categorizes objects, arrays, primitives, non-JSON and empty responses', () => {
    expect(extractFeatures(record({ json: { sample: 1 } }))).toMatchObject({
      category: 'json-object',
      echoMatches: true,
      bytes: null,
    });
    expect(extractFeatures(record({ json: { sample: 2 } })).echoMatches).toBe(false);
    expect(extractFeatures(record({ other: 1 })).echoMatches).toBeNull();
    expect(extractFeatures(record([])).category).toBe('json-array');
    expect(extractFeatures(record(null)).category).toBe('json-value');
    expect(extractFeatures(record('hello', 'text')).category).toBe('text');
    expect(extractFeatures(record(null, 'empty')).category).toBe('empty');
  });
  it('caps field labels and never includes values or header values', () => {
    const value = {
      ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['field' + i, 'PRIVATE-VALUE'])),
      ['bad<script>']: 1,
    };
    const feature = extractFeatures(record(value));
    expect(feature.fields.length).toBeLessThanOrEqual(20);
    expect(JSON.stringify(feature)).not.toContain('PRIVATE-VALUE');
    expect(JSON.stringify(feature)).not.toContain('<script>');
    expect(
      extractFeatures({ ...record({ json: { sample: 1 } }), bodyTruncated: true }).echoMatches,
    ).toBeNull();
  });
  it('bounds deep and broad objects without unsafe recursive echo comparison', () => {
    let body: unknown = { json: { sample: 1 } };
    for (let i = 0; i < 100; i++) body = { json: body };
    expect(extractFeatures(record(body))).toMatchObject({
      analysisLimited: true,
      echoMatches: null,
    });
    expect(extractFeatures(record(Array.from({ length: 5000 }, () => 1))).analysisLimited).toBe(
      true,
    );
  });
  it('distinguishes JSON null from no body and sanitizes duplicate or prototype field labels', () => {
    const body = JSON.parse('{"__proto__":1,"x!":1,"x?":2}');
    expect(extractFeatures(record(body)).fields).toEqual(['__proto__', 'x_']);
    expect(extractFeatures(record(null, 'json')).category).not.toBe(
      extractFeatures(record(null, 'empty')).category,
    );
  });
  it('reports a true empty range without invented patterns', () => {
    expect(payloadFallback({ sampled: 0 } as Parameters<typeof payloadFallback>[0])).toContain(
      'No response payloads',
    );
  });
});
