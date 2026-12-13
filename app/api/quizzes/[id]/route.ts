import { dbConfigured, getPublishedQuiz, getQuizForEdit, updateQuiz } from "@/lib/db";
import { SaveBodySchema, json, prepareDefinition, rateLimited } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

function editKeyOf(req: Request): string | null {
  return req.headers.get("x-edit-key") || new URL(req.url).searchParams.get("key");
}

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const key = editKeyOf(req);
  try {
    if (key) {
      if (!dbConfigured()) return json({ error: "保存先のデータベースが設定されていません" }, 503);
      const row = await getQuizForEdit(id, key);
      if (!row) return json({ error: "編集URLが正しくありません" }, 403);
      return json(row);
    }
    const def = await getPublishedQuiz(id);
    if (!def) return json({ error: "診断が見つかりません" }, 404);
    return json({ definition: def });
  } catch (e) {
    console.error(e);
    return json({ error: "読み込めませんでした" }, 500);
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!dbConfigured()) return json({ error: "保存先のデータベースが設定されていません" }, 503);
  if (rateLimited(req, 30, 60_000)) return json({ error: "保存が続いています。少し待ってからもう一度保存してください" }, 429);
  const key = editKeyOf(req);
  if (!key) return json({ error: "編集キーがありません" }, 403);
  const body = SaveBodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: "送信内容の形式が正しくありません" }, 400);
  const prepared = prepareDefinition(body.data.definition);
  if (!prepared.ok) return json({ error: prepared.message }, 400);
  try {
    const ok = await updateQuiz(id, key, prepared.def, body.data.visibility);
    if (!ok) return json({ error: "編集URLが正しくありません" }, 403);
  } catch (e) {
    console.error(e);
    return json({ error: "保存できませんでした。時間をおいてもう一度試してください" }, 500);
  }
  return json({ definition: prepared.def });
}
