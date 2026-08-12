'use client';

import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { Horizon } from '@/components/ledger/Horizon';
import { IndexCard } from '@/components/ledger/IndexCard';
import { InflationGrid } from '@/components/ledger/InflationGrid';
import { ScenarioList } from '@/components/ledger/ScenarioList';
import { useScenarioStore } from '@/stores/scenario-store';
import { createIndexId } from '@/lib/simulation/types';
import { hydrateStores } from '@/lib/persistence/hydrate';

export function CalculatorIsland() {
  const [hydrated, setHydrated] = useState(false);
  const indices = useScenarioStore((s) => s.indices);
  const addIndex = useScenarioStore((s) => s.addIndex);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    hydrateStores().then((fn) => {
      cleanup = fn;
      setHydrated(true);
    });
    return () => cleanup?.();
  }, []);

  const handleAddIndex = () => {
    addIndex({
      id: createIndexId(`idx-${Date.now()}`),
      name: 'Nuevo Índice',
      initial: 0,
      annualRate: 8,
      phases: [],
    });
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] text-[var(--muted)]">
        Cargando...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg-page)]">
      {/* Sidebar */}
      <aside className="w-[360px] shrink-0 border-r border-[var(--border)] bg-[var(--bg-panel)] p-4 max-lg:w-full max-lg:border-r-0 max-lg:border-b">
        <ScenarioList />
        <Horizon />
        <InflationGrid />
      </aside>

      {/* Main */}
      <main className="flex-1 p-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg text-[var(--fg)]">Índices</h2>
          <IconButton
            icon={<Plus size={16} />}
            label="Añadir índice"
            onClick={handleAddIndex}
            className="text-[var(--muted)] hover:text-[var(--fg)]"
          />
        </div>
        <div className="space-y-4">
          {indices.map((idx) => (
            <IndexCard key={idx.id} indexId={idx.id} />
          ))}
        </div>
      </main>
    </div>
  );
}
