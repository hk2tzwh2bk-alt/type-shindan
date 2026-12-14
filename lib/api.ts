import "server-only";
import { z } from "zod";
import { QuizDefinitionSchema, firstIssueMessage, type QuizDefinition } from "./schema";
import { withCalibration } from "./engine";
import { SUPABASE_URL } from "./supabase/env";

/** タイプ画像はこのサイトのストレージに上げたものだけ使える */
export const TYPE_IMAGE_BUCKET = "shindan-type-images";
const typeImagePrefix = () => `${SUPABASE_URL}/storage/v1/object/public/${TYPE_IMAGE_BUCKET}/`;

export const SaveBodySchema = z.object({
  definition: z.unknown(),
  visibility: z.enum(["public", "unlisted", "private"]).default("public"),
});

/** 受け取った診断を検証し、サーバー側で calibration を計算し直す */
export function prepareDefinition(raw: unknown): { ok: true; def: QuizDefinition } | { ok: false; message: string } {
  const parsed = QuizDefinitionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: firstIssueMessage(parsed.error) };
  if (parsed.data.types.some((t) => t.image && !t.image.startsWith(typeImagePrefix())))
    return { ok: false, message: "使えない画像があります" };
  return { ok: true, def: withCalibration(parsed.data) };
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

// IPごとの簡易レート制限(サーバーのインスタンスごとに数える)
const hits = new Map<string, number[]>();
export function rateLimited(req: Request, limit: number, windowMs: number, bucket = new URL(req.url).pathname): boolean {
  const ip = `${bucket}:${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"}`;
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > limit;
}

/** ログインせずに作った診断の編集キー */
export function editKeyFrom(req: Request): string | null {
  const k = req.headers.get("x-edit-key");
  return k && /^[A-Za-z0-9_-]{20,64}$/.test(k) ? k : null;
}
