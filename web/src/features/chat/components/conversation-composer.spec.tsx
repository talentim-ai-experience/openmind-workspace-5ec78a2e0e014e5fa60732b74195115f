// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ConversationComposer } from './conversation-composer';
afterEach(cleanup);
describe('chat composer interactions', () => {
  it.each(['enter', 'button'])(
    'restores focus after a reply sent with %s',
    (method) => {
      const props = {
        draft: 'My question',
        disabled: false,
        onChange: vi.fn(),
        onSubmit: vi.fn(),
      };
      const { rerender } = render(<ConversationComposer {...props} />);
      const input = screen.getByRole('textbox');
      input.focus();
      if (method === 'enter') fireEvent.keyDown(input, { key: 'Enter' });
      else fireEvent.click(screen.getByRole('button'));
      expect(props.onSubmit).toHaveBeenCalledOnce();
      rerender(<ConversationComposer {...props} draft="" disabled />);
      input.blur();
      rerender(<ConversationComposer {...props} draft="" />);
      expect(document.activeElement).toBe(input);
    },
  );
  it('preserves newlines and IME composition without submitting', () => {
    const onSubmit = vi.fn();
    render(
      <ConversationComposer
        draft="שלום"
        disabled={false}
        onChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.keyDown(screen.getByRole('textbox'), {
      key: 'Enter',
      shiftKey: true,
    });
    fireEvent.keyDown(screen.getByRole('textbox'), {
      key: 'Enter',
      isComposing: true,
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

it('leaves an over-limit draft editable while preventing submission', () => {
  const submit = vi.fn();
  render(
    <ConversationComposer
      draft="long draft"
      disabled={false}
      canSend={false}
      onChange={vi.fn()}
      onSubmit={submit}
    />,
  );
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).disabled).toBe(
    false,
  );
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
  expect(submit).not.toHaveBeenCalled();
});
