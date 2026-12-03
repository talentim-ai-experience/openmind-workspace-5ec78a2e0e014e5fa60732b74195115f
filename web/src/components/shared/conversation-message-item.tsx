import { RichTextContent } from '../system';
import type { ConversationMessage } from './conversation-message.types';
export function ConversationMessageItem({
  message,
}: {
  message: ConversationMessage;
}) {
  const content =
    message.role === 'assistant' ? (
      <RichTextContent content={message.text} dir="auto" />
    ) : (
      <span className="whitespace-pre-wrap">{message.text}</span>
    );
  return (
    <article className={`message message-${message.role}`} dir="auto">
      {content}
    </article>
  );
}
