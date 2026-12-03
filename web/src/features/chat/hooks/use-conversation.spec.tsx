// @vitest-environment jsdom
import { cleanup, renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useConversation } from './use-conversation';
import { sendConversationMessage } from '../api/chat-api';
vi.mock('../api/chat-api', () => ({ sendConversationMessage: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.mocked(sendConversationMessage).mockReset();
});
function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { mutations: { gcTime: 0, retry: false } },
        })
      }
    >
      {children}
    </QueryClientProvider>
  );
}
it('forwards temporary context, resets on pagehide and never writes browser storage', async () => {
  const local = vi.spyOn(Storage.prototype, 'setItem');
  vi.mocked(sendConversationMessage).mockResolvedValue({
    answer: 'A fresh perspective',
  });
  const { result, unmount } = renderHook(useConversation, { wrapper });
  act(() => result.current.setDraft('First question'));
  act(() => result.current.submitMessage());
  await waitFor(() => expect(result.current.messages).toHaveLength(2));
  act(() => result.current.setDraft('Follow-up'));
  act(() => result.current.submitMessage());
  await waitFor(() => expect(result.current.messages).toHaveLength(4));
  expect(vi.mocked(sendConversationMessage).mock.calls[1][0].messages).toEqual([
    { role: 'user', content: 'First question' },
    { role: 'assistant', content: 'A fresh perspective' },
    { role: 'user', content: 'Follow-up' },
  ]);
  act(() => window.dispatchEvent(new Event('pagehide')));
  expect(result.current.messages).toEqual([]);
  expect(local).not.toHaveBeenCalled();
  unmount();
  local.mockRestore();
});
it('blocks duplicate sends and retries the failed turn without duplication', async () => {
  vi.mocked(sendConversationMessage)
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValueOnce({ answer: 'Recovered' });
  const { result } = renderHook(useConversation, { wrapper });
  act(() => result.current.setDraft('Question'));
  act(() => {
    result.current.submitMessage();
    result.current.submitMessage();
  });
  await waitFor(() => expect(result.current.sendError).toBe(true));
  expect(sendConversationMessage).toHaveBeenCalledTimes(1);
  act(() => result.current.retryMessage());
  await waitFor(() => expect(result.current.messages).toHaveLength(2));
  expect(result.current.messages[0].text).toBe('Question');
});
