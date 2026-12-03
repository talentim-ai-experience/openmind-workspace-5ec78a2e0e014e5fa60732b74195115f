import type { MarkdownBlock } from './rich-text.types';
export function parseMarkdownBlocks(
  content: string | null | undefined,
): MarkdownBlock[] {
  const lines = normalizeMarkdownForDisplay(content).split('\n');
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? '';
    const trimmed = line.trim();
    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index]?.trim().startsWith('```')) {
        codeLines.push(lines[index] ?? '');
        index += 1;
      }
      blocks.push({ type: 'code', text: codeLines.join('\n') });
      index += 1;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'heading', text: trimmed.slice(3).trim() });
      index += 1;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index]?.trim().startsWith('> ')) {
        quoteLines.push((lines[index] ?? '').trim().slice(2).trim());
        index += 1;
      }
      blocks.push({ type: 'quote', text: quoteLines.join(' ') });
      continue;
    }

    if (isUnorderedListItem(trimmed)) {
      const items: string[] = [];
      while (
        index < lines.length &&
        isUnorderedListItem((lines[index] ?? '').trim())
      ) {
        items.push((lines[index] ?? '').trim().replace(/^[-*]\s+/, ''));
        index += 1;
      }
      blocks.push({ type: 'unorderedList', items });
      continue;
    }

    if (isOrderedListItem(trimmed)) {
      const items: string[] = [];
      while (
        index < lines.length &&
        isOrderedListItem((lines[index] ?? '').trim())
      ) {
        items.push((lines[index] ?? '').trim().replace(/^\d+[.)]\s+/, ''));
        index += 1;
      }
      blocks.push({ type: 'orderedList', items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length && isParagraphLine(lines[index] ?? '')) {
      paragraphLines.push((lines[index] ?? '').trim());
      index += 1;
    }
    blocks.push({ type: 'paragraph', text: paragraphLines.join(' ') });
  }

  return blocks;
}

function normalizeMarkdownForDisplay(content: string | null | undefined) {
  const normalized = (content ?? '').replace(/\r\n?/g, '\n');
  const documentWideBold = normalized.match(/^\s*\*\*([\s\S]+?)\*\*\s*$/);
  if (documentWideBold == null) {
    return normalized;
  }

  const unwrapped = documentWideBold[1].trim();
  return unwrapped.split(/\s+/).length >= 12 ? unwrapped : normalized;
}

function isParagraphLine(line: string) {
  const trimmed = line.trim();
  return (
    Boolean(trimmed) &&
    !trimmed.startsWith('```') &&
    !trimmed.startsWith('## ') &&
    !trimmed.startsWith('> ') &&
    !isUnorderedListItem(trimmed) &&
    !isOrderedListItem(trimmed)
  );
}

function isUnorderedListItem(value: string) {
  return /^[-*]\s+/.test(value);
}

function isOrderedListItem(value: string) {
  return /^\d+[.)]\s+/.test(value);
}
