import { dbConfigured, guestGetForEdit } from "@/lib/db";
import { editKeyFrom, json, rateLimited } from "@/lib/api";

/** ログインせずに作った診断を、編集キーで読み込む */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!dbConfigured()) return json({ error: "保存先のデータベースが設定されていません" }, 503);
  if (rateLimited(req, 60, 10 * 60_000)) return json({ error: "時間をおいて、もう一度お試しください" }, 429);
  const key = editKeyFrom(req);
  if (!key) return json({ error: "編集できません" }, 403);
  try {
    const row = await guestGetForEdit(id, key);
    if (!row) return json({ error: "編集できません" }, 403);
    return json(row);
  } catch (e) {
    console.error(e);
    return json({ error: "読み込めませんでした" }, 500);
  }
}
