import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex min-h-[44px] w-full rounded-[10px] border border-[rgba(55,53,47,0.14)] bg-white px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-ink-primary focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:opacity-50 sm:min-h-[40px] sm:h-10',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };

