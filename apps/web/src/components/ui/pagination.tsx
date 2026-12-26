import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

export function usePagination<T>(items: readonly T[], pageSize: number) {
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / Math.max(1, pageSize)));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [currentPage, items, pageSize]);

  return {
    currentPage,
    totalPages,
    totalItems: items.length,
    pageSize,
    paginatedItems,
    setCurrentPage,
  };
}

function buildPageTokens(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const tokens: Array<number | 'ellipsis'> = [1];

  if (currentPage > 3) {
    tokens.push('ellipsis');
  }

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  for (let page = start; page <= end; page += 1) {
    tokens.push(page);
  }

  if (currentPage < totalPages - 2) {
    tokens.push('ellipsis');
  }

  tokens.push(totalPages);
  return tokens;
}

export interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function PaginationBar({
  currentPage,
  totalPages,
  onPageChange,
  className,
}: PaginationBarProps) {
  if (totalPages <= 1) {
    return null;
  }

  const tokens = buildPageTokens(currentPage, totalPages);

  return (
    <nav
      aria-label="Navigasi halaman"
      className={cn('flex items-center justify-center gap-1 pt-2 select-none', className)}
    >
      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        disabled={currentPage <= 1}
        aria-label="Halaman sebelumnya"
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-panel-muted hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
      </button>

      {tokens.map((token, index) => {
        if (token === 'ellipsis') {
          return (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="inline-flex h-9 min-w-[32px] items-center justify-center px-1 font-mono text-xs text-ink-muted"
            >
              ...
            </span>
          );
        }

        const isActive = token === currentPage;
        return (
          <button
            key={token}
            type="button"
            onClick={() => onPageChange(token)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'inline-flex h-9 min-w-[36px] cursor-pointer items-center justify-center rounded-xl px-2.5 text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
              isActive
                ? 'bg-rail font-semibold text-white shadow-surface-1'
                : 'text-ink-secondary hover:bg-pastel-sage/60 hover:text-rail',
            )}
          >
            {token}
          </button>
        );
      })}

      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage >= totalPages}
        aria-label="Halaman berikutnya"
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-panel-muted hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronRight className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
      </button>
    </nav>
  );
}
