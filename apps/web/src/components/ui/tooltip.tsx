import { type ReactNode, useState } from 'react';

import { cn } from '@/lib/utils';

export function Tooltip({
  content,
  children,
  className,
}: {
  content: string;
  children: ReactNode;
  className?: string;
}) {
  const [visible, setVisible] = useState(false);

  if (!content) return <>{children}</>;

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
        <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-max max-w-64 -translate-x-1/2 rounded-xl bg-[var(--text-primary)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--bg-surface)] shadow-md">
          {content}
        </span>
      ) : null}
    </span>
  );
}
