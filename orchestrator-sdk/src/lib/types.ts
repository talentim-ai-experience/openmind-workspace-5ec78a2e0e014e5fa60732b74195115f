export type LlmProvider = 'openai' | 'gemini';
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonObject
  | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue;
}
export interface LlmCompleteRequest {
  task: string;
  systemPrompt: string;
  input: JsonValue;
}
export interface LlmCompleteResponse {
  output: JsonValue;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}
export interface LlmClient {
  complete(request: LlmCompleteRequest): Promise<LlmCompleteResponse>;
}
export type ProviderOptions = {
  model: string;
  maxOutputTokens: number;
  timeoutMs: number;
  maxRetries: number;
};
export type OpenAiResponse = {
  status?: string;
  output?: Array<{
    type: string;
    content?: Array<{ type: string; text?: string }>;
  }>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    total_tokens?: number;
  };
};
export type GeminiResponse = {
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string }> };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
};
