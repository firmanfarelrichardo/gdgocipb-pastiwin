import type * as React from 'react';
import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-lg bg-[#E9EFE8]', className)}
      aria-hidden="true"
      {...props}
    />
  );
}

export { Skeleton };

