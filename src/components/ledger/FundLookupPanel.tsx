'use client';

import { useState, useCallback, useRef } from 'react';
import { Search } from 'lucide-react';
import { lookupFundClient } from '@/lib/funds/lookup-client';
import type { FundLookupSuccess, FundLookupError } from '@/lib/funds/types';
import { Toast } from '@/components/ui/Toast';
import { LiveRegion } from '@/components/ui/LiveRegion';

const DEBOUNCE_MS = 1000;

interface FundLookupPanelProps {
  readonly onApply: (result: FundLookupSuccess) => void;
  readonly apiKeyConfigured: boolean;
}

export function FundLookupPanel({ onApply, apiKeyConfigured }: FundLookupPanelProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<FundLookupError | null>(null);
  const lastClickRef = useRef(0);
  const lastQueryRef = useRef('');

  const handleLookup = useCallback(async (sourceQuery?: string) => {
    const name = sourceQuery ?? query;
    if (!name.trim() || !apiKeyConfigured || loading) return;

    // Debounce check
    const now = Date.now();
    if (now - lastClickRef.current < DEBOUNCE_MS) return;
    lastClickRef.current = now;
    lastQueryRef.current = name;

    setLoading(true);
    setError(null);

    try {
      const result = await lookupFundClient(name);
      if (result.ok) {
        onApply(result.data);
      } else {
        setError(result);
      }
    } catch {
      setError({
        ok: false,
        code: 'api_error',
        message: 'No se pudo contactar con el servicio de análisis. Inténtalo de nuevo.',
      });
    } finally {
      setLoading(false);
    }
  }, [query, apiKeyConfigured, loading, onApply]);

  const handleRetry = useCallback(() => {
    handleLookup(lastQueryRef.current);
  }, [handleLookup]);

  const handleDismiss = useCallback(() => {
    setError(null);
  }, []);

  const isDisabled = !query.trim() || !apiKeyConfigured || loading;

  return (
    <div className="rounded-lg border border-[#3A4650] bg-[var(--bg-panel)] p-4">
      <h3 className="mb-3 text-sm font-semibold text-[var(--fg)]">
        Buscar fondo
      </h3>

      <div className="flex gap-2">
        <label htmlFor="fund-search" className="sr-only">
          Nombre del fondo o índice
        </label>
        <input
          id="fund-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ej: Vanguard Global Stock Index"
          className="flex-1 rounded border border-[#3A4650] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--muted)] focus:border-[var(--gold-focus)] focus:outline-none"
          aria-label="Nombre del fondo"
          disabled={loading}
        />
        <button
          type="button"
          onClick={() => handleLookup()}
          disabled={isDisabled}
          title={!apiKeyConfigured ? 'Clave de Anthropic no configurada' : !query.trim() ? 'Escribe el nombre del fondo' : loading ? 'Buscando...' : 'Buscar'}
          className="inline-flex items-center gap-1 rounded bg-[var(--gold)] px-3 py-2 text-sm font-medium text-[var(--bg-page)] transition-opacity hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Buscar"
        >
          <Search size={16} />
          Buscar
        </button>
      </div>

      {!apiKeyConfigured && (
        <p className="mt-2 text-xs text-[var(--muted)]">
          🔑 Clave no configurada: establece ANTHROPIC_API_KEY en el servidor.
        </p>
      )}

      {error && (
        <div className="mt-3">
          <Toast
            code={error.code}
            message={error.message}
            onRetry={handleRetry}
            onDismiss={handleDismiss}
          />
        </div>
      )}

      <LiveRegion>
        {loading && 'Buscando fondo...'}
        {error && `Error: ${error.message}`}
      </LiveRegion>
    </div>
  );
}
