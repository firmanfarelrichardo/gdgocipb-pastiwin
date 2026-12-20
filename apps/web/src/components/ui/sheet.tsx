import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

const Sheet = DialogPrimitive.Root;
const SheetTrigger = DialogPrimitive.Trigger;
const SheetClose = DialogPrimitive.Close;
const SheetPortal = DialogPrimitive.Portal;

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    className={cn(
      'fixed inset-0 z-50 bg-[#1E2823]/35 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      className,
    )}
    {...props}
    ref={ref}
  />
));
SheetOverlay.displayName = DialogPrimitive.Overlay.displayName;

const sheetVariants = cva(
  'fixed z-50 flex flex-col gap-4 bg-white p-5 shadow-surface-2 transition ease-in-out data-[state=closed]:duration-200 data-[state=open]:duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out',
  {
    variants: {
      side: {
        top: 'inset-x-0 top-0 max-h-[85dvh] border-b border-[rgba(55,53,47,0.08)] data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top',
        bottom:
          'inset-x-0 bottom-0 max-h-[85dvh] border-t border-[rgba(55,53,47,0.08)] data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
        left: 'data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left',
        right: 'data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right',
      },
      floating: {
        true: '',
        false: '',
      },
    },
    compoundVariants: [
      {
        side: 'left',
        floating: false,
        className:
          'inset-y-0 left-0 h-[100dvh] w-[85vw] max-w-[280px] border-r border-[rgba(55,53,47,0.08)]',
      },
      {
        side: 'right',
        floating: false,
        className:
          'inset-y-0 right-0 h-[100dvh] w-[85vw] max-w-sm border-l border-[rgba(55,53,47,0.08)]',
      },
      {
        side: 'left',
        floating: true,
        className:
          'left-3 top-3 sm:left-4 sm:top-4 h-fit max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-1.5rem),276px)] sm:w-[280px] overflow-hidden rounded-[22px] border border-white/[0.12] shadow-[0_24px_60px_-18px_rgba(12,24,19,0.58),0_8px_22px_-8px_rgba(12,24,19,0.32)]',
      },
      {
        side: 'right',
        floating: true,
        className:
          'right-3 top-3 sm:right-4 sm:top-4 h-fit max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-1.5rem),340px)] overflow-hidden rounded-[22px] border border-[rgba(55,53,47,0.1)] shadow-[0_24px_60px_-18px_rgba(12,24,19,0.28)]',
      },
    ],
    defaultVariants: {
      side: 'left',
      floating: false,
    },
  },
);

interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    VariantProps<typeof sheetVariants> {
  tone?: 'light' | 'rail';
}

const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(({ side = 'left', floating = false, tone = 'light', className, children, ...props }, ref) => (
  <SheetPortal>
    <SheetOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(sheetVariants({ side, floating }), className)}
      {...props}
    >
      {children}
      <DialogPrimitive.Close
        aria-label="Tutup panel"
        className={cn(
          'absolute right-3.5 top-3.5 inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none',
          tone === 'rail'
            ? 'text-rail-muted hover:bg-rail-surface hover:text-white focus-visible:ring-2 focus-visible:ring-white/60'
            : 'text-ink-muted hover:bg-brand-tint/60 hover:text-ink-primary focus-visible:ring-4 focus-visible:ring-primary/20',
        )}
      >
        <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </SheetPortal>
));
SheetContent.displayName = DialogPrimitive.Content.displayName;

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col space-y-1.5 pr-8 text-left', className)} {...props} />
);
SheetHeader.displayName = 'SheetHeader';

const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('mt-auto flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
    {...props}
  />
);
SheetFooter.displayName = 'SheetFooter';

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-base font-semibold text-ink-primary', className)}
    {...props}
  />
));
SheetTitle.displayName = DialogPrimitive.Title.displayName;

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn('text-sm text-ink-muted', className)} {...props} />
));
SheetDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
};

