import type { Metadata } from "next";
import Link from "next/link";
import { listQuizzes, dbConfigured } from "@/lib/db";
import { QuizGrid } from "@/components/QuizCard";
import { SAMPLE_CARDS } from "@/lib/sampleCards";

export const metadata: Metadata = { title: "みんなの診断" };

const PER_PAGE = 24;

type Props = { searchParams: Promise<{ q?: string; sort?: string; page?: string }> };

export default async function ExplorePage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const sort = sp.sort === "popular" ? "popular" : "new";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  // 次のページがあるか知るため1件多く取る
  let rows: Awaited<ReturnType<typeof listQuizzes>> = [];
  let failed = !dbConfigured();
  try {
    rows = await listQuizzes({ sort, query: q, limit: PER_PAGE + 1, offset: (page - 1) * PER_PAGE });
  } catch (e) {
    console.error(e);
    failed = true;
  }
  const items = rows.slice(0, PER_PAGE);
  const hasNext = rows.length > PER_PAGE;
  const href = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string | number | undefined> = { q: q || undefined, sort: sort === "new" ? undefined : sort, page: undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && !(k === "page" && String(v) === "1")) p.set(k, String(v));
    const s = p.toString();
    return s ? `/explore?${s}` : "/explore";
  };

  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <h1 className="font-display text-3xl sm:text-4xl">みんなの診断</h1>

      <form action="/explore" className="mt-6 flex max-w-xl gap-2" role="search">
        {sort !== "new" && <input type="hidden" name="sort" value={sort} />}
        <input
          className="field"
          type="search"
          name="q"
          defaultValue={q}
          maxLength={60}
          placeholder="タイトルや説明で探す"
          aria-label="診断を探す"
        />
        <button className="btn btn-primary shrink-0">探す</button>
      </form>

      <div className="mt-6 flex items-center gap-1" role="tablist" aria-label="並び順">
        {(
          [
            ["new", "新着順"],
            ["popular", "回答の多い順"],
          ] as const
        ).map(([v, label]) => (
          <Link
            key={v}
            href={href({ sort: v === "new" ? undefined : v })}
            role="tab"
            aria-selected={sort === v}
            className={`rounded-full px-4 py-1.5 text-sm font-bold ${sort === v ? "bg-ink text-white" : "text-mute hover:text-ink"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="mt-6">
        {items.length > 0 ? (
          <QuizGrid items={items} />
        ) : q && !failed ? (
          <div className="rounded-2xl bg-card p-6">
            <p className="font-bold">「{q}」に当てはまる診断はありません。</p>
            <p className="mt-1 text-sm text-mute">短い言葉で探し直すか、その診断を自分で作ってみてください。</p>
            <Link href="/new" className="btn btn-primary mt-4">
              診断を作る
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl bg-card p-6">
              <p className="font-bold">{failed ? "診断の一覧を読み込めませんでした。" : "まだ公開された診断がありません。"}</p>
              <p className="mt-1 text-sm text-mute">
                {failed ? "少し待ってから再読み込みしてください。" : "最初の診断を作って公開すると、ここに並びます。"}
              </p>
              <Link href="/new" className="btn btn-primary mt-4">
                診断を作る
              </Link>
            </div>
            <div>
              <h2 className="mb-3 font-bold">サンプルの診断</h2>
              <QuizGrid items={SAMPLE_CARDS} />
            </div>
          </div>
        )}
      </div>

      {(page > 1 || hasNext) && (
        <nav className="mt-8 flex justify-between" aria-label="ページ">
          {page > 1 ? (
            <Link className="btn btn-quiet" href={href({ page: page - 1 })}>
              前の{PER_PAGE}件
            </Link>
          ) : (
            <span />
          )}
          {hasNext && (
            <Link className="btn btn-quiet" href={href({ page: page + 1 })}>
              次の{PER_PAGE}件
            </Link>
          )}
        </nav>
      )}
    </main>
  );
}
