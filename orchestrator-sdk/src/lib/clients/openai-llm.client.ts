import type {
  LlmClient,
  LlmCompleteRequest,
  LlmCompleteResponse,
  OpenAiResponse,
  ProviderOptions,
} from '../types';
import { parseOutput, providerPost } from './provider-http';
// OpenAI Responses adapter with bounded JSON output and token usage mapping.
export class OpenAiLlmClient implements LlmClient {
  constructor(private readonly options: ProviderOptions) {}
  async complete(request: LlmCompleteRequest): Promise<LlmCompleteResponse> {
    const apiKey = process.env['OPENAI_API_KEY']?.trim();
    if (!apiKey) throw new Error('OPENAI_API_KEY is required.');
    const response = await providerPost<OpenAiResponse>(
      'https://api.openai.com/v1/responses',
      {
        model: this.options.model,
        instructions: request.systemPrompt,
        input: [
          {
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: [
                  'Return valid JSON only.',
                  'Task:',
                  request.task,
                  'Input JSON:',
                  JSON.stringify(request.input),
                ].join('\n'),
              },
            ],
          },
        ],
        text: { format: { type: 'json_object' } },
        store: false,
        max_output_tokens: this.options.maxOutputTokens,
      },
      { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      this.options.timeoutMs,
      this.options.maxRetries,
    );
    if (response.status === 'incomplete')
      throw new Error('The LLM response reached its output limit.');
    const rawText = (response.output ?? [])
      .flatMap((item) => (item.type === 'message' ? (item.content ?? []) : []))
      .filter((part) => part.type === 'output_text')
      .map((part) => part.text ?? '')
      .join('')
      .trim();
    return {
      output: parseOutput(rawText),
      usage: {
        promptTokens: response.usage?.input_tokens,
        completionTokens: response.usage?.output_tokens,
        totalTokens: response.usage?.total_tokens,
      },
    };
  }
}
