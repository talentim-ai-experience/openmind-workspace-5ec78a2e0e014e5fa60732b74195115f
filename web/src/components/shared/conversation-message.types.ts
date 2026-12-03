export type ConversationMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
};
