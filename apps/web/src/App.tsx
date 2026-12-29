import { HealthPanel } from './features/health/HealthPanel';

export function App() {
  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <main className="mx-auto max-w-lg px-4 py-10 sm:py-20">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">SyncBoard</h1>
        <HealthPanel />
      </main>
    </div>
  );
}
