import * as React from 'react';
import { cn } from '../../lib/utils';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      className={cn(
        'flex min-h-32 w-full rounded-lg border border-[#d0d7de] bg-white px-4 py-3 text-base text-[#111827] shadow-none outline-none transition focus-visible:border-[#0077B5] focus-visible:ring-4 focus-visible:ring-[#0077B5]/25 placeholder:text-[#6b7280]',
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);

Textarea.displayName = 'Textarea';
