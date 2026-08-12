import { forwardRef } from 'react';
import { X, RefreshCw } from 'lucide-react';
import type { FundLookupErrorCode } from '@/lib/funds/types';

export interface ToastProps {
  readonly code: FundLookupErrorCode;
  readonly message: string;
  readonly onRetry: () => void;
  readonly onDismiss: () => void;
}

const ICON_COLORS: Record<FundLookupErrorCode, string> = {
  truncated: 'text-[var(--gold)]',
  no_json: 'text-[var(--red)]',
  bad_json: 'text-[var(--red)]',
  api_error: 'text-[var(--red)]',
};

export const Toast = forwardRef<HTMLDivElement, ToastProps>(
  ({ code, message, onRetry, onDismiss }, ref) => (
    <div
      ref={ref}
      role="alert"
      aria-live="assertive"
      className="flex items-start gap-3 rounded-lg border border-[var(--red)]/30 bg-[var(--bg-panel)] p-4 shadow-lg"
    >
      <div className={`flex-shrink-0 ${ICON_COLORS[code]}`}>
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" x2="12" y1="8" y2="12" />
          <line x1="12" x2="12.01" y1="16" y2="16" />
        </svg>
      </div>

      <div className="flex-1">
        <p className="text-sm text-[var(--fg)]">{message}</p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[var(--gold)] hover:opacity-80 transition-colors"
            aria-label="Reintentar búsqueda"
          >
            <RefreshCw size={12} />
            Reintentar
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[var(--muted)] hover:text-[var(--fg)] transition-colors"
            aria-label="Cerrar notificación"
          >
            <X size={12} />
            Cerrar
          </button>
        </div>
      </div>
    </div>
  ),
);
Toast.displayName = 'Toast';
