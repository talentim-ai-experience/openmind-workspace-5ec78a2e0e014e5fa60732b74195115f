import type { ButtonProps } from '../ui/button';
import { Button as UiButton } from '../ui/button';
import { cn } from '../../lib/utils';
export function Button({ className, ...props }: ButtonProps) {
  return <UiButton {...props} className={cn('om-button', className)} />;
}
