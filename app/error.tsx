"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-16">
      <h1 className="font-display text-3xl">読み込めませんでした</h1>
      <button className="btn btn-quiet" onClick={reset}>
        再読み込み
      </button>
    </main>
  );
}
