import { ConversationMessageList } from '../../../components/shared/conversation-message-list';
import { Button } from '../../../components/system';
import { useConversation } from '../hooks/use-conversation';
import { useTheme } from '../hooks/use-theme';
import { CHAT_COPY as COPY } from '../constants/copy';
import { ChatHeader } from './chat-header';
import { ConversationComposer } from './conversation-composer';
import { ThinkingIndicator } from './thinking-indicator';
import { Welcome } from './welcome';
export function ChatScreen() {
  const chat = useConversation();
  const theme = useTheme();
  const empty = chat.messages.length === 0;
  const content = empty ? (
    <Welcome />
  ) : (
    <ConversationMessageList
      messages={chat.messages}
      pending={chat.isPending ? <ThinkingIndicator /> : null}
    />
  );
  return (
    <main className="chat-screen" data-theme={theme.dark ? 'dark' : 'light'}>
      <ChatHeader
        onClear={chat.clear}
        canClear={!empty && !chat.isPending}
        theme={theme}
      />
      <section className={`chat-main ${empty ? 'chat-empty' : ''}`}>
        {content}
        <div className="composer-region">
          {chat.sendError && (
            <div className="chat-error" role="alert">
              <span>{COPY.error}</span>
              <Button variant="ghost" onClick={chat.retryMessage}>
                {COPY.retry}
              </Button>
            </div>
          )}
          {chat.full && (
            <p className="error" role="alert">
              {COPY.limit}
            </p>
          )}
          <ConversationComposer
            draft={chat.draft}
            disabled={chat.isPending || chat.sendError}
            canSend={!chat.full}
            onChange={chat.setDraft}
            onSubmit={chat.submitMessage}
          />
          <p className="composer-note">{empty ? COPY.privacy : COPY.note}</p>
        </div>
      </section>
      {empty && <footer className="chat-footer">{COPY.note}</footer>}
    </main>
  );
}
