import type { LlmProvider } from '../types';

export function resolveLlmProvider(): LlmProvider {
  const configured =
    process.env['LLM_PROVIDER']?.trim().toLowerCase() || 'auto';
  if (!['auto', 'openai', 'gemini'].includes(configured)) {
    throw new Error('LLM_PROVIDER must be auto, openai or gemini.');
  }
  const hasOpenAiKey = Boolean(process.env['OPENAI_API_KEY']?.trim());
  const hasGeminiKey = Boolean(process.env['GEMINI_API_KEY']?.trim());
  if (hasOpenAiKey !== hasGeminiKey) {
    return hasOpenAiKey ? 'openai' : 'gemini';
  }
  if (!hasOpenAiKey) {
    throw new Error('Set OPENAI_API_KEY or GEMINI_API_KEY for the assistant.');
  }
  switch (configured) {
    case 'openai':
    case 'gemini':
      return configured;
    default:
      throw new Error(
        'Both API keys are configured. Set LLM_PROVIDER to openai or gemini.',
      );
  }
}
