import { type ReactNode, useState } from 'react';

import { cn } from '@/lib/utils';

export function Tooltip({
  content,
  children,
  className,
  side = 'top',
  align = 'center',
}: {
  content: ReactNode;
  children: ReactNode;
  className?: string;
  side?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
}) {
  const [visible, setVisible] = useState(false);

  if (!content) return <>{children}</>;

  const sideClass = side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';
  const alignClass =
    align === 'start'
      ? 'left-0'
      : align === 'end'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible ? (
        <span
          className={cn(
            'pointer-events-none absolute z-50 w-max max-w-64 rounded-xl bg-[var(--text-primary)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--bg-surface)] shadow-md',
            sideClass,
            alignClass,
          )}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
