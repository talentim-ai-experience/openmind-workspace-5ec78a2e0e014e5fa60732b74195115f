import {
  BadGatewayException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { serviceUrl } from '../../../../shared/src/lib/service-url';
import { resolveRuntimeSecret } from '@openmind/shared/runtime-security';
import type { ChatResponse, Message } from '@openmind/shared';
@Injectable()
export class ChatService {
  private readonly baseUrl = serviceUrl(
    'BFF_AGENT_BASE_URL',
    'http://127.0.0.1:3113/api',
  );
  private readonly token = resolveRuntimeSecret({
    envNames: ['AGENT_SERVICE_INTERNAL_TOKEN'],
    localDefault: 'openmind-local-internal-token-change-me',
  });
  async answer(messages: Message[], userId: string): Promise<ChatResponse> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/chat/messages`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-internal-service-token': this.token,
        },
        body: JSON.stringify({ messages, userId }),
        redirect: 'error',
        signal: AbortSignal.timeout(55000),
      });
    } catch {
      throw new ServiceUnavailableException(
        'The assistant is unavailable. Please try again.',
      );
    }
    if (!response.ok)
      throw new HttpException(
        'The assistant could not respond. Please try again.',
        response.status === 429 ? 429 : 503,
      );
    const data = (await response.json()) as Partial<ChatResponse>;
    if (typeof data.answer !== 'string' || !data.answer.trim())
      throw new BadGatewayException(
        'The assistant returned an empty response.',
      );
    return { answer: data.answer };
  }
}
