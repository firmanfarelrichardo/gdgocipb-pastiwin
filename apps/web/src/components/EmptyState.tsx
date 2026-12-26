import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_VISUAL_ASSETS } from '@/components/brand';
import { Button } from '@/components/ui/button';

export interface EmptyStateAction {
  label: string;
  to?: string;
  onClick?: () => void;
  variant?: 'default' | 'secondary';
}

export interface EmptyStateProps {
  title: string;
  description: string;
  primaryAction?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  showIllustration?: boolean;
  children?: ReactNode;
}

export function EmptyState({
  title,
  description,
  primaryAction,
  secondaryAction,
  showIllustration = false,
  children,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[24px] border border-[rgba(55,53,47,0.09)] bg-white px-6 py-11 text-center shadow-surface-1">
      {showIllustration ? (
        <img
          src={BRAND_VISUAL_ASSETS.emptyStateWorkspace.src}
          width={BRAND_VISUAL_ASSETS.emptyStateWorkspace.width}
          height={BRAND_VISUAL_ASSETS.emptyStateWorkspace.height}
          alt={BRAND_VISUAL_ASSETS.emptyStateWorkspace.alt}
          decoding="async"
          className="mb-4 h-auto w-40 rounded-xl bg-white"
        />
      ) : null}

      <h2 className="text-base font-semibold text-ink-primary">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">{description}</p>

      {primaryAction || secondaryAction ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {primaryAction ? (
            primaryAction.to ? (
              <Button
                asChild
                size="sm"
                variant={primaryAction.variant ?? 'default'}
                className="min-h-[44px] rounded-full px-5 sm:min-h-[38px]"
              >
                <Link to={primaryAction.to}>{primaryAction.label}</Link>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant={primaryAction.variant ?? 'default'}
                className="min-h-[44px] rounded-full px-5 sm:min-h-[38px]"
                onClick={primaryAction.onClick}
              >
                {primaryAction.label}
              </Button>
            )
          ) : null}

          {secondaryAction ? (
            secondaryAction.to ? (
              <Button
                asChild
                size="sm"
                variant={secondaryAction.variant ?? 'secondary'}
                className="min-h-[44px] rounded-full px-5 sm:min-h-[38px]"
              >
                <Link to={secondaryAction.to}>{secondaryAction.label}</Link>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant={secondaryAction.variant ?? 'secondary'}
                className="min-h-[44px] rounded-full px-5 sm:min-h-[38px]"
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.label}
              </Button>
            )
          ) : null}
        </div>
      ) : null}

      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
