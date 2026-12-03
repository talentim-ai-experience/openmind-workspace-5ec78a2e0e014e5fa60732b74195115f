import { findNextInlineMatch } from './rich-text-inline.utils';
import type { InlineMatch } from './rich-text.types';
import type { ReactNode } from 'react';
import type { MarkdownBlock } from './rich-text.types';

export function MarkdownBlockView({ block }: { block: MarkdownBlock }) {
  switch (block.type) {
    case 'code':
      return (
        <pre className="overflow-x-auto rounded bg-[#eef2ff] p-3 text-sm">
          <code>{block.text}</code>
        </pre>
      );
    case 'heading':
      return (
        <h2 className="text-xl font-bold leading-8 text-[#111827]">
          {renderInlineMarkdown(block.text)}
        </h2>
      );
    case 'orderedList':
      return (
        <ol className="list-decimal space-y-2">
          {block.items.map((item, index) => (
            <li className="ps-1" key={index}>
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ol>
      );
    case 'paragraph':
      return <p className="min-h-6">{renderInlineMarkdown(block.text)}</p>;
    case 'quote':
      return (
        <blockquote className="border-s-4 border-[#c7d2fe] ps-4 italic text-[#475569]">
          {renderInlineMarkdown(block.text)}
        </blockquote>
      );
    case 'unorderedList':
      return (
        <ul className="list-disc space-y-2">
          {block.items.map((item, index) => (
            <li className="ps-1" key={index}>
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      );
  }
}

function renderInlineMarkdown(value: string): ReactNode {
  return renderInlineSegments(value, 0);
}

function renderInlineSegments(value: string, keyPrefix: number): ReactNode[] {
  const segments: ReactNode[] = [];
  let remaining = value;
  let key = keyPrefix;

  while (remaining) {
    const match = findNextInlineMatch(remaining);
    if (!match) {
      segments.push(remaining);
      break;
    }

    if (match.index > 0) {
      segments.push(remaining.slice(0, match.index));
    }

    segments.push(
      <InlineFormatView format={match.format} key={key}>
        {renderInlineSegments(match.text, key + 1)}
      </InlineFormatView>,
    );
    key += 1;
    remaining = remaining.slice(match.endIndex);
  }

  return segments;
}

function InlineFormatView({
  children,
  format,
}: {
  children: ReactNode;
  format: InlineMatch['format'];
}) {
  switch (format) {
    case 'bold':
      return <strong>{children}</strong>;
    case 'code':
      return (
        <code className="rounded bg-[#eef2ff] px-1 py-0.5 font-mono text-[0.9em]">
          {children}
        </code>
      );
    case 'italic':
      return <em>{children}</em>;
    case 'strikethrough':
      return <span className="line-through">{children}</span>;
    case 'underline':
      return <span className="underline underline-offset-2">{children}</span>;
  }
}
