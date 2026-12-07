/**
 * @jest-environment node
 */
import { providerOptions, resolveModel, DEFAULT_GEMINI_MODEL } from '@/lib/ai/provider';

const OLD = { ...process.env };
afterEach(() => {
  process.env = { ...OLD };
});

describe('AI provider selection', () => {
  it('uses the AI Gateway model string when no Gemini key is set', () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    expect(resolveModel('anthropic/claude-sonnet-4.5')).toBe('anthropic/claude-sonnet-4.5');
    expect(providerOptions()).toBeUndefined();
  });

  it('switches to Gemini when GOOGLE_GENERATIVE_AI_API_KEY is set', () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'test-key';
    delete process.env.GEMINI_MODEL;
    const model = resolveModel('anthropic/claude-sonnet-4.5') as { modelId: string; provider: string };
    expect(model.modelId).toBe(DEFAULT_GEMINI_MODEL);
    expect(model.provider).toMatch(/google/);
    expect(providerOptions()).toEqual({ google: { thinkingConfig: { thinkingLevel: 'low', includeThoughts: false } } });
  });

  it('honours GEMINI_MODEL', () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'test-key';
    process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
    expect((resolveModel('openai/gpt-4.1-mini') as { modelId: string }).modelId).toBe('gemini-3.5-flash-lite');
  });
});
