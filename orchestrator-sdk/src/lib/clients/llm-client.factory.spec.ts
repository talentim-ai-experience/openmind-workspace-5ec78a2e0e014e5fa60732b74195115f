import { createLlmClient } from './llm-client.factory';
import { OpenAiLlmClient } from './openai-llm.client';
import { GeminiLlmClient } from './gemini-llm.client';

beforeEach(() => {
  vi.stubEnv('LLM_MODEL', 'synthetic-model');
  vi.stubEnv('LLM_PROVIDER', 'auto');
  vi.stubEnv('OPENAI_API_KEY', '');
  vi.stubEnv('GEMINI_API_KEY', '');
});
afterEach(() => vi.unstubAllEnvs());

describe('backend provider selection', () => {
  it('uses Gemini with only a Gemini key, including an old OpenAI setting', () => {
    vi.stubEnv('LLM_PROVIDER', 'openai');
    vi.stubEnv('GEMINI_API_KEY', 'gemini-test-key');
    expect(createLlmClient()).toBeInstanceOf(GeminiLlmClient);
  });
  it('uses OpenAI with only an OpenAI key', () => {
    vi.stubEnv('OPENAI_API_KEY', 'openai-test-key');
    expect(createLlmClient()).toBeInstanceOf(OpenAiLlmClient);
  });
  it.each(['openai', 'gemini'])(
    'honors %s when both keys exist',
    (provider) => {
      vi.stubEnv('OPENAI_API_KEY', 'openai-test-key');
      vi.stubEnv('GEMINI_API_KEY', 'gemini-test-key');
      vi.stubEnv('LLM_PROVIDER', provider);
      const Client = provider === 'openai' ? OpenAiLlmClient : GeminiLlmClient;
      expect(createLlmClient()).toBeInstanceOf(Client);
    },
  );
  it('requires a choice when both keys exist in automatic mode', () => {
    vi.stubEnv('OPENAI_API_KEY', 'openai-test-key');
    vi.stubEnv('GEMINI_API_KEY', 'gemini-test-key');
    expect(createLlmClient).toThrow('Both API keys are configured.');
  });
  it('requires at least one nonblank key', () => {
    vi.stubEnv('OPENAI_API_KEY', '   ');
    expect(createLlmClient).toThrow('Set OPENAI_API_KEY or GEMINI_API_KEY');
  });
  it('rejects an unsupported provider', () => {
    vi.stubEnv('LLM_PROVIDER', 'unsupported');
    expect(createLlmClient).toThrow(
      'LLM_PROVIDER must be auto, openai or gemini.',
    );
  });
});
