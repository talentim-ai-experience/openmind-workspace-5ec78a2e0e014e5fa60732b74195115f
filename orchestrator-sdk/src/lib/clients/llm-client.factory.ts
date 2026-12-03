import { resolveLlmProvider } from './llm-provider.config';
import type { LlmClient, ProviderOptions } from '../types';
import { OpenAiLlmClient } from './openai-llm.client';
import { GeminiLlmClient } from './gemini-llm.client';
export function createLlmClient(): LlmClient {
  const model = process.env['LLM_MODEL']?.trim();
  if (!model)
    throw new Error(
      'Set LLM_MODEL to a model available in your provider account.',
    );
  const options: ProviderOptions = {
    model,
    maxOutputTokens: 2048,
    timeoutMs: 20000,
    maxRetries: 1,
  };
  switch (resolveLlmProvider()) {
    case 'openai':
      return new OpenAiLlmClient(options);
    case 'gemini':
      return new GeminiLlmClient(options);
  }
}
