import { type ReactNode } from 'react';

interface LiveRegionProps {
  readonly children?: ReactNode;
  readonly mode?: 'polite' | 'assertive';
}

export function LiveRegion({ children, mode = 'polite' }: LiveRegionProps) {
  return (
    <div
      role="status"
      aria-live={mode}
      aria-atomic="true"
      className="sr-only"
    >
      {children}
    </div>
  );
}
