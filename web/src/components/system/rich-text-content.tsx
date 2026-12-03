import type { RichTextContentProps } from './rich-text.types';
import { useMemo } from 'react';
import { cn } from '../../lib/utils';
import { parseMarkdownBlocks } from './rich-text-markdown-parser';
import { MarkdownBlockView } from './rich-text-markdown-renderer';

export function RichTextContent({
  className,
  content,
  dir,
  lang,
  variant = 'default',
}: RichTextContentProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);

  return (
    <div
      className={cn(
        'space-y-4 text-start leading-7 outline-none [&_h2]:mt-7 [&_h2]:first:mt-0 [&_ol]:ps-6 [&_ul]:ps-6',
        variant === 'compact' &&
          'max-h-[4.5rem] overflow-hidden space-y-1 [&_h2]:text-sm [&_h2]:leading-6 [&_li]:ms-4 [&_p]:min-h-0',
        className,
      )}
      dir={dir}
      lang={lang}
    >
      {blocks.map((block, index) => (
        <MarkdownBlockView block={block} key={index} />
      ))}
    </div>
  );
}
