export type MarkdownBlock =
  | { type: 'code'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'orderedList'; items: string[] }
  | { type: 'paragraph'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'unorderedList'; items: string[] };

export type InlineMatch = {
  endIndex: number;
  format: 'bold' | 'code' | 'italic' | 'strikethrough' | 'underline';
  index: number;
  text: string;
};

export type RichTextContentProps = {
  className?: string;
  content?: string | null;
  dir?: 'auto' | 'ltr' | 'rtl';
  lang?: string;
  variant?: 'compact' | 'default';
};
