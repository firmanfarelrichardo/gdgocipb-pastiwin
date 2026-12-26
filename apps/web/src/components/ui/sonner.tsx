import { Toaster as Sonner, type ToasterProps } from 'sonner';

function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            'rounded-xl border border-[rgba(55,53,47,0.10)] bg-white text-ink-primary shadow-surface-2 font-sans',
          title: 'text-sm font-medium text-ink-primary',
          description: 'text-xs text-ink-muted',
          actionButton: 'rounded-[8px] bg-primary text-primary-foreground font-medium',
          cancelButton: 'rounded-[8px] bg-surface-subtle text-ink-secondary',
        },
      }}
      {...props}
    />
  );
}

export { Toaster };

