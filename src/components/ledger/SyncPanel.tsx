'use client';

import { useState, useCallback } from 'react';
import { Cloud, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase/client';
import { getUserId, pullScenarios, resolveAllLWW, type LocalScenario } from '@/lib/supabase/sync';
import { useSyncStore } from '@/stores/sync-store';
import { useUiStore } from '@/stores/ui-store';
import { db } from '@/lib/db/dexie';

const STATUS_ICONS = {
  idle: Cloud,
  syncing: Loader2,
  success: CheckCircle,
  error: AlertCircle,
} as const;

const STATUS_LABELS = {
  idle: 'Sincronizar',
  syncing: 'Sincronizando...',
  success: 'Sincronizado',
  error: 'Error de sincronización',
} as const;

export function SyncPanel() {
  const { status, conflictCount, setStatus, setLastSyncAt, setConflictCount } = useSyncStore();
  const { showToast } = useUiStore();
  const [isConfigured] = useState(() => getSupabaseClient() !== null);

  const handleSync = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client || status === 'syncing') return;

    setStatus('syncing');

    try {
      const userId = await getUserId();

      // Pull remote scenarios
      const remoteScenarios = await pullScenarios(client, userId);

      // Load local scenarios from Dexie for LWW comparison
      const localRecords = await db.scenarios.toArray();
      const localScenarios: LocalScenario[] = localRecords.map((r) => ({
        id: r.id,
        name: r.name,
        years: (r.payload as { years?: number }).years ?? 20,
        data: r.payload,
        updatedAt: r.updatedAt,
      }));

      // Resolve conflicts via LWW
      const { conflicts } = resolveAllLWW(localScenarios, remoteScenarios);

      // Report conflicts via toast
      if (conflicts.length > 0) {
        setConflictCount(conflicts.length);
        showToast({
          message: 'Tus cambios fueron sobrescritos por otro dispositivo',
          type: 'warning',
        });
      }

      setStatus('success');
      setLastSyncAt(new Date().toISOString());

      // Reset to idle after a brief delay
      setTimeout(() => {
        setStatus('idle');
        setConflictCount(0);
      }, 3000);
    } catch {
      setStatus('error');
      showToast({
        message: 'No se pudo sincronizar con la nube',
        type: 'error',
      });
    }
  }, [status, setStatus, setLastSyncAt, setConflictCount, showToast]);

  // Hidden entirely when not configured (not disabled)
  if (!isConfigured) return null;

  const StatusIcon = STATUS_ICONS[status];
  const isSpinning = status === 'syncing';

  return (
    <div className="flex items-center gap-2" aria-live="polite">
      <button
        type="button"
        onClick={handleSync}
        disabled={status === 'syncing'}
        className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium
          text-[var(--fg)] bg-[var(--bg-panel)] border border-[var(--muted)]/30
          hover:border-[var(--gold)] transition-colors
          disabled:opacity-50 disabled:cursor-not-allowed
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--gold-focus)] focus-visible:outline-offset-2"
        aria-label={STATUS_LABELS[status]}
      >
        <StatusIcon
          size={16}
          className={isSpinning ? 'animate-spin' : status === 'success' ? 'text-[var(--teal)]' : status === 'error' ? 'text-[var(--red)]' : ''}
        />
        <span>{STATUS_LABELS[status]}</span>
      </button>

      {conflictCount > 0 && (
        <span
          className="rounded-full bg-[var(--red)]/20 px-2 py-0.5 text-xs font-medium text-[var(--red)]"
          aria-label={`${conflictCount} conflicto(s) de sincronización`}
        >
          {conflictCount}
        </span>
      )}
    </div>
  );
}
