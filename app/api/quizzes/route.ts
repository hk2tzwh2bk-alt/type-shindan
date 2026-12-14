import { nanoid } from "nanoid";
import { createQuiz, dbConfigured, guestCreateQuiz } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import { SaveBodySchema, json, prepareDefinition, rateLimited } from "@/lib/api";

export async function POST(req: Request) {
  if (!dbConfigured()) return json({ error: "保存先のデータベースが設定されていません" }, 503);
  const user = await getCurrentUser();
  const body = SaveBodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: "送信内容の形式が正しくありません" }, 400);
  const visibility = body.data.visibility;
  if (!user && visibility === "public") return json({ error: "一覧に載せるにはログインしてください" }, 401);
  if (!user && rateLimited(req, 5, 60 * 60_000, "guest-create"))
    return json({ error: "ログインせずに作れる診断の数を超えました。時間をおくか、ログインしてから保存してください" }, 429);
  const prepared = prepareDefinition(body.data.definition);
  if (!prepared.ok) return json({ error: prepared.message }, 400);
  const id = nanoid(10);
  const key = user ? null : nanoid(32);
  try {
    if (key) await guestCreateQuiz(id, key, prepared.def, visibility as "unlisted" | "private");
    else await createQuiz(id, prepared.def, visibility);
  } catch (e) {
    console.error(e);
    if (String((e as { message?: string })?.message).includes("rate limited"))
      return json({ error: "1時間に作れる診断の数を超えました。時間をおいてから保存してください" }, 429);
    return json({ error: "保存できませんでした。時間をおいてもう一度試してください" }, 500);
  }
  return json(key ? { id, key } : { id }, 201);
}
