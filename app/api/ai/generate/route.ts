/**
 * AI Generate API Route
 *
 * Non-streaming text generation endpoint for one-shot tasks such as
 * summarization.
 *
 * POST /api/ai/generate
 *
 * Security: same guard as /api/ai/chat (signed in, same-origin, rate limited,
 * validated and size-capped input, model allowlist, capped output tokens).
 *
 * @example Request body:
 * ```json
 * { "prompt": "Summarize this pitch deck in 3 bullet points.", "system": "You are a startup advisor." }
 * ```
 *
 * @example Response:
 * ```json
 * { "text": "• ...\n• ...\n• ..." }
 * ```
 */

import { z } from 'zod';
import { generate } from '@/lib/ai';
import { AI_LIMITS, guardAiRequest, modelSchema } from '@/lib/ai/guard';
import { handleRouteError, parseJsonBody } from '@/lib/security/http';

const bodySchema = z.object({
  prompt: z.string().trim().min(1).max(AI_LIMITS.maxPromptChars),
  system: z.string().max(AI_LIMITS.maxSystemChars).optional(),
  model: modelSchema,
  temperature: z.number().min(0).max(1).optional(),
  maxTokens: z.number().int().min(1).max(AI_LIMITS.maxOutputTokens).optional(),
});

export async function POST(req: Request) {
  const gate = await guardAiRequest(req);
  if ('response' in gate) return gate.response;

  try {
    const { prompt, system, model, temperature, maxTokens } = await parseJsonBody(req, bodySchema, AI_LIMITS.maxBodyBytes);

    const result = await generate({
      prompt,
      system,
      ...(model && { model }),
      ...(temperature !== undefined && { temperature }),
      ...(maxTokens !== undefined && { maxOutputTokens: maxTokens }),
    });

    return Response.json({ text: result.text });
  } catch (err) {
    return handleRouteError('api/ai/generate', err);
  }
}
