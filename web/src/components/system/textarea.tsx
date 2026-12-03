import type { Ref } from 'react';
import {
  Textarea as UiTextarea,
  type TextareaProps as UiTextareaProps,
} from '../ui/textarea';
import { cn } from '../../lib/utils';

export type TextareaProps = UiTextareaProps & {
  ref?: Ref<HTMLTextAreaElement>;
};

export function Textarea({ className, ...props }: TextareaProps) {
  return (
    <UiTextarea
      className={cn(
        'min-h-32 rounded-lg border-[#d0d7de] bg-white px-4 py-3 text-base text-[#111827] shadow-none placeholder:text-[#6b7280]',
        className,
      )}
      {...props}
    />
  );
}
