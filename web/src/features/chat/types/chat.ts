export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
};
export type ChatTurn = {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
};
export type ChatAnswer = { answer: string };
export type ComposerProps = {
  draft: string;
  disabled: boolean;
  canSend?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
};
