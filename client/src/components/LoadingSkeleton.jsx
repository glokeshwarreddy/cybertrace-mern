export const LoadingSkeleton = ({ rows = 4, className = '' }) => (
  <div className={`space-y-3 ${className}`} role="status" aria-label="Loading content">
    {Array.from({ length: rows }).map((_, idx) => (
      <div
        key={idx}
        className="h-12 animate-pulse rounded-lg border border-slate-800 bg-slate-800/50"
      />
    ))}
    <span className="sr-only">Loading...</span>
  </div>
);

export const StatCardSkeleton = () => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
    {Array.from({ length: 6 }).map((_, idx) => (
      <div
        key={idx}
        className="h-28 animate-pulse rounded-xl border border-slate-800 bg-slate-800/40"
      />
    ))}
  </div>
);
