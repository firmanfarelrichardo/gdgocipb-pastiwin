import { cn } from '@/lib/utils';

export type BrandLogoVariant = 'mark' | 'horizontal' | 'stacked';
export type BrandLogoTone = 'brand' | 'ink' | 'white' | 'rail';
export type BrandLogoSize = 'sm' | 'md' | 'lg';

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  tone?: BrandLogoTone;
  size?: BrandLogoSize;
  subtitle?: string;
  className?: string;
}

const SIZE_PX: Record<BrandLogoSize, number> = {
  sm: 36,
  md: 42,
  lg: 54,
};

export function BrandLogo({ size = 'md', className }: BrandLogoProps) {
  const px = SIZE_PX[size];

  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center', className)}>
      <img
        src="/assets/brand/logo.svg"
        width={px}
        height={px}
        alt="TemuinRekan"
        decoding="async"
        className="shrink-0 select-none"
      />
    </span>
  );
}
