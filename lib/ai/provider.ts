import 'server-only';

import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';
import type { AIModel } from './config';

/**
 * Picks the model provider at request time.
 *
 * - GOOGLE_GENERATIVE_AI_API_KEY set: every AI call goes to the Google Gemini
 *   API, whose free tier needs no card (create a key at
 *   https://aistudio.google.com/apikey). GEMINI_MODEL overrides the model.
 * - Otherwise: the Vercel AI Gateway model string, as before.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export function isGeminiEnabled(): boolean {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());
}

export function resolveModel(model: AIModel): LanguageModel {
  if (!isGeminiEnabled()) return model;
  const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!.trim() });
  return google(process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL);
}

/**
 * Keeps Gemini's "thinking" short so it doesn't use up the output-token cap
 * meant for the answer, and stays within free-tier token limits.
 */
export function providerOptions() {
  if (!isGeminiEnabled()) return undefined;
  return { google: { thinkingConfig: { thinkingLevel: 'low' as const, includeThoughts: false } } };
}
