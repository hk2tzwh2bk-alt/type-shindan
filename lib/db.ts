import "server-only";
import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { QuizDefinitionSchema, type QuizDefinition, type Visibility } from "./schema";
import { SAMPLES } from "./samples";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "./supabase/env";
import { createSupabaseServer } from "./supabase/server";

let anonClient: SupabaseClient | null = null;

export function dbConfigured(): boolean {
  return supabaseConfigured();
}

/** ログインしていない立場で呼ぶクライアント(公開データの読み取り用) */
function anon(): SupabaseClient {
  if (!dbConfigured()) throw new Error("Supabase の URL と公開キーが設定されていません");
  if (!anonClient) {
    anonClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return anonClient;
}

export function toFlags(v: Visibility) {
  return { published: v !== "private", listed: v === "public" };
}
export function fromFlags(published: boolean, listed: boolean): Visibility {
  return !published ? "private" : listed ? "public" : "unlisted";
}

// ---------- 公開データ ----------

/** 公開中の診断を取得する。サンプル診断はDBを見ない */
export async function getPublishedQuiz(id: string): Promise<QuizDefinition | null> {
  if (id in SAMPLES) return SAMPLES[id];
  if (!dbConfigured()) return null;
  const { data, error } = await anon().rpc("shindan_get", { p_id: id });
  if (error) throw error;
  if (!data) return null;
  const parsed = QuizDefinitionSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export type QuizSummary = {
  id: string;
  title: string;
  description: string;
  typeCount: number;
  questionCount: number;
  playCount: number;
  createdAt: string;
  official: boolean;
};

export async function listQuizzes(opts: {
  sort: "new" | "popular";
  query?: string;
  limit: number;
  offset?: number;
}): Promise<QuizSummary[]> {
  if (!dbConfigured()) return [];
  const { data, error } = await anon().rpc("shindan_list", {
    p_sort: opts.sort,
    p_query: opts.query?.trim().slice(0, 60) ?? "",
    p_limit: opts.limit,
    p_offset: opts.offset ?? 0,
  });
  if (error) throw error;
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    title: String(r.title ?? ""),
    description: String(r.description ?? ""),
    typeCount: Number(r.type_count ?? 0),
    questionCount: Number(r.question_count ?? 0),
    playCount: Number(r.play_count ?? 0),
    createdAt: String(r.created_at ?? ""),
    official: Boolean(r.official),
  }));
}

export async function recordPlay(id: string) {
  if (!dbConfigured() || id in SAMPLES) return;
  const { error } = await anon().rpc("shindan_record_play", { p_id: id });
  if (error) throw error;
}

// ---------- ログイン中の作成者だけができること ----------

export async function getQuizForEdit(id: string): Promise<{ definition: QuizDefinition; visibility: Visibility } | null> {
  const db = await createSupabaseServer();
  const { data, error } = await db.rpc("shindan_get_for_edit", { p_id: id });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return null;
  const parsed = QuizDefinitionSchema.safeParse(row.definition);
  if (!parsed.success) return null;
  return { definition: parsed.data, visibility: fromFlags(Boolean(row.published), Boolean(row.listed)) };
}

export type MyQuiz = {
  id: string;
  title: string;
  visibility: Visibility;
  typeCount: number;
  questionCount: number;
  playCount: number;
  updatedAt: string;
  /** 運営が非表示にした */
  hidden: boolean;
};

export async function listMyQuizzes(): Promise<MyQuiz[]> {
  const db = await createSupabaseServer();
  const { data, error } = await db.rpc("shindan_my_list");
  if (error) throw error;
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    title: String(r.title ?? ""),
    visibility: fromFlags(Boolean(r.published), Boolean(r.listed)),
    typeCount: Number(r.type_count ?? 0),
    questionCount: Number(r.question_count ?? 0),
    playCount: Number(r.play_count ?? 0),
    updatedAt: String(r.updated_at ?? ""),
    hidden: Boolean(r.hidden),
  }));
}

export async function createQuiz(id: string, def: QuizDefinition, visibility: Visibility) {
  const db = await createSupabaseServer();
  const f = toFlags(visibility);
  const { error } = await db.rpc("shindan_create", {
    p_id: id,
    p_definition: def,
    p_published: f.published,
    p_listed: f.listed,
  });
  if (error) throw error;
}

