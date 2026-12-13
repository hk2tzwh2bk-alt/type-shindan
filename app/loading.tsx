export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl px-5 pt-4" aria-busy="true" aria-label="読み込み中">
      <div className="mb-5 h-9 w-56 animate-pulse rounded-lg bg-card" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-36 animate-pulse rounded-2xl bg-card" />
        ))}
      </div>
    </div>
  );
}
