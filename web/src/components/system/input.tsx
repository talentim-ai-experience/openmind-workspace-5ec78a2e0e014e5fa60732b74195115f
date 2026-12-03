import type { InputProps } from '../ui/input';
import { Input as UiInput } from '../ui/input';
import { cn } from '../../lib/utils';
export function Input({ className, ...props }: InputProps) {
  return <UiInput {...props} className={cn('om-input', className)} />;
}
