import { z } from "zod";
import { claimQuiz, dbConfigured } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import { json } from "@/lib/api";

const Body = z.object({
  items: z.array(z.object({ id: z.string().max(40), key: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/) })).max(50),
});

/** ログインせずに作った診断を、ログイン中の人のものにする。結果が出た(成功・キー違い)ものの id を返す */
export async function POST(req: Request) {
  if (!dbConfigured()) return json({ error: "保存先のデータベースが設定されていません" }, 503);
  if (!(await getCurrentUser())) return json({ error: "ログインしてください" }, 401);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: "送信内容の形式が正しくありません" }, 400);
  const done: string[] = [];
  const claimed: string[] = [];
  for (const { id, key } of body.data.items) {
    try {
      if (await claimQuiz(id, key)) claimed.push(id);
      done.push(id);
    } catch (e) {
      console.error(e);
    }
  }
  return json({ done, claimed });
}
