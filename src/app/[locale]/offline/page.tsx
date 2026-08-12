export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-page)] p-6 text-[var(--fg)] font-sans">
      <h1 className="mb-2 font-display text-2xl text-[var(--gold)]">Sin conexión</h1>
      <p className="text-sm text-[var(--muted)]">
        No hay conexión a internet. Los datos se guardan localmente y se sincronizarán cuando vuelvas a estar en línea.
      </p>
    </main>
  );
}
