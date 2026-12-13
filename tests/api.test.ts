import { beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLES } from "@/lib/samples";

vi.mock("server-only", () => ({}));
const store = new Map<string, { key: string; def: unknown; visibility: string }>();
vi.mock("@/lib/db", () => ({
  dbConfigured: () => true,
  createQuiz: async (id: string, key: string, def: unknown, visibility: string) => void store.set(id, { key, def, visibility }),
  updateQuiz: async (id: string, key: string, def: unknown, visibility: string) => {
    const row = store.get(id);
    if (!row || row.key !== key) return false;
    store.set(id, { key, def, visibility });
    return true;
  },
  getPublishedQuiz: async () => null,
  getQuizForEdit: async () => null,
}));

const { POST } = await import("@/app/api/quizzes/route");
const { PUT } = await import("@/app/api/quizzes/[id]/route");

const req = (method: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/quizzes", {
    method,
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${Math.random()}`, ...headers },
    body: JSON.stringify(body),
  });

describe("API", () => {
  beforeEach(() => store.clear());

  it("作成すると ID と編集キーを返し、calibration を埋めて保存する", async () => {
    const res = await POST(req("POST", { definition: SAMPLES["sample-asagohan"], visibility: "public" }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.id).toMatch(/^[\w-]{10}$/);
    expect(data.editKey.length).toBe(32);
    expect((store.get(data.id)!.def as { calibration?: unknown }).calibration).toBeDefined();
  });

  it("不正な診断は 400", async () => {
    const res = await POST(req("POST", { definition: { ...SAMPLES["sample-asagohan"], types: [] } }));
    expect(res.status).toBe(400);
  });

  it("編集キーが違うと PUT は 403、正しければ 200", async () => {
    const created = await (await POST(req("POST", { definition: SAMPLES["sample-asagohan"] }))).json();
    const ctx = { params: Promise.resolve({ id: created.id }) };
    const body = { definition: { ...SAMPLES["sample-asagohan"], title: "変更" }, visibility: "public" };
    expect((await PUT(req("PUT", body, { "x-edit-key": "wrong" }), ctx)).status).toBe(403);
    expect((await PUT(req("PUT", body), ctx)).status).toBe(403);
    expect((await PUT(req("PUT", body, { "x-edit-key": created.editKey }), ctx)).status).toBe(200);
    expect((store.get(created.id)!.def as { title: string }).title).toBe("変更");
  });
});
