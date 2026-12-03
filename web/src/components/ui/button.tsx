import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const BLUE_BUTTON_CLASS_NAME =
  'rounded-full border border-[#0077B5] bg-transparent px-5 py-2.5 text-sm font-medium text-[#0077B5] shadow-none transition-[background,transform] duration-150 active:scale-[0.98] hover:scale-100 hover:bg-[#0077B5]/10 hover:shadow-none';

function getShapeClassName(shape: ButtonProps['shape']) {
  switch (shape) {
    case 'rounded':
      return 'rounded-xl';
    case 'square':
      return 'rounded-none';
    default:
      return 'rounded-full';
  }
}

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-4 focus-visible:ring-ring/70',
  {
    variants: {
      variant: {
        default: BLUE_BUTTON_CLASS_NAME,
        secondary: BLUE_BUTTON_CLASS_NAME,
        ghost:
          'font-medium text-[#4b5563] hover:bg-white/75 hover:text-foreground',
      },
      size: {
        default: 'h-10 px-5',
        sm: 'h-9 rounded-lg px-3.5',
        lg: 'h-11 rounded-lg px-6',
        icon: 'h-10 w-10 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  shape?: 'pill' | 'rounded' | 'square';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, shape = 'pill', ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button';

    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size, className }),
          getShapeClassName(shape),
        )}
        ref={ref}
        {...props}
      />
    );
  },
);

Button.displayName = 'Button';

export { Button, buttonVariants };
