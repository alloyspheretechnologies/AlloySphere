/**
 * AI Chat API Route
 *
 * Streaming chat completions via the Vercel AI Gateway.
 *
 * POST /api/ai/chat
 *
 * Security:
 * - Signed-in users with a completed profile only (verified server-side).
 * - Same-origin requests only.
 * - Per-user, per-IP and daily rate limits (HTTP 429 when exceeded).
 * - Body is schema-validated and size-capped; only text parts are accepted,
 *   client-supplied "system" messages are rejected, and the model must be on
 *   the server allowlist.
 *
 * @example Request body:
 * ```json
 * {
 *   "messages": [{ "id": "1", "role": "user", "parts": [{ "type": "text", "text": "Hello!" }] }]
 * }
 * ```
 */

import { streamText, convertToModelMessages, type UIMessage } from 'ai';
import { z } from 'zod';
import { DEFAULT_MODEL, DEFAULT_GENERATION_CONFIG } from '@/lib/ai/config';
import { AI_LIMITS, guardAiRequest, modelSchema } from '@/lib/ai/guard';
import { providerOptions, resolveModel } from '@/lib/ai/provider';
import { aiAssistAllowed } from '@/lib/billing/limits';
import { handleRouteError, jsonError, parseJsonBody } from '@/lib/security/http';

const partSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().max(AI_LIMITS.maxPromptChars) }).passthrough(),
  z.object({ type: z.literal('step-start') }).passthrough(),
]);

const messageSchema = z
  .object({
    id: z.string().max(128).optional(),
    role: z.enum(['user', 'assistant']),
    parts: z.array(partSchema).min(1).max(50),
  })
  .passthrough();

const bodySchema = z
  .object({
    messages: z.array(messageSchema).min(1).max(AI_LIMITS.maxMessages),
    model: modelSchema,
    system: z.string().max(AI_LIMITS.maxSystemChars).optional(),
  })
  .passthrough();

export async function POST(req: Request) {
  const gate = await guardAiRequest(req);
  if ('response' in gate) return gate.response;

  try {
    const body = await parseJsonBody(req, bodySchema, AI_LIMITS.maxBodyBytes);

    const totalChars = body.messages.reduce(
      (sum, m) => sum + m.parts.reduce((s, p) => s + ('text' in p && typeof p.text === 'string' ? p.text.length : 0), 0),
      0,
    );
    if (totalChars > AI_LIMITS.maxTotalChars) {
      return jsonError(413, 'Conversation is too long. Start a new chat.');
    }

    // Counted only once the request is valid, so a rejected request never
    // uses up a free assist.
    if (!(await aiAssistAllowed())) {
      return Response.json(
        { error: 'You have used your 10 free AI assists this month. Upgrade to Founder Pro for unlimited assists.', code: 'upgrade_required' },
        { status: 402 }
      );
    }

    const result = streamText({
      model: resolveModel(body.model ?? DEFAULT_MODEL),
      providerOptions: providerOptions(),
      system: body.system,
      messages: convertToModelMessages(body.messages as unknown as UIMessage[]),
      temperature: DEFAULT_GENERATION_CONFIG.temperature,
      maxOutputTokens: Math.min(DEFAULT_GENERATION_CONFIG.maxOutputTokens, AI_LIMITS.maxOutputTokens),
      abortSignal: req.signal,
      onError: ({ error }) => {
        console.error('[api/ai/chat] stream error', error);
      },
    });

    return result.toTextStreamResponse();
  } catch (err) {
    return handleRouteError('api/ai/chat', err);
  }
}
