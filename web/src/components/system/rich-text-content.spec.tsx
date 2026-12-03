// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RichTextContent } from './rich-text-content';

describe('RichTextContent', () => {
  it('renders saved Markdown as formatted read-only content', () => {
    render(
      <RichTextContent content={'## Idea outline\n\nUse **TypeScript**.'} />,
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'Idea outline' }),
    ).toBeTruthy();
    expect(screen.getByText('TypeScript').tagName).toBe('STRONG');
    expect(screen.queryByText(/##|\*\*/)).toBeNull();
    expect(document.querySelector('[contenteditable]')).toBeNull();
  });

  it('renders safely when content is absent', () => {
    const { container } = render(<RichTextContent content={undefined} />);

    expect(container.textContent).toBe('');
  });

  it('scopes authored Hebrew content and uses logical list indentation', () => {
    const { container } = render(
      <RichTextContent content={'- פריט'} dir="rtl" lang="he" />,
    );

    const content = container.firstElementChild;
    expect(content?.getAttribute('dir')).toBe('rtl');
    expect(content?.getAttribute('lang')).toBe('he');
    expect(content?.className).toContain('[&_ul]:ps-6');
    expect(container.querySelector('li')?.className).toContain('ps-1');
  });

  it('supports automatic text direction for independently authored content', () => {
    const { container } = render(
      <RichTextContent content="English explanation" dir="auto" />,
    );

    expect(container.firstElementChild?.getAttribute('dir')).toBe('auto');
  });

  it('does not render an accidentally bolded full description as bold', () => {
    render(
      <RichTextContent content="**This is a detailed explanation that should remain easy to read for everyone and should not inherit document-wide bold formatting from an AI response.**" />,
    );

    expect(screen.getByText(/detailed explanation/).tagName).toBe('P');
    expect(document.querySelector('strong')).toBeNull();
  });
});
