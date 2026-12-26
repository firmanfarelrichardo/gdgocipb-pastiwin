import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-medium transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-brand-glow hover:-translate-y-[1px] hover:bg-primary-hover active:translate-y-0',
        secondary:
          'border border-[rgba(55,53,47,0.12)] bg-white/85 text-ink-primary shadow-surface-1 hover:bg-white hover:border-[rgba(55,53,47,0.2)] active:bg-[#F8FAF7]',
        outline:
          'border border-[rgba(55,53,47,0.14)] bg-white text-ink-primary hover:bg-[#F8FAF7] active:bg-[#F5F9F4]',
        ghost: 'text-ink-secondary hover:bg-brand-tint/60 hover:text-primary-hover active:bg-brand-tint',
        destructive:
          'border border-status-dangerBorder bg-status-dangerBg/50 text-status-dangerText hover:bg-status-dangerBg active:bg-status-dangerBg/80',
        destructiveSolid:
          'bg-destructive text-destructive-foreground shadow-surface-1 hover:bg-destructive/90 active:bg-destructive',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-[44px] px-4 py-2 sm:min-h-[40px] sm:h-10',
        sm: 'min-h-[44px] rounded-[8px] px-3 text-[13px] sm:min-h-[34px] sm:h-8',
        lg: 'min-h-[44px] rounded-xl px-6 text-[15px]',
        icon: 'min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] sm:h-10 sm:w-10',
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
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };

