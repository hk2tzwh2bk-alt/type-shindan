import { dbConfigured, deleteQuiz, getPublishedQuiz, guestDeleteQuiz, guestUpdateQuiz, updateQuiz } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import { SaveBodySchema, editKeyFrom, json, prepareDefinition } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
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
  const key = editKeyFrom(req);
  if (!key && !(await getCurrentUser())) return json({ error: "保存するにはログインしてください" }, 401);
  const body = SaveBodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: "送信内容の形式が正しくありません" }, 400);
  if (key && body.data.visibility === "public") return json({ error: "一覧に載せるにはログインしてください" }, 401);
  const prepared = prepareDefinition(body.data.definition);
  if (!prepared.ok) return json({ error: prepared.message }, 400);
  try {
    const ok = key
      ? await guestUpdateQuiz(id, key, prepared.def, body.data.visibility as "unlisted" | "private")
      : await updateQuiz(id, prepared.def, body.data.visibility);
    if (!ok) return json({ error: "この診断を編集できるのは作成者だけです" }, 403);
  } catch (e) {
    console.error(e);
    return json({ error: "保存できませんでした。時間をおいてもう一度試してください" }, 500);
  }
  return json({ ok: true });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!dbConfigured()) return json({ error: "保存先のデータベースが設定されていません" }, 503);
  const key = editKeyFrom(req);
  if (!key && !(await getCurrentUser())) return json({ error: "削除するにはログインしてください" }, 401);
  try {
    const ok = key ? await guestDeleteQuiz(id, key) : await deleteQuiz(id);
    if (!ok) return json({ error: "この診断を削除できるのは作成者だけです" }, 403);
  } catch (e) {
    console.error(e);
    return json({ error: "削除できませんでした。時間をおいてもう一度試してください" }, 500);
  }
  return json({ ok: true });
}
