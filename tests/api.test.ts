import { beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLES } from "@/lib/samples";

vi.mock("server-only", () => ({}));
// ログイン中のユーザー(null ならログインしていない)
let currentUser: { id: string } | null = null;
const store = new Map<string, { owner: string; def: unknown; visibility: string }>();

vi.mock("@/lib/supabase/env", () => ({ SUPABASE_URL: "https://proj.supabase.co", SUPABASE_KEY: "k", supabaseConfigured: () => true }));
vi.mock("@/lib/supabase/server", () => ({
  getCurrentUser: async () => currentUser,
}));
vi.mock("@/lib/db", () => ({
  dbConfigured: () => true,
  createQuiz: async (id: string, def: unknown, visibility: string) => void store.set(id, { owner: currentUser!.id, def, visibility }),
  updateQuiz: async (id: string, def: unknown, visibility: string) => {
    const row = store.get(id);
    if (!row || row.owner !== currentUser?.id) return false;
    store.set(id, { owner: row.owner, def, visibility });
    return true;
  },
  deleteQuiz: async (id: string) => {
    const row = store.get(id);
    if (!row || row.owner !== currentUser?.id) return false;
    store.delete(id);
    return true;
  },
  guestCreateQuiz: async (id: string, key: string, def: unknown, visibility: string) =>
    void store.set(id, { owner: `key:${key}`, def, visibility }),
  guestUpdateQuiz: async (id: string, key: string, def: unknown, visibility: string) => {
    const row = store.get(id);
    if (!row || row.owner !== `key:${key}`) return false;
    store.set(id, { owner: row.owner, def, visibility });
    return true;
  },
  guestDeleteQuiz: async (id: string, key: string) => {
    const row = store.get(id);
    if (!row || row.owner !== `key:${key}`) return false;
    store.delete(id);
    return true;
  },
  getPublishedQuiz: async () => null,
  REPORT_REASONS: { rights: "", offensive: "", personal: "", other: "" },
  reportQuiz: async (id: string) => id === "exists",
}));

const { POST } = await import("@/app/api/quizzes/route");
const { PUT, DELETE } = await import("@/app/api/quizzes/[id]/route");
const { POST: REPORT } = await import("@/app/api/quizzes/[id]/report/route");

const req = (method: string, body?: unknown, key?: string) =>
  new Request("http://localhost/api/quizzes", {
    method,
    headers: { "content-type": "application/json", ...(key ? { "x-edit-key": key } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

describe("API", () => {
  beforeEach(() => {
    store.clear();
    currentUser = { id: "alice" };
  });

  it("ログインしていないと一覧に載る診断は作れない", async () => {
    currentUser = null;
    const res = await POST(req("POST", { definition: SAMPLES["sample-asagohan"] }));
    expect(res.status).toBe(401);
  });

  it("ログインしていなくても限定公開なら作れ、編集キーで編集・削除できる", async () => {
    currentUser = null;
    const def = SAMPLES["sample-asagohan"];
    const res = await POST(req("POST", { definition: def, visibility: "unlisted" }));
    expect(res.status).toBe(201);
    const { id, key } = await res.json();
    expect(key).toMatch(/^[\w-]{32}$/);

    const body = { definition: { ...def, title: "変更" }, visibility: "unlisted" };
    expect((await PUT(req("PUT", body, "x".repeat(32)), ctx(id))).status).toBe(403);
    expect((await PUT(req("PUT", { ...body, visibility: "public" }, key), ctx(id))).status).toBe(401);
    expect((await PUT(req("PUT", body, key), ctx(id))).status).toBe(200);
    expect((store.get(id)!.def as { title: string }).title).toBe("変更");
    expect((await DELETE(req("DELETE", undefined, "x".repeat(32)), ctx(id))).status).toBe(403);
    expect((await DELETE(req("DELETE", undefined, key), ctx(id))).status).toBe(200);
  });

  it("作成すると ID を返し、calibration を埋めて保存する", async () => {
    const res = await POST(req("POST", { definition: SAMPLES["sample-asagohan"], visibility: "public" }));
    expect(res.status).toBe(201);
    const { id } = await res.json();
    expect(id).toMatch(/^[\w-]{10}$/);
    expect((store.get(id)!.def as { calibration?: unknown }).calibration).toBeDefined();
  });

  it("不正な診断は 400", async () => {
    const res = await POST(req("POST", { definition: { ...SAMPLES["sample-asagohan"], types: [] } }));
    expect(res.status).toBe(400);
  });

  it("タイプ画像はこのサイトのストレージのものだけ使える", async () => {
    const withImage = (image: string) => {
      const d = structuredClone(SAMPLES["sample-asagohan"]);
      d.types[0].image = image;
      return { definition: d };
    };
    expect((await POST(req("POST", withImage("https://evil.example.com/a.png")))).status).toBe(400);
    const ok = "https://proj.supabase.co/storage/v1/object/public/shindan-type-images/alice/1.webp";
    expect((await POST(req("POST", withImage(ok)))).status).toBe(201);
  });

  it("報告: 理由が必要で、存在しない診断は 404", async () => {
    currentUser = null;
    expect((await REPORT(req("POST", { reason: "rights" }), ctx("exists"))).status).toBe(200);
    expect((await REPORT(req("POST", { reason: "x" }), ctx("exists"))).status).toBe(400);
    expect((await REPORT(req("POST", { reason: "other" }), ctx("nope"))).status).toBe(404);
  });

  it("作成者以外は編集も削除もできない", async () => {
    const { id } = await (await POST(req("POST", { definition: SAMPLES["sample-asagohan"] }))).json();
    const body = { definition: { ...SAMPLES["sample-asagohan"], title: "変更" }, visibility: "public" };

    currentUser = { id: "bob" };
    expect((await PUT(req("PUT", body), ctx(id))).status).toBe(403);
    expect((await DELETE(req("DELETE"), ctx(id))).status).toBe(403);
    currentUser = null;
    expect((await PUT(req("PUT", body), ctx(id))).status).toBe(401);

    currentUser = { id: "alice" };
    expect((await PUT(req("PUT", body), ctx(id))).status).toBe(200);
    expect((store.get(id)!.def as { title: string }).title).toBe("変更");
    expect((await DELETE(req("DELETE"), ctx(id))).status).toBe(200);
    expect(store.has(id)).toBe(false);
  });
});
