import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin, listMyQuizzes } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import { DeleteQuizButton } from "@/components/DeleteQuizButton";

export const metadata: Metadata = { title: "マイページ", robots: { index: false } };

const LABEL = { public: "公開", unlisted: "限定公開", private: "非公開" } as const;
const TONE = {
  public: "bg-cobalt-soft text-cobalt-deep",
  unlisted: "bg-[#fff1cc] text-[#7a5300]",
  private: "bg-paper text-mute",
} as const;

export default async function MyPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/my");
  const [quizzes, admin] = await Promise.all([listMyQuizzes(), isAdmin()]);

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt="" className="size-11 rounded-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <span className="grid size-11 place-items-center rounded-full bg-ink font-bold text-white">{user.name.slice(0, 1)}</span>
          )}
          <div>
            <h1 className="font-display text-2xl">マイページ</h1>
            <p className="text-sm text-mute">
              {user.name}
              <Link href="/my/profile" className="ml-3 font-bold text-cobalt underline-offset-4 hover:underline">
                プロフィールを編集
              </Link>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {admin && (
            <Link href="/admin" className="btn btn-quiet">
              報告を確認
            </Link>
          )}
          <form action="/auth/signout" method="post">
            <button className="btn btn-quiet">ログアウト</button>
          </form>
        </div>
      </div>

      <div className="mt-10 mb-4 flex items-end justify-between gap-4">
        <h2 className="text-lg font-bold">作った診断</h2>
        <Link href="/new" className="btn btn-primary">
          新しく作る
        </Link>
      </div>

      {quizzes.length === 0 ? (
        <div className="rounded-2xl bg-card p-6">
          <p className="font-bold">まだ診断を作っていません。</p>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-2xl bg-card">
          {quizzes.map((q) => (
            <li key={q.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:gap-4">
              <div className="min-w-0 md:flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${TONE[q.visibility]}`}>{LABEL[q.visibility]}</span>
                  {q.hidden && <span className="rounded-full bg-rose-soft px-2.5 py-0.5 text-xs font-bold text-rose">運営により非表示</span>}
                  <Link href={`/edit/${encodeURIComponent(q.id)}`} className="font-bold hover:underline">
                    {q.title || "(タイトルなし)"}
                  </Link>
                </div>
                <p className="mt-1 text-xs text-mute tabular-nums">
                  {q.questionCount}問 / {q.typeCount}タイプ ・ {q.playCount.toLocaleString("ja-JP")}回答 ・{" "}
                  {new Date(q.updatedAt).toLocaleDateString("ja-JP")} 更新
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Link href={`/edit/${encodeURIComponent(q.id)}`} className="btn btn-quiet py-1.5">
                  編集
                </Link>
                {q.visibility !== "private" && (
                  <Link href={`/q/${encodeURIComponent(q.id)}`} className="btn btn-quiet py-1.5">
                    回答ページ
                  </Link>
                )}
                <DeleteQuizButton id={q.id} title={q.title} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
