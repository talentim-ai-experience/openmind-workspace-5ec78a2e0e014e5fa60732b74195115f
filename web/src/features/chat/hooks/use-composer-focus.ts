import { useEffect, useRef } from 'react';

export function useComposerFocus(disabled: boolean) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (disabled || !restoreFocus.current) return;
    restoreFocus.current = false;
    inputRef.current?.focus({ preventScroll: true });
  }, [disabled]);

  const focusAfterReply = () => {
    restoreFocus.current = true;
  };

  return { inputRef, focusAfterReply };
}
