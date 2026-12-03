import type { InlineMatch } from './rich-text.types';
export function findNextInlineMatch(value: string): InlineMatch | null {
  const matches = INLINE_PATTERNS.map(({ delimiter, format }) => {
    const index = value.indexOf(delimiter);
    if (index < 0) {
      return null;
    }
    const contentStart = index + delimiter.length;
    const endIndex = value.indexOf(delimiter, contentStart);
    if (endIndex < 0) {
      return null;
    }
    return {
      endIndex: endIndex + delimiter.length,
      format,
      index,
      text: value.slice(contentStart, endIndex),
    };
  }).filter((match): match is InlineMatch => match != null);

  return matches.sort((left, right) => left.index - right.index)[0] ?? null;
}

const INLINE_PATTERNS: Array<{
  delimiter: string;
  format: InlineMatch['format'];
}> = [
  { delimiter: '`', format: 'code' },
  { delimiter: '**', format: 'bold' },
  { delimiter: '++', format: 'underline' },
  { delimiter: '~~', format: 'strikethrough' },
  { delimiter: '*', format: 'italic' },
];
