import type { ChatMessage, ChatTurn } from '../types/chat';
export function buildChatTurn(messages: ChatMessage[], text: string): ChatTurn {
  return {
    messages: [
      ...messages.map((message) => ({
        role: message.role,
        content: message.text,
      })),
      { role: 'user', content: text },
    ],
  };
}
export function isContextFull(messages: ChatMessage[], draft = '') {
  const turn = buildChatTurn(messages, draft);
  return (
    turn.messages.length > 24 ||
    new TextEncoder().encode(JSON.stringify(turn.messages)).length > 16000
  );
}
