import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';

export function Tooltip({
  content,
  children,
  className,
  side = 'top',
  align = 'center',
  portal = false,
}: {
  content: ReactNode;
  children: ReactNode;
  className?: string;
  side?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
  portal?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [portalStyle, setPortalStyle] = useState<CSSProperties | null>(null);

  useLayoutEffect(() => {
    if (!portal || !visible || !triggerRef.current) {
      setPortalStyle(null);
      return;
    }

    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 8;
    const top = side === 'bottom' ? rect.bottom + gap : rect.top - gap;
    const rawLeft =
      align === 'start' ? rect.left : align === 'end' ? rect.right : rect.left + rect.width / 2;
    const left = Math.max(12, Math.min(window.innerWidth - 12, rawLeft));
    const translateX = align === 'start' ? '0%' : align === 'end' ? '-100%' : '-50%';
    const translateY = side === 'bottom' ? '0%' : '-100%';

    setPortalStyle({
      position: 'fixed',
      top,
      left,
      transform: `translate(${translateX}, ${translateY})`,
    });
  }, [align, portal, side, visible]);

  if (!content) return <>{children}</>;

  const sideClass = side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';
  const alignClass =
    align === 'start'
      ? 'left-0'
      : align === 'end'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  const bubbleClass =
    'pointer-events-none z-50 w-max max-w-64 rounded-xl bg-[var(--text-primary)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--bg-surface)] shadow-md';

  return (
    <span
      ref={triggerRef}
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && portal && portalStyle && typeof document !== 'undefined'
        ? createPortal(
            <span className={bubbleClass} style={portalStyle}>
              {content}
            </span>,
            document.body,
          )
        : null}
      {visible && !portal ? (
        <span className={cn('absolute', bubbleClass, sideClass, alignClass)}>{content}</span>
      ) : null}
    </span>
  );
}
