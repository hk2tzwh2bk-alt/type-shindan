import { describe, expect, it } from "vitest";
import { easyWeight, losesDetail, setLikertTypes, setOptionType, toEasy, likertTypes, optionType } from "./easyScoring";
import type { ChoiceQuestion, LikertQuestion } from "./schema";

describe("かんたん点数設定", () => {
  it("点数は 2.5〜3.5 で質問ごとに決まる", () => {
    for (const id of ["a", "b", "q1", "xyz123"]) {
      const w = easyWeight(id);
      expect(w).toBeGreaterThanOrEqual(2.5);
      expect(w).toBeLessThanOrEqual(3.5);
      expect(easyWeight(id)).toBe(w);
    }
  });
  it("5段階: そう思う/そう思わないのタイプから点数を作り、読み戻せる", () => {
    const q: LikertQuestion = { id: "q", kind: "likert", text: "", points: {} };
    const n = setLikertTypes(q, "A", "B");
    expect(n.points).toEqual({ A: easyWeight("q"), B: -easyWeight("q") });
    expect(likertTypes(n)).toEqual({ agree: "A", disagree: "B" });
    expect(setLikertTypes(q, "A", "A").points).toEqual({ A: easyWeight("q") });
  });
  it("選択肢: タイプを1つ選ぶと点数が入る", () => {
    const o = setOptionType({ id: "o", label: "", points: {} }, "q", "C");
    expect(o.points).toEqual({ C: easyWeight("q") });
    expect(optionType(o)).toBe("C");
    expect(setOptionType(o, "q", null).points).toEqual({});
  });
  it("細かい点数はかんたん設定に変えると失われる", () => {
    const q: ChoiceQuestion = { id: "q", kind: "choice", text: "", options: [{ id: "a", label: "", points: { A: 3, B: 1 } }, { id: "b", label: "", points: {} }] };
    expect(losesDetail(q)).toBe(true);
    const e = toEasy(q) as ChoiceQuestion;
    expect(e.options[0].points).toEqual({ A: easyWeight("q") });
    expect(losesDetail(e)).toBe(false);
  });
});
