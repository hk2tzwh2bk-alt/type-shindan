import { describe, expect, it } from "vitest";
import { QuizDefinitionSchema, type QuizDefinition } from "../schema";
import { SAMPLES } from "../samples";
import { calibrate, judge, lint, maxPoints, scoreRaw, simulate, withCalibration } from "./index";

const base = (over: Partial<QuizDefinition> = {}): QuizDefinition => ({
  version: 1,
  title: "テスト",
  description: "",
  types: [
    { id: "A", name: "A", description: "" },
    { id: "B", name: "B", description: "" },
  ],
  questions: [],
  settings: { standardize: false, balance: false, tieRule: "first" },
  ...over,
});

describe("5段階の質問", () => {
  const def = base({
    questions: [{ id: "q", kind: "likert", text: "?", agreeTypeId: "A", disagreeTypeId: "B", points: 3 }],
  });
  it("回答値に応じて points × |a|/2 を加点する", () => {
    expect(scoreRaw(def, { q: 2 })).toEqual({ A: 3, B: 0 });
    expect(scoreRaw(def, { q: 1 })).toEqual({ A: 1.5, B: 0 });
    expect(scoreRaw(def, { q: 0 })).toEqual({ A: 0, B: 0 });
    expect(scoreRaw(def, { q: -1 })).toEqual({ A: 0, B: 1.5 });
    expect(scoreRaw(def, { q: -2 })).toEqual({ A: 0, B: 3 });
  });
  it("加点先が null の側を選んでもエラーにならず点数が変わらない", () => {
    const d = base({
      questions: [{ id: "q", kind: "likert", text: "?", agreeTypeId: "A", disagreeTypeId: null, points: 3 }],
    });
    expect(() => scoreRaw(d, { q: -2 })).not.toThrow();
    expect(scoreRaw(d, { q: -2 })).toEqual({ A: 0, B: 0 });
  });
});

describe("選択肢の質問", () => {
  it("複数タイプへの加点とマイナス点を合計する", () => {
    const def = base({
      types: [
        { id: "A", name: "A", description: "" },
        { id: "B", name: "B", description: "" },
        { id: "C", name: "C", description: "" },
      ],
      questions: [
        {
          id: "q1",
          kind: "choice",
          text: "?",
          options: [
            { id: "x", label: "x", points: { A: 2, B: -1 } },
            { id: "y", label: "y", points: { C: 1 } },
          ],
        },
        {
          id: "q2",
          kind: "choice",
          text: "?",
          options: [
            { id: "x", label: "x", points: { A: -0.5, C: 3 } },
            { id: "y", label: "y", points: {} },
          ],
        },
      ],
    });
    expect(scoreRaw(def, { q1: "x", q2: "x" })).toEqual({ A: 1.5, B: -1, C: 3 });
  });
});

describe("同点", () => {
  const def = base({
    questions: [
      { id: "q1", kind: "likert", text: "?", agreeTypeId: "A", disagreeTypeId: null, points: 2 },
      { id: "q2", kind: "likert", text: "?", agreeTypeId: "B", disagreeTypeId: null, points: 2 },
    ],
  });
  it("first なら先に登録したタイプ", () => {
    expect(judge(def, { q1: 2, q2: 2 }).typeIds).toEqual(["A"]);
  });
  it("showBoth なら両方", () => {
    const d = { ...def, settings: { ...def.settings, tieRule: "showBoth" as const } };
    expect(judge(d, { q1: 2, q2: 2 }).typeIds).toEqual(["A", "B"]);
  });
});

describe("標準化", () => {
  // A: 1問 × 最大6点、B: 6問 × 最大1点。最大点は同じ6点だが散らばりが違う
  const questions: QuizDefinition["questions"] = [
    { id: "a0", kind: "likert" as const, text: "?", agreeTypeId: "A", disagreeTypeId: null, points: 6 },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: `b${i}`, kind: "likert" as const, text: "?", agreeTypeId: "B", disagreeTypeId: null, points: 1 })),
  ];
  it("標準化すると出現率の差が縮まる", () => {
    const rawDef = base({ questions });
    const zDef = withCalibration(base({ questions, settings: { standardize: true, balance: false, tieRule: "first" } }));
    const raw = simulate(rawDef, 4000, 1).rate;
    const z = simulate(zDef, 4000, 1).rate;
    expect(Math.abs(z.A - z.B)).toBeLessThan(Math.abs(raw.A - raw.B));
  });
});

