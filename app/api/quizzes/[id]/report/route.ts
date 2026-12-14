import { z } from "zod";
import { REPORT_REASONS, reportQuiz, type ReportReason } from "@/lib/db";
import { json, rateLimited } from "@/lib/api";

const BodySchema = z.object({
  reason: z.enum(Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]]),
  detail: z.string().max(500).default(""),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (rateLimited(req, 5, 10 * 60_000)) return json({ error: "時間をおいて、もう一度お試しください" }, 429);
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: "理由を選んでください" }, 400);
  try {
    const ok = await reportQuiz(id, body.data.reason, body.data.detail.trim());
    if (!ok) return json({ error: "診断が見つかりません" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "送信できませんでした" }, 500);
  }
  return json({ ok: true });
}
