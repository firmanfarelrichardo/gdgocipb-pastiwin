import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-xs font-medium leading-tight transition-colors',
  {
    variants: {
      variant: {
        default: 'border-brand-highlight bg-brand-tint text-primary-hover',
        secondary: 'border-status-plainBorder bg-status-plainBg text-status-plainText',
        route: 'border-status-routeBorder bg-status-routeBg text-status-routeText',
        caution: 'border-status-cautionBorder bg-status-cautionBg text-status-cautionText',
        danger: 'border-status-dangerBorder bg-status-dangerBg text-status-dangerText',
        info: 'border-status-infoBorder bg-status-infoBg text-status-infoText',
        plain: 'border-status-plainBorder bg-status-plainBg text-status-plainText',
        outline: 'border-[rgba(55,53,47,0.14)] bg-white text-ink-secondary',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };

