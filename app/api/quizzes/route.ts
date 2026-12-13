import { nanoid } from "nanoid";
import { createQuiz, dbConfigured } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import { SaveBodySchema, json, prepareDefinition } from "@/lib/api";

export async function POST(req: Request) {
  if (!dbConfigured()) return json({ error: "保存先のデータベースが設定されていません" }, 503);
  const user = await getCurrentUser();
  if (!user) return json({ error: "保存するにはログインしてください" }, 401);
  const body = SaveBodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: "送信内容の形式が正しくありません" }, 400);
  const prepared = prepareDefinition(body.data.definition);
  if (!prepared.ok) return json({ error: prepared.message }, 400);
  const id = nanoid(10);
  try {
    await createQuiz(id, prepared.def, body.data.visibility);
  } catch (e) {
    console.error(e);
    if (String((e as { message?: string })?.message).includes("rate limited"))
      return json({ error: "1時間に作れる診断の数を超えました。時間をおいてから保存してください" }, 429);
    return json({ error: "保存できませんでした。時間をおいてもう一度試してください" }, 500);
  }
  return json({ id }, 201);
}
