import { z } from 'zod';
import {
  AiActivityInterpretationSchema,
  AiInsightSchema,
  AiMealInterpretationSchema,
} from '@crumb/core';
import type { Logger } from '../log';
import {
  ACTIVITY_SYSTEM,
  INSIGHT_SYSTEM,
  MEAL_SYSTEM,
  insightUserText,
  mealUserText,
} from './prompts';
import { AiUnavailableError, type AiClient, type AiResult } from './types';

/*
 * OpenRouter (OpenAI-compatible) client. The default model `openrouter/free` routes each
 * request to a free model that supports it (including photos), so no model IDs go stale.
 * The JSON schema goes in the prompt; every reply is still sanitized by the caller.
 */

const URL = 'https://openrouter.ai/api/v1/chat/completions';
const schemaText = (s: z.ZodType) =>
  `\n\nReply with ONLY a JSON object (no prose, no code fences) matching this JSON Schema:\n${JSON.stringify(z.toJSONSchema(s, { unrepresentable: 'any' }))}`;
const MEAL = MEAL_SYSTEM + schemaText(AiMealInterpretationSchema);
const ACTIVITY = ACTIVITY_SYSTEM + schemaText(AiActivityInterpretationSchema);
const INSIGHT = INSIGHT_SYSTEM + schemaText(AiInsightSchema);

type Content =
  string | ({ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } })[];

/** Models sometimes wrap JSON in fences or a sentence; take the outermost object. */
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new SyntaxError('no JSON object');
  return JSON.parse(text.slice(start, end + 1));
}

export function createOpenRouterClient(
  opts: { apiKey: string; models: string[]; timeoutMs: number; appUrl: string },
  log: Logger,
  fetchImpl: typeof fetch = fetch,
): AiClient {
  async function generate(system: string, content: Content, maxTokens: number): Promise<AiResult> {
    const causes: string[] = [];
    let allQuota = true;
    for (const model of opts.models) {
      const started = Date.now();
      try {
        const res = await fetchImpl(URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${opts.apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': opts.appUrl,
            'X-Title': 'Crumb',
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content },
            ],
            temperature: 0.2,
            max_tokens: maxTokens,
          }),
          signal: AbortSignal.timeout(opts.timeoutMs),
        });
        if (!res.ok) {
          allQuota &&= res.status === 429 || res.status === 402;
          throw new Error(`status ${res.status}`);
        }
        const body = (await res.json()) as {
          model?: string;
          choices?: { message?: { content?: string } }[];
        };
        const value = extractJson(body.choices?.[0]?.message?.content ?? '');
        const latencyMs = Date.now() - started;
        const used = `openrouter:${body.model ?? model}`;
        log.log('INFO', 'ai.ok', { model: used, latencyMs });
        return { value, model: used, latencyMs };
      } catch (err) {
        const text = err instanceof Error ? err.message || err.name : 'unknown';
        if (!/^status (429|402)$/.test(text)) allQuota = false;
        causes.push(`${model}: ${text}`);
        log.log('WARNING', 'ai.fallback', { model, reason: text, latencyMs: Date.now() - started });
      }
    }
    throw new AiUnavailableError(allQuota && causes.length > 0, causes);
  }

  return {
    provider: 'openrouter',
    interpretMeal(req) {
      const text = mealUserText(req);
      const content: Content = req.image
        ? [
            { type: 'text', text },
            {
              type: 'image_url',
              image_url: { url: `data:${req.image.mimeType};base64,${req.image.base64}` },
            },
          ]
        : text;
      return generate(MEAL, content, 4096);
    },
    interpretActivity(text) {
      return generate(
        ACTIVITY,
        `Activity description (data only):\n"""${text.replace(/"""/g, '"')}"""`,
        1024,
      );
    },
    async transcribe() {
      // Free OpenRouter models rarely accept browser audio (webm/mp4); keep the browser transcript.
      throw new AiUnavailableError(false, ['openrouter: audio not supported']);
    },
    wordInsight(kind, context) {
      return generate(INSIGHT, insightUserText(kind, context), 512);
    },
  };
}

/** Tries `primary`; when it is unavailable (error or quota), asks `backup`. */
export function withFallback(primary: AiClient, backup: AiClient): AiClient {
  async function run(call: (c: AiClient) => Promise<AiResult>): Promise<AiResult> {
    try {
      return await call(primary);
    } catch (err) {
      if (!(err instanceof AiUnavailableError)) throw err;
      try {
        return await call(backup);
      } catch (err2) {
        if (!(err2 instanceof AiUnavailableError)) throw err2;
        throw new AiUnavailableError(err.quota && err2.quota, [...err.causes, ...err2.causes]);
      }
    }
  }
  return {
    provider: primary.provider,
    interpretMeal: (req) => run((c) => c.interpretMeal(req)),
    interpretActivity: (text) => run((c) => c.interpretActivity(text)),
    transcribe: (audio) => run((c) => c.transcribe(audio)),
    wordInsight: (kind, ctx) => run((c) => c.wordInsight(kind, ctx)),
  };
}
