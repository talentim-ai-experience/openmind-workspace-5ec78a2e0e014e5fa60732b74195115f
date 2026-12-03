import * as React from 'react';
import { cn } from '../../lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => (
    <input
      className={cn(
        'flex h-12 w-full rounded-lg border border-[#d0d7de] bg-white px-4 text-base text-[#111827] shadow-none outline-none transition focus-visible:border-[#0077B5] focus-visible:ring-4 focus-visible:ring-[#0077B5]/25 placeholder:text-[#6b7280]',
        className,
      )}
      ref={ref}
      type={type}
      {...props}
    />
  ),
);

Input.displayName = 'Input';
