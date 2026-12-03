import { Moon, Sun, RotateCcw } from 'lucide-react';
import { Brand } from '../../../components/shared/brand';
import { Button } from '../../../components/system';
import { AccountMenu } from '../../auth/components/account-menu';
import { CHAT_COPY as COPY } from '../constants/copy';
export function ChatHeader({
  onClear,
  canClear,
  theme,
}: {
  onClear: () => void;
  canClear: boolean;
  theme: { dark: boolean; toggle: () => void };
}) {
  return (
    <header className="chat-header">
      <Brand />
      <nav aria-label="Account controls">
        {canClear && (
          <Button variant="ghost" aria-label={COPY.clear} onClick={onClear}>
            <RotateCcw size={17} />
            <span className="clear-label">{COPY.clear}</span>
          </Button>
        )}
        <Button variant="ghost" aria-label={COPY.theme} onClick={theme.toggle}>
          {theme.dark ? <Sun size={19} /> : <Moon size={19} />}
        </Button>
        <AccountMenu />
      </nav>
    </header>
  );
}
