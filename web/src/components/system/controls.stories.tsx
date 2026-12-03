import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Input, Textarea } from './index';
const meta = { title: 'System/Controls', component: Button } satisfies Meta<
  typeof Button
>;
export default meta;
export const Default: StoryObj<typeof meta> = {
  args: { children: 'Continue' },
};
export const FormControls = () => (
  <div style={{ width: 320, display: 'grid', gap: 16 }}>
    <Input aria-label="Email" placeholder="you@example.com" />
    <Textarea aria-label="Message" placeholder="What’s on your mind?" />
    <Button disabled>Continue</Button>
  </div>
);
