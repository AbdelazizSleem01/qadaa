export default function Loading() {
  return (
    <div className="min-h-screen pb-20 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
            <div className="h-5 w-20 animate-pulse rounded-lg bg-[var(--surface-muted)]" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
            <div className="h-9 w-9 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-5 sm:py-7">
        <div className="h-24 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-44 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-36 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      </main>
    </div>
  );
}
