import { useSession } from '../hooks/use-session';
import { AUTH_COPY as COPY } from '../constants/copy';
import { Button } from '../../../components/system';
import { ChatScreen } from '../../chat/components/chat-screen';
import { AuthScreen } from './auth-screen';
export function SessionGate() {
  const { session } = useSession();
  if (session.isPending)
    return (
      <main className="session-state" role="status">
        {COPY.loading}
      </main>
    );
  if (session.isError)
    return (
      <main className="session-state">
        <p role="alert">{COPY.sessionError}</p>
        <Button onClick={() => void session.refetch()}>{COPY.retry}</Button>
      </main>
    );
  return session.data.user ? <ChatScreen /> : <AuthScreen />;
}
