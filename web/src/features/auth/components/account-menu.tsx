import { LogOut } from 'lucide-react';
import { Button } from '../../../components/system';
import { useSession } from '../hooks/use-session';
import { AUTH_COPY as COPY } from '../constants/copy';
export function AccountMenu() {
  const { session, signOut } = useSession();
  return (
    <details className="account-menu">
      <summary aria-label={COPY.account}>
        {session.data?.user?.email.slice(0, 1).toUpperCase()}
      </summary>
      <div className="account-popover">
        <span>{session.data?.user?.email}</span>
        <Button
          variant="ghost"
          disabled={signOut.isPending}
          onClick={() => signOut.mutate()}
        >
          <LogOut size={16} />
          {COPY.logout}
        </Button>
        {signOut.isError && <p role="alert">{COPY.sessionError}</p>}
      </div>
    </details>
  );
}
