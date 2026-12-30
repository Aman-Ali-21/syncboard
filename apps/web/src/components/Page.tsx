import type { ReactNode } from 'react';

/** Centred page for everything except the board itself. */
export function Page({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-10 sm:py-16">
      <title>{`${title} · SyncBoard`}</title>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}

export function Loading() {
  return (
    <p role="status" className="p-6 text-stone-600 dark:text-stone-400">
      Loading…
    </p>
  );
}
