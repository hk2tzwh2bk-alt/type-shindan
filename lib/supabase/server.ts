import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** ログイン中のユーザーとして Supabase を呼ぶクライアント(Cookie のセッションを使う) */
export async function createSupabaseServer() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Component からは Cookie を書けない。更新は middleware が行う
        }
      },
    },
  });
}

export type SessionUser = { id: string; name: string; avatarUrl: string | null };

export async function getCurrentUser(): Promise<SessionUser | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const supabase = await createSupabaseServer();
    const { data } = await supabase.auth.getUser();
    const u = data.user;
    if (!u) return null;
    const meta = u.user_metadata ?? {};
    return {
      id: u.id,
      name: String(meta.full_name || meta.name || u.email || "ログイン中"),
      avatarUrl: typeof meta.avatar_url === "string" ? meta.avatar_url : null,
    };
  } catch {
    return null;
  }
}
