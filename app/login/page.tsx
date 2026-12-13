import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import { GoogleLoginButton } from "@/components/GoogleLoginButton";
import { safeNext } from "@/lib/safeNext";

export const metadata: Metadata = { title: "ログイン", robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);
  if (await getCurrentUser()) redirect(next);
  return (
    <main className="mx-auto max-w-md space-y-6 px-5 py-14">
      <h1 className="font-display text-3xl">ログイン</h1>
      <p>
        診断を作ったり編集したりするにはログインが必要です。診断に答えるだけならログインはいりません。
      </p>
      {error && (
        <p role="alert" className="rounded-lg bg-rose-soft px-3 py-2 text-sm font-bold text-rose">
          ログインできませんでした。もう一度お試しください。
        </p>
      )}
      <GoogleLoginButton next={next} />
      <p className="text-xs text-mute">
        Googleアカウントの名前とアイコンを、マイページの表示に使います。診断の回答者に作成者の名前は表示されません。
      </p>
    </main>
  );
}
