import type {
  GeminiResponse,
  LlmClient,
  LlmCompleteRequest,
  LlmCompleteResponse,
  ProviderOptions,
} from '../types';
import { parseOutput, providerPost } from './provider-http';
// Gemini generateContent adapter with bounded JSON output and token usage mapping.
export class GeminiLlmClient implements LlmClient {
  constructor(private readonly options: ProviderOptions) {}
  async complete(request: LlmCompleteRequest): Promise<LlmCompleteResponse> {
    const apiKey = process.env['GEMINI_API_KEY']?.trim();
    if (!apiKey) throw new Error('GEMINI_API_KEY is required.');
    const response = await providerPost<GeminiResponse>(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.options.model)}:generateContent`,
      {
        systemInstruction: { parts: [{ text: request.systemPrompt }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: [
                  'Task:',
                  request.task,
                  'Input JSON:',
                  JSON.stringify(request.input),
                ].join('\n'),
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: this.options.maxOutputTokens,
        },
      },
      { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      this.options.timeoutMs,
      this.options.maxRetries,
    );
    const candidate = response.candidates?.[0];
    if (candidate?.finishReason && candidate.finishReason !== 'STOP')
      throw new Error('The LLM response could not be completed.');
    return {
      output: parseOutput(
        candidate?.content?.parts?.map((part) => part.text ?? '').join(''),
      ),
      usage: {
        promptTokens: response.usageMetadata?.promptTokenCount,
        completionTokens: response.usageMetadata?.candidatesTokenCount,
        totalTokens: response.usageMetadata?.totalTokenCount,
      },
    };
  }
}
