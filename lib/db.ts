import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { QuizDefinitionSchema, type QuizDefinition } from "./schema";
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

export async function getQuizForEdit(
  id: string,
  editKey: string,
): Promise<{ definition: QuizDefinition; published: boolean } | null> {
  const { data, error } = await db().rpc("shindan_get_for_edit", { p_id: id, p_edit_key: editKey });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return null;
  const parsed = QuizDefinitionSchema.safeParse(row.definition);
  if (!parsed.success) return null;
  return { definition: parsed.data, published: Boolean(row.published) };
}

export async function createQuiz(id: string, editKey: string, def: QuizDefinition, published: boolean) {
  const { error } = await db().rpc("shindan_create", {
    p_id: id,
    p_edit_key: editKey,
    p_definition: def,
    p_published: published,
  });
  if (error) throw error;
}

export async function updateQuiz(id: string, editKey: string, def: QuizDefinition, published: boolean): Promise<boolean> {
  const { data, error } = await db().rpc("shindan_update", {
    p_id: id,
    p_edit_key: editKey,
    p_definition: def,
    p_published: published,
  });
  if (error) throw error;
  return data === true;
}
