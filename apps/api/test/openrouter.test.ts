import { describe, expect, it } from 'vitest';
import { createMockAiClient } from '../src/ai/mock';
import { createOpenRouterClient, extractJson, withFallback } from '../src/ai/openrouter';
import { AiUnavailableError, type AiClient } from '../src/ai/types';
import { silentLogger } from '../src/log';

const reply = (status: number, content?: string) =>
  new Response(JSON.stringify({ model: 'free/x', choices: [{ message: { content } }] }), {
    status,
  });

const client = (fetchImpl: typeof fetch) =>
  createOpenRouterClient(
    { apiKey: 'k', models: ['a', 'b'], timeoutMs: 5000, appUrl: 'https://crumb.test' },
    silentLogger,
    fetchImpl,
  );

describe('openrouter', () => {
  it('pulls JSON out of fenced or chatty replies', () => {
    expect(extractJson('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(() => extractJson('no json here')).toThrow(SyntaxError);
  });

  it('walks the model list and sends photos as data URLs', async () => {
    const bodies: { model: string; messages: { content: unknown }[] }[] = [];
    const ai = client(async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      bodies.push(body);
      return body.model === 'a' ? reply(500) : reply(200, '{"insight":"hi","action":"walk"}');
    });
    const res = await ai.interpretMeal({
      image: { base64: 'AAA', mimeType: 'image/jpeg' },
      localTime: '13:00',
      timezone: 'Asia/Kolkata',
      memoryHints: [],
    });
    expect(res.model).toBe('openrouter:free/x');
    expect(bodies.map((b) => b.model)).toEqual(['a', 'b']);
    expect(JSON.stringify(bodies[1]!.messages[1]!.content)).toContain('data:image/jpeg;base64,AAA');
  });

  it('reports quota when every model is rate limited', async () => {
    const err = await client(async () => reply(429))
      .interpretActivity('ran 5k')
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AiUnavailableError);
    expect((err as AiUnavailableError).quota).toBe(true);
  });

  it('falls back to the backup only when the primary is unavailable', async () => {
    const down: AiClient = {
      ...createMockAiClient(),
      provider: 'gemini-api',
      interpretActivity: async () => {
        throw new AiUnavailableError(true, ['gemini: status 429']);
      },
    };
    const ai = withFallback(down, createMockAiClient());
    expect((await ai.interpretActivity('ran 5k')).model).toBe('mock-text');
  });
});
