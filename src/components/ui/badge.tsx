import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]',
        secondary: 'border-border bg-secondary text-secondary-foreground',
        destructive:
          'border-red-500/30 bg-red-500/15 text-red-400',
        success:
          'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
        warning:
          'border-amber-500/30 bg-amber-500/15 text-amber-400',
        cyber:
          'border-cyan-500/30 bg-cyan-500/15 text-cyan-400',
        outline: 'border-border text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
