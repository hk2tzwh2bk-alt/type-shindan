import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-16">
      <h1 className="font-display text-3xl">ページが見つかりません</h1>
      <Link href="/" className="btn btn-quiet">
        トップに戻る
      </Link>
    </main>
  );
}
