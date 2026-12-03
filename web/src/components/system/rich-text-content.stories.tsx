import type { Meta, StoryObj } from '@storybook/react-vite';
import { RichTextContent } from './rich-text-content';

const meta = {
  title: 'System/RichTextContent',
  component: RichTextContent,
  tags: ['autodocs'],
  args: {
    content:
      '## Senior engineer\n\nOwn **production systems** and mentor the team.\n\n- TypeScript\n- Distributed systems\n- Clear communication',
  },
  decorators: [
    (Story) => (
      <div className="w-[720px] max-w-[90vw] rounded-lg bg-white p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RichTextContent>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Compact: Story = {
  args: {
    variant: 'compact',
  },
};
