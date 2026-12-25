import { Skeleton } from '@/components/ui/skeleton';

export interface LoadingSkeletonProps {
  label?: string;
  variant?: 'cards' | 'split' | 'list' | 'document';
  count?: number;
}

export function LoadingSkeleton({
  label = 'Memuat data workspace...',
  variant = 'cards',
  count = 3,
}: LoadingSkeletonProps) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="min-w-0 space-y-4">
      <p className="text-xs font-medium text-ink-muted">{label}</p>

      {variant === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: count }).map((_, idx) => (
            <div
              key={idx}
              className="space-y-4 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-9 w-9 rounded-xl" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-5 w-3/4 rounded-lg" />
                <Skeleton className="h-3.5 w-1/2 rounded-lg" />
              </div>
              <div className="flex gap-2 pt-2">
                <Skeleton className="h-9 flex-1 rounded-full" />
                <Skeleton className="h-9 w-9 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {variant === 'split' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-3 xl:col-span-5">
            {Array.from({ length: count }).map((_, idx) => (
              <div
                key={idx}
                className="space-y-2.5 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-2/3 rounded" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-full rounded" />
                <Skeleton className="h-3.5 w-4/5 rounded" />
              </div>
            ))}
          </div>
          <div className="space-y-4 rounded-[24px] bg-panel-muted p-6 xl:col-span-7">
            <Skeleton className="h-6 w-1/2 rounded-lg" />
            <Skeleton className="h-4 w-1/3 rounded" />
            <Skeleton className="h-44 w-full rounded-2xl" />
            <div className="flex justify-between gap-2">
              <Skeleton className="h-9 w-32 rounded-full" />
              <Skeleton className="h-9 w-36 rounded-full" />
            </div>
          </div>
        </div>
      ) : null}

      {variant === 'list' ? (
        <div className="space-y-3">
          {Array.from({ length: count }).map((_, idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Skeleton className="h-5 w-52 rounded-lg" />
                <Skeleton className="h-8 w-28 rounded-full" />
              </div>
              <Skeleton className="h-20 w-full rounded-2xl" />
            </div>
          ))}
        </div>
      ) : null}

      {variant === 'document' ? (
        <div className="mx-auto max-w-4xl space-y-5 rounded-[24px] border border-[rgba(55,53,47,0.08)] bg-white p-6 sm:p-10">
          <div className="flex items-center justify-between gap-4 border-b border-[rgba(55,53,47,0.08)] pb-5">
            <Skeleton className="h-7 w-40 rounded-lg" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <Skeleton className="h-8 w-2/3 rounded-lg" />
          <Skeleton className="h-[420px] w-full rounded-2xl" />
        </div>
      ) : null}
    </div>
  );
}
