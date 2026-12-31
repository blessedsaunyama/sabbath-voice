export default function Loading() {
  return (
    <div className="sv-container space-y-6 py-12" aria-busy="true" aria-label="Loading">
      <div className="sv-skeleton h-10 w-64" />
      <div className="sv-skeleton h-4 w-96 max-w-full" />
      <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="sv-card p-4">
            <div className="sv-skeleton aspect-[16/10] w-full" />
            <div className="sv-skeleton mt-4 h-5 w-4/5" />
            <div className="sv-skeleton mt-2 h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
