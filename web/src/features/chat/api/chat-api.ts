import { bffClient } from '../../../lib/bff-client';
import type { ChatAnswer, ChatTurn } from '../types/chat';
export async function sendConversationMessage(
  turn: ChatTurn,
  signal: AbortSignal,
) {
  return (await bffClient.post<ChatAnswer>('/chat/messages', turn, { signal }))
    .data;
}