describe("バランス調整", () => {
  const skewed = base({
    types: ["A", "B", "C", "D"].map((id) => ({ id, name: id, description: "" })),
    questions: [
      { id: "q1", kind: "likert", text: "?", agreeTypeId: "A", disagreeTypeId: "B", points: 5 },
      { id: "q2", kind: "likert", text: "?", agreeTypeId: "A", disagreeTypeId: "C", points: 4 },
      { id: "q3", kind: "likert", text: "?", agreeTypeId: "A", disagreeTypeId: "D", points: 3 },
      { id: "q4", kind: "likert", text: "?", agreeTypeId: "B", disagreeTypeId: "C", points: 1 },
      {
        id: "q5",
        kind: "choice",
        text: "?",
        options: [
          { id: "x", label: "x", points: { A: 3 } },
          { id: "y", label: "y", points: { A: 2, D: 1 } },
          { id: "z", label: "z", points: { B: 1 } },
        ],
      },
    ],
  });

  for (const standardize of [true, false]) {
    it(`偏らせた診断でも調整後の出現率がすべて 1/K ± 3%ポイント (standardize=${standardize})`, () => {
      const def = withCalibration({ ...skewed, settings: { standardize, balance: true, tieRule: "first" } });
      const before = simulate(def, 3000, 7, { ...def.settings, balance: false }).rate;
      expect(Math.max(...Object.values(before)) - 0.25).toBeGreaterThan(0.03);
      // 補正の計算に使っていない乱数でも確かめる
      const after = simulate(def, 3000, 99).rate;
      for (const r of Object.values(after)) expect(Math.abs(r - 0.25)).toBeLessThanOrEqual(0.03);
    });
  }

  it("サンプル診断でもバランスが取れる", () => {
    for (const s of Object.values(SAMPLES)) {
      const def = withCalibration({ ...s, settings: { ...s.settings, balance: true } });
      const after = simulate(def, 3000, 5).rate;
      const K = def.types.length;
      for (const r of Object.values(after)) expect(Math.abs(r - 1 / K)).toBeLessThanOrEqual(0.03);
    }
  });
});

describe("到達不能", () => {
  const def = base({
    types: [
      { id: "A", name: "A", description: "" },
      { id: "B", name: "B", description: "" },
      { id: "Z", name: "Z", description: "" },
    ],
    questions: [
      { id: "q1", kind: "likert", text: "?", agreeTypeId: "A", disagreeTypeId: "B", points: 2 },
      { id: "q2", kind: "choice", text: "?", options: [{ id: "x", label: "x", points: { A: 1 } }, { id: "y", label: "y", points: {} }] },
    ],
    settings: { standardize: true, balance: true, tieRule: "showBoth" },
  });
  it("どの質問からも加点されないタイプを lint が検出する", () => {
    expect(lint(def)).toContainEqual({ kind: "noPoints", typeId: "Z" });
    expect(maxPoints(def)).toEqual({ A: 3, B: 2, Z: 0 });
  });
  it("judge はそのタイプを返さない", () => {
    const c = withCalibration(def);
    expect(c.calibration!.std.Z).toBe(0);
    // 全員0点でも Z は選ばれない
    const r = judge(c, { q1: 0, q2: "y" });
    expect(r.typeIds).not.toContain("Z");
    const rate = simulate(c, 2000, 3).rate;
    expect(rate.Z).toBe(0);
  });
});

describe("再現性", () => {
  it("同じシードなら同じ結果", () => {
    const def = SAMPLES["sample-kyujitsu"];
    expect(simulate(def, 1000, 42)).toEqual(simulate(def, 1000, 42));
    expect(calibrate(def, 42)).toEqual(calibrate(def, 42));
    expect(simulate(def, 1000, 42)).not.toEqual(simulate(def, 1000, 43));
  });
});

describe("スキーマ", () => {
  it("サンプル診断は通る", () => {
    for (const s of Object.values(SAMPLES)) expect(QuizDefinitionSchema.safeParse(s).success).toBe(true);
  });
  it("存在しない typeId を参照する質問を弾く", () => {
    const d = base({ questions: [{ id: "q", kind: "likert", text: "?", agreeTypeId: "X", disagreeTypeId: null, points: 1 }] });
    expect(QuizDefinitionSchema.safeParse(d).success).toBe(false);
    const d2 = base({
      questions: [{ id: "q", kind: "choice", text: "?", options: [{ id: "x", label: "x", points: { X: 1 } }, { id: "y", label: "y", points: {} }] }],
    });
    expect(QuizDefinitionSchema.safeParse(d2).success).toBe(false);
  });
  it("上限超えの入力を弾く", () => {
    const q = { id: "q", kind: "likert" as const, text: "?", agreeTypeId: "A", disagreeTypeId: null, points: 1 };
    expect(QuizDefinitionSchema.safeParse(base({ questions: [q], types: Array.from({ length: 21 }, (_, i) => ({ id: `t${i}`, name: "t", description: "" })) })).success).toBe(false);
    expect(QuizDefinitionSchema.safeParse(base({ questions: Array.from({ length: 51 }, (_, i) => ({ ...q, id: `q${i}` })) })).success).toBe(false);
    expect(QuizDefinitionSchema.safeParse(base({ questions: [q], title: "あ".repeat(61) })).success).toBe(false);
    expect(QuizDefinitionSchema.safeParse(base({ questions: [q] })).success).toBe(true);
  });
});
