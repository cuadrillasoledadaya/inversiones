import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Landmark } from 'lucide-react';

export default function Page() {
  return (
    <main className="min-h-screen bg-[var(--bg-page)] p-6 text-[var(--fg)] font-sans">
      <Panel title="Phase 0b OK" icon={<Landmark size={15} />}>
        <p className="text-sm text-[var(--muted)]">
          Scaffold completo. UI primitives listas. Phase 0b passed.
        </p>
        <div className="mt-3">
          <Button variant="primary">Test Button</Button>
        </div>
      </Panel>
    </main>
  );
}