/** 作成者でなければ false */
export async function updateQuiz(id: string, def: QuizDefinition, visibility: Visibility): Promise<boolean> {
  const db = await createSupabaseServer();
  const f = toFlags(visibility);
  const { data, error } = await db.rpc("shindan_update", {
    p_id: id,
    p_definition: def,
    p_published: f.published,
    p_listed: f.listed,
  });
  if (error) throw error;
  return data === true;
}

/** 作成者でなければ false */
export async function deleteQuiz(id: string): Promise<boolean> {
  const db = await createSupabaseServer();
  const { data, error } = await db.rpc("shindan_delete", { p_id: id });
  if (error) throw error;
  return data === true;
}

// ---------- ログインせずに作った診断(編集キーで編集する) ----------

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export async function guestCreateQuiz(id: string, key: string, def: QuizDefinition, visibility: Exclude<Visibility, "public">) {
  const { error } = await anon().rpc("shindan_guest_create", {
    p_id: id,
    p_definition: def,
    p_published: visibility === "unlisted",
    p_key_hash: hashKey(key),
  });
  if (error) throw error;
}

export async function guestGetForEdit(id: string, key: string): Promise<{ definition: QuizDefinition; visibility: Visibility; hidden: boolean } | null> {
  const { data, error } = await anon().rpc("shindan_guest_get_for_edit", { p_id: id, p_key_hash: hashKey(key) });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return null;
  const parsed = QuizDefinitionSchema.safeParse(row.definition);
  if (!parsed.success) return null;
  return { definition: parsed.data, visibility: row.published ? "unlisted" : "private", hidden: Boolean(row.hidden) };
}

/** キーが違えば false */
export async function guestUpdateQuiz(id: string, key: string, def: QuizDefinition, visibility: Exclude<Visibility, "public">) {
  const { data, error } = await anon().rpc("shindan_guest_update", {
    p_id: id,
    p_key_hash: hashKey(key),
    p_definition: def,
    p_published: visibility === "unlisted",
  });
  if (error) throw error;
  return data === true;
}

export async function guestDeleteQuiz(id: string, key: string) {
  const { data, error } = await anon().rpc("shindan_guest_delete", { p_id: id, p_key_hash: hashKey(key) });
  if (error) throw error;
  return data === true;
}

/** ログイン中の人のものにする。キーが違えば false */
export async function claimQuiz(id: string, key: string) {
  const db = await createSupabaseServer();
  const { data, error } = await db.rpc("shindan_claim", { p_id: id, p_key_hash: hashKey(key) });
  if (error) throw error;
  return data === true;
}

// ---------- 報告 ----------

export const REPORT_REASONS = {
  rights: "権利を侵害している(画像・キャラクターなど)",
  offensive: "不快・攻撃的な内容",
  personal: "個人情報が含まれている",
  other: "その他",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/** 報告する。対象の診断がなければ false */
export async function reportQuiz(id: string, reason: ReportReason, detail: string): Promise<boolean> {
  const db = await createSupabaseServer();
  const { data, error } = await db.rpc("shindan_report", { p_quiz_id: id, p_reason: reason, p_detail: detail });
  if (error) throw error;
  return Boolean(data);
}

// ---------- 運営 ----------

export async function isAdmin(): Promise<boolean> {
  const db = await createSupabaseServer();
  const { data, error } = await db.rpc("shindan_is_admin");
  return !error && data === true;
}

export type AdminReport = {
  reportId: number;
  quizId: string;
  title: string;
  hidden: boolean;
  reason: ReportReason;
  detail: string;
  resolved: boolean;
  createdAt: string;
};

export async function listReports(): Promise<AdminReport[]> {
  const db = await createSupabaseServer();
  const { data, error } = await db.rpc("shindan_admin_reports");
  if (error) throw error;
  return (data ?? []).map((r: Record<string, unknown>) => ({
    reportId: Number(r.report_id),
    quizId: String(r.quiz_id),
    title: String(r.title ?? ""),
    hidden: Boolean(r.hidden),
    reason: String(r.reason) as ReportReason,
    detail: String(r.detail ?? ""),
    resolved: Boolean(r.resolved),
    createdAt: String(r.created_at ?? ""),
  }));
}

export async function setQuizHidden(id: string, hidden: boolean) {
  const db = await createSupabaseServer();
  const { error } = await db.rpc("shindan_admin_set_hidden", { p_quiz_id: id, p_hidden: hidden });
  if (error) throw error;
}

export async function resolveReports(id: string) {
  const db = await createSupabaseServer();
  const { error } = await db.rpc("shindan_admin_resolve", { p_quiz_id: id });
  if (error) throw error;
}
