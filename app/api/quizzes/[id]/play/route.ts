import { recordPlay } from "@/lib/db";
import { json, rateLimited } from "@/lib/api";

/** 最後まで回答されたことを記録する(人気順に使う) */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (rateLimited(req, 20, 60_000)) return json({ ok: false }, 429);
  try {
    await recordPlay(id);
  } catch (e) {
    console.error(e);
    return json({ ok: false }, 500);
  }
  return json({ ok: true });
}
