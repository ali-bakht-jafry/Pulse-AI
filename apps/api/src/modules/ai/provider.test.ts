import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createGroqProvider } from './provider.js';

const sdk = vi.hoisted(() => ({ construct: vi.fn(), create: vi.fn(), abort: vi.fn() }));
vi.mock('groq-sdk', () => ({
  default: class {
    chat = { completions: { create: sdk.create } };
    constructor(options: unknown) {
      sdk.construct(options);
    }
  },
}));
const input = { messages: [{ role: 'user' as const, content: 'Measured facts only' }] };
beforeEach(() => {
  vi.clearAllMocks();
});
describe('bounded official Groq SDK adapter', () => {
  it('disables hidden retries and sets deadline/output bounds', async () => {
    sdk.create.mockResolvedValue({
      choices: [{ finish_reason: 'stop', message: { content: 'facts' } }],
      usage: { prompt_tokens: 10, completion_tokens: 2 },
    });
    const result = await createGroqProvider('isolated-test-key', 'openai/gpt-oss-120b').complete({
      ...input,
      schema: { type: 'object' },
    });
    expect(sdk.construct).toHaveBeenCalledWith({
      apiKey: 'isolated-test-key',
      maxRetries: 0,
      timeout: 20_000,
    });
    expect(sdk.create).toHaveBeenCalledWith(
      expect.objectContaining({
        max_completion_tokens: 512,
        stream: false,
        reasoning_effort: 'low',
        response_format: expect.objectContaining({ type: 'json_schema' }),
      }),
      { signal: expect.any(AbortSignal) },
    );
    expect(result.tokens).toEqual({ input: 10, output: 2 });
  });
  it('rejects truncated, absent or oversized completions', async () => {
    const provider = createGroqProvider('test', 'model');
    for (const response of [
      { choices: [{ finish_reason: 'length', message: { content: 'partial' } }] },
      { choices: [{ finish_reason: 'stop', message: { content: '' } }] },
      { choices: [{ finish_reason: 'stop', message: { content: 'x'.repeat(16_001) } }] },
    ]) {
      sdk.create.mockResolvedValue(response);
      await expect(provider.complete(input)).rejects.toThrow();
    }
  });
  it('streams real deltas, captures terminal usage and closes the stream', async () => {
    sdk.create.mockResolvedValue({
      controller: { abort: sdk.abort },
      async *[Symbol.asyncIterator]() {
        yield { choices: [{ delta: { content: 'facts' }, finish_reason: null }] };
        yield {
          choices: [{ delta: {}, finish_reason: 'stop' }],
          x_groq: { usage: { prompt_tokens: 20, completion_tokens: 3 } },
        };
      },
    });
    const delta = vi.fn();
    expect(await createGroqProvider('test', 'model').stream(input, delta)).toMatchObject({
      text: 'facts',
      tokens: { input: 20, output: 3 },
    });
    expect(delta).toHaveBeenCalledWith('facts');
    expect(sdk.abort).toHaveBeenCalledOnce();
  });
  it('rejects incomplete streams and aborts after a consumer failure', async () => {
    sdk.create.mockResolvedValue({
      controller: { abort: sdk.abort },
      async *[Symbol.asyncIterator]() {
        yield { choices: [{ delta: { content: 'partial' }, finish_reason: null }] };
      },
    });
    await expect(createGroqProvider('test', 'model').stream(input, vi.fn())).rejects.toThrow(
      'Incomplete',
    );
    await expect(
      createGroqProvider('test', 'model').stream(input, () => {
        throw new Error('disconnected');
      }),
    ).rejects.toThrow('disconnected');
    expect(sdk.abort).toHaveBeenCalledTimes(2);
  });
});
