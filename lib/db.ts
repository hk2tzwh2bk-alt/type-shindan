import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { QuizDefinitionSchema, type QuizDefinition, type Visibility } from "./schema";
import { SAMPLES } from "./samples";

let client: SupabaseClient | null = null;

export function dbConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);
}

function db(): SupabaseClient {
  if (!dbConfigured()) throw new Error("SUPABASE_URL と SUPABASE_PUBLISHABLE_KEY が設定されていません");
  if (!client) {
    client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** 公開中の診断を取得する。サンプル診断はDBを見ない */
export async function getPublishedQuiz(id: string): Promise<QuizDefinition | null> {
  if (id in SAMPLES) return SAMPLES[id];
  if (!dbConfigured()) return null;
  const { data, error } = await db().rpc("shindan_get", { p_id: id });
  if (error) throw error;
  if (!data) return null;
  const parsed = QuizDefinitionSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}


export function toFlags(v: Visibility) {
  return { published: v !== "private", listed: v === "public" };
}
export function fromFlags(published: boolean, listed: boolean): Visibility {
  return !published ? "private" : listed ? "public" : "unlisted";
}

export type QuizSummary = {
  id: string;
  title: string;
  description: string;
  typeCount: number;
  questionCount: number;
  playCount: number;
  createdAt: string;
};

export async function listQuizzes(opts: {
  sort: "new" | "popular";
  query?: string;
  limit: number;
  offset?: number;
}): Promise<QuizSummary[]> {
  if (!dbConfigured()) return [];
  const { data, error } = await db().rpc("shindan_list", {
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
  }));
}

export async function recordPlay(id: string) {
  if (!dbConfigured() || id in SAMPLES) return;
  const { error } = await db().rpc("shindan_record_play", { p_id: id });
  if (error) throw error;
}

export async function getQuizForEdit(
  id: string,
  editKey: string,
): Promise<{ definition: QuizDefinition; visibility: Visibility } | null> {
  const { data, error } = await db().rpc("shindan_get_for_edit", { p_id: id, p_edit_key: editKey });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return null;
  const parsed = QuizDefinitionSchema.safeParse(row.definition);
  if (!parsed.success) return null;
  return { definition: parsed.data, visibility: fromFlags(Boolean(row.published), Boolean(row.listed)) };
}

export async function createQuiz(id: string, editKey: string, def: QuizDefinition, visibility: Visibility) {
  const f = toFlags(visibility);
  const { error } = await db().rpc("shindan_create", {
    p_id: id,
    p_edit_key: editKey,
    p_definition: def,
    p_published: f.published,
    p_listed: f.listed,
  });
  if (error) throw error;
}

export async function updateQuiz(id: string, editKey: string, def: QuizDefinition, visibility: Visibility): Promise<boolean> {
  const f = toFlags(visibility);
  const { data, error } = await db().rpc("shindan_update", {
    p_id: id,
    p_edit_key: editKey,
    p_definition: def,
    p_published: f.published,
    p_listed: f.listed,
  });
  if (error) throw error;
  return data === true;
}
