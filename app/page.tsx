import Link from "next/link";
import { SAMPLES } from "@/lib/samples";
import { simulate, withCalibration } from "@/lib/engine";
import { dbConfigured, listQuizzes, type QuizSummary } from "@/lib/db";
import { BalanceDemo } from "@/components/BalanceDemo";
import { QuizGrid } from "@/components/QuizCard";
import { SAMPLE_CARDS } from "@/lib/sampleCards";

const PER_PAGE = 24;
const DEMO_ID = "sample-kyujitsu";

type Sort = "new" | "popular";
type Props = { searchParams: Promise<{ q?: string; sort?: string; page?: string }> };

function demoRates() {
  const base = SAMPLES[DEMO_ID];
  // 標準化なしの素の点数で偏りを見せ、調整後と比べる
  const def = withCalibration({ ...base, settings: { ...base.settings, standardize: false, balance: true } });
  return {
    before: simulate(def, 3000, 7, { ...def.settings, balance: false }).rate,
    after: simulate(def, 3000, 7).rate,
  };
}

async function safeList(opts: Parameters<typeof listQuizzes>[0]): Promise<{ rows: QuizSummary[]; failed: boolean }> {
  if (!dbConfigured()) return { rows: [], failed: true };
  try {
    return { rows: await listQuizzes(opts), failed: false };
  } catch (e) {
    console.error(e);
    return { rows: [], failed: true };
  }
}

function makeHref(base: { q: string; sort: Sort }) {
  return (patch: { q?: string; sort?: Sort; page?: number }) => {
    const m = { ...base, page: 1, ...patch };
    const p = new URLSearchParams();
    if (m.q) p.set("q", m.q);
    if (m.sort !== "new") p.set("sort", m.sort);
    if (m.page > 1) p.set("page", String(m.page));
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };
}

