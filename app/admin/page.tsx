import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAdmin, listReports, REPORT_REASONS, type AdminReport } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import { hideQuiz, resolveQuiz } from "./actions";

export const metadata: Metadata = { title: "報告の確認", robots: { index: false } };

export default async function AdminPage() {
  if (!(await getCurrentUser())) redirect("/login?next=/admin");
  if (!(await isAdmin())) notFound();
  const reports = await listReports();

  // 診断ごとにまとめる(未対応のある診断が先)
  const groups = new Map<string, AdminReport[]>();
  for (const r of reports) groups.set(r.quizId, [...(groups.get(r.quizId) ?? []), r]);
  const list = [...groups.values()].sort((a, b) => Number(a.every((r) => r.resolved)) - Number(b.every((r) => r.resolved)));

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="font-display mb-8 text-3xl">報告の確認</h1>
      {list.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 font-bold">報告はありません。</p>
      ) : (
        <ul className="space-y-4">
          {list.map((rs) => {
            const q = rs[0];
            const open = rs.filter((r) => !r.resolved).length;
            return (
              <li key={q.quizId} className="space-y-3 rounded-2xl bg-card p-5">
                <div className="flex flex-wrap items-center gap-2">
                  {q.hidden && <span className="rounded-full bg-rose-soft px-2.5 py-0.5 text-xs font-bold text-rose">非表示中</span>}
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${open ? "bg-[#fff1cc] text-[#7a5300]" : "bg-paper text-mute"}`}>
                    {open ? `未対応 ${open}件` : "対応済み"}
                  </span>
                  <Link href={`/q/${encodeURIComponent(q.quizId)}`} className="font-bold hover:underline" target="_blank">
                    {q.title || "(タイトルなし)"}
                  </Link>
                </div>
                <ul className="space-y-1.5 text-sm">
                  {rs.map((r) => (
                    <li key={r.reportId} className={r.resolved ? "text-mute" : ""}>
                      <span className="font-bold">{REPORT_REASONS[r.reason]}</span>
                      <span className="ml-2 text-xs text-mute tabular-nums">{new Date(r.createdAt).toLocaleString("ja-JP")}</span>
                      {r.detail && <p className="mt-0.5 whitespace-pre-wrap">{r.detail}</p>}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <form action={hideQuiz.bind(null, q.quizId, !q.hidden)}>
                    <button className={`btn py-1.5 ${q.hidden ? "btn-quiet" : "btn-primary"}`}>{q.hidden ? "表示に戻す" : "非表示にする"}</button>
                  </form>
                  {open > 0 && (
                    <form action={resolveQuiz.bind(null, q.quizId)}>
                      <button className="btn btn-quiet py-1.5">問題なしにする</button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
