import { describe, expect, it, vi } from 'vitest';
import { askAssistant } from './insights-api';

const facts = {
  operation: 'statistics',
  range: { from: '2026-12-10T00:00:00.000Z', to: '2026-12-11T00:00:00.000Z', timezone: 'UTC' },
  total: 1,
  values: { total: 1 },
};
function response(text: string) {
  const bytes = new TextEncoder().encode(text);
  return new Response(
    new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
        controller.close();
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
}
describe('assistant SSE client', () => {
  it('handles split UTF8 frames and replaces partial text with validated completion', async () => {
    const answer = {
      answer: 'Measured facts',
      mode: 'fallback',
      reason: 'unconfigured',
      facts,
      callIds: [],
    };
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          response(
            `event: context\ndata: ${JSON.stringify({ facts })}\n\nevent: delta\ndata: ${JSON.stringify({ text: '漢字' })}\n\nevent: complete\ndata: ${JSON.stringify(answer)}\n\n`,
          ),
        ),
    );
    const delta = vi.fn(),
      context = vi.fn();
    expect(
      await askAssistant('status', 'UTC', new AbortController().signal, delta, context),
    ).toEqual(answer);
    expect(delta).toHaveBeenCalledWith('漢字');
    expect(context).toHaveBeenCalledWith(facts);
  });
  it('never treats an incomplete or failed stream as a final answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(response('event: delta\ndata: {"text":"partial"}\n\n')),
    );
    await expect(
      askAssistant('status', 'UTC', new AbortController().signal, vi.fn(), vi.fn()),
    ).rejects.toThrow('interrupted');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('limit', { status: 429 })));
    await expect(
      askAssistant('status', 'UTC', new AbortController().signal, vi.fn(), vi.fn()),
    ).rejects.toThrow('limit');
  });
});