export default async function Home({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const sort: Sort = sp.sort === "popular" ? "popular" : "new";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const href = makeHref({ q, sort });
  const isHome = !q && page === 1;

  // 次のページがあるか知るため1件多く取る
  const [main, ranking] = await Promise.all([
    safeList({ sort, query: q, limit: PER_PAGE + 1, offset: (page - 1) * PER_PAGE }),
    isHome && sort === "new" ? safeList({ sort: "popular", limit: 5 }) : Promise.resolve({ rows: [], failed: false }),
  ]);
  const items = main.rows.slice(0, PER_PAGE);
  const hasNext = main.rows.length > PER_PAGE;
  const ranked = ranking.rows.filter((r) => r.playCount > 0);

  return (
    <main className="mx-auto max-w-5xl px-5 pt-4">
      <form action="/" role="search" className="mb-6 flex gap-2 sm:hidden">
        <input className="field" type="search" name="q" defaultValue={q} maxLength={60} placeholder="診断を探す" aria-label="診断を探す" />
        <button className="btn btn-primary shrink-0">探す</button>
      </form>

      <div className={`grid gap-10 ${ranked.length > 0 ? "lg:grid-cols-[1fr_17rem]" : ""}`}>
        <section aria-labelledby="list-heading" className="min-w-0">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            {q ? (
              <h1 id="list-heading" className="text-xl font-bold">
                「{q}」の診断
                <Link href={href({ q: "" })} className="ml-3 text-sm font-medium text-mute underline underline-offset-4 hover:text-ink">
                  検索をやめる
                </Link>
              </h1>
            ) : (
              <h1 id="list-heading" className="font-display text-2xl sm:text-3xl">
                みんなのタイプ診断
              </h1>
            )}
            <div className="flex gap-1" role="tablist" aria-label="並び順">
              {(
                [
                  ["new", "新着"],
                  ["popular", "人気"],
                ] as const
              ).map(([v, label]) => (
                <Link
                  key={v}
                  href={href({ sort: v })}
                  role="tab"
                  aria-selected={sort === v}
                  className={`rounded-full px-4 py-1.5 text-sm font-bold ${sort === v ? "bg-ink text-white" : "text-mute hover:text-ink"}`}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>

          {items.length > 0 ? (
            <QuizGrid items={items} />
          ) : main.failed ? (
            <EmptyState title="診断の一覧を読み込めませんでした。" body="少し待ってから再読み込みしてください。下のサンプル診断は答えられます。" showSamples />
          ) : q ? (
            <EmptyState title={`「${q}」に当てはまる診断はありません。`} body="短い言葉で探し直すか、その診断を自分で作ってみてください。" />
          ) : (
            <EmptyState title="まだ公開された診断がありません。" body="最初の診断を作って公開すると、ここに並びます。それまではサンプル診断に答えられます。" showSamples />
          )}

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
        </section>

        {ranked.length > 0 && (
          <aside aria-labelledby="ranking-heading" className="order-first lg:order-none lg:pt-1">
            <h2 id="ranking-heading" className="mb-3 font-bold">
              よく答えられている診断
            </h2>
            <ol className="divide-y divide-line rounded-2xl bg-card">
              {ranked.map((r, i) => (
                <li key={r.id}>
                  <Link href={`/q/${encodeURIComponent(r.id)}`} className="grid grid-cols-[1.75rem_1fr] items-baseline gap-2 px-4 py-3 hover:bg-cobalt-soft">
                    <span className={`font-display text-xl tabular-nums ${i < 3 ? "text-cobalt" : "text-mute"}`}>{i + 1}</span>
                    <span className="min-w-0">
                      <span className="block leading-snug font-bold">{r.title}</span>
                      <span className="text-xs text-mute tabular-nums">{r.playCount.toLocaleString("ja-JP")}回答</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <Link href={href({ sort: "popular" })} className="mt-3 inline-block text-sm font-bold text-cobalt underline-offset-4 hover:underline">
              人気順ですべて見る
            </Link>
          </aside>
        )}
      </div>

      {isHome && <CreatorSection />}
    </main>
  );
}

function EmptyState({ title, body, showSamples }: { title: string; body: string; showSamples?: boolean }) {
  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-card p-6">
        <p className="font-bold">{title}</p>
        <p className="mt-1 text-sm text-mute">{body}</p>
        <Link href="/new" className="btn btn-primary mt-4">
          診断を作る
        </Link>
      </div>
      {showSamples && (
        <div>
          <h2 className="mb-3 font-bold">サンプルの診断</h2>
          <QuizGrid items={SAMPLE_CARDS} />
        </div>
      )}
    </div>
  );
}

const STEPS = [
  { title: "タイプを決める", body: "結果として出したいタイプを2〜20個。名前と説明を書きます。" },
  { title: "質問と点数を書く", body: "5段階か選択肢の質問を作り、答えごとにどのタイプに何点入るかを決めます。" },
  { title: "公開する", body: "保存するとこのページに並びます。作った診断はマイページからいつでも編集できます。" },
];

function CreatorSection() {
  const demo = SAMPLES[DEMO_ID];
  const { before, after } = demoRates();
  return (
    <section className="mt-16 grid items-start gap-10 border-t-2 border-ink py-12 sm:py-14 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
      <div>
        <h2 className="font-display text-2xl leading-tight sm:text-3xl">あなたも診断を作れます</h2>
        <p className="mt-4 max-w-[30em] leading-relaxed">
          Googleアカウントでログインすれば作れます。作っている途中で、どのタイプがどれくらい出るかを確かめられるので、ひとつのタイプばかり出る診断になりません。
        </p>
        <ol className="mt-7 space-y-5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[2.25rem_1fr] gap-3">
              <span className="font-display text-3xl leading-none text-cobalt tabular-nums">{i + 1}</span>
              <span>
                <span className="block font-bold">{s.title}</span>
                <span className="block text-sm text-mute">{s.body}</span>
              </span>
            </li>
          ))}
        </ol>
        <Link href="/new" className="btn btn-primary mt-8 px-7 py-3 text-base">
          診断を作る
        </Link>
      </div>
      <BalanceDemo title={demo.title} types={demo.types} before={before} after={after} />
    </section>
  );
}
