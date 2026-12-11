import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[var(--bg-user-bubble)] text-[var(--text-primary)]',
        mint: 'bg-[var(--mint-bg)] text-[var(--mint-text)]',
        peach: 'bg-[var(--peach-bg)] text-[var(--peach-text)]',
        sky: 'bg-[var(--sky-bg)] text-[var(--sky-text)]',
        amber: 'bg-[var(--amber-bg)] text-[var(--amber-text)]',
        outline:
          'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
