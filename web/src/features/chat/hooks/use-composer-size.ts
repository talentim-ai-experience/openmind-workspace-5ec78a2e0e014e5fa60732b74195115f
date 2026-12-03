import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

export function useComposerSize(
  inputRef: RefObject<HTMLTextAreaElement | null>,
  draft: string,
) {
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const resize = () => {
      input.style.height = 'auto';
      input.style.height = `${input.scrollHeight}px`;
    };
    resize();
    if (typeof ResizeObserver === 'undefined') return;
    let width = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width !== width) {
        width = entry.contentRect.width;
        resize();
      }
    });
    observer.observe(input.parentElement ?? input);
    return () => observer.disconnect();
  }, [draft, inputRef]);
}
