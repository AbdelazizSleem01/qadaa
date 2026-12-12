export default function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      <div className="h-44 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      <div className="h-36 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
    </div>
  );
}
