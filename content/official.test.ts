import { describe, expect, it } from "vitest";
import { QuizDefinitionSchema } from "@/lib/schema";
import { lint, simulate, withCalibration } from "@/lib/engine";
import { OFFICIAL_QUIZZES } from "./official";

describe("公式診断", () => {
  for (const { id, def } of OFFICIAL_QUIZZES) {
    it(`${id}: 定義が正しく、出現率に偏りがない`, () => {
      expect(QuizDefinitionSchema.safeParse(def).success).toBe(true);
      // 全タイプに点数が付いている
      for (const q of def.questions) {
        const sets = q.kind === "likert" ? [q.points] : q.options.map((o) => o.points);
        for (const p of sets) expect(Object.keys(p).sort()).toEqual(def.types.map((t) => t.id).sort());
      }
      // 補正なしでも大きく偏らない
      const raw = simulate(def, 20000, 7, { ...def.settings, balance: false }).rate;
      expect(lint(def, raw)).toEqual([]);
      const cal = withCalibration(def);
      const rate = simulate(cal, 20000, 11).rate;
      expect(lint(cal, rate)).toEqual([]);
      console.log(id, Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v.toFixed(3)])), Object.fromEntries(Object.entries(rate).map(([k, v]) => [k, v.toFixed(3)])));
    });
  }
});
