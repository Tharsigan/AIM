export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading page" className="mx-auto w-full max-w-6xl animate-pulse space-y-6 p-4 sm:p-6">
      <div className="h-8 w-52 rounded-lg bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-slate-200/70" />
        ))}
      </div>
      <div className="h-64 rounded-xl bg-slate-200/70" />
    </div>
  );
}
