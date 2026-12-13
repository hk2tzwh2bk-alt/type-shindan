import { nanoid } from "nanoid";
import { createQuiz, dbConfigured } from "@/lib/db";
import { SaveBodySchema, json, prepareDefinition, rateLimited } from "@/lib/api";

export async function POST(req: Request) {
  if (!dbConfigured()) return json({ error: "保存先のデータベースが設定されていません" }, 503);
  if (rateLimited(req, 5, 60_000)) return json({ error: "作成が続いています。1分ほど待ってからもう一度保存してください" }, 429);
  const body = SaveBodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: "送信内容の形式が正しくありません" }, 400);
  const prepared = prepareDefinition(body.data.definition);
  if (!prepared.ok) return json({ error: prepared.message }, 400);
  const id = nanoid(10);
  const editKey = nanoid(32);
  try {
    await createQuiz(id, editKey, prepared.def, body.data.visibility);
  } catch (e) {
    console.error(e);
    return json({ error: "保存できませんでした。時間をおいてもう一度試してください" }, 500);
  }
  return json({ id, editKey, definition: prepared.def }, 201);
}
