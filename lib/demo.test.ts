import { expect, it } from "vitest";
import { computeDemoRates } from "./demo";
import saved from "./demoRates.json";

// サンプル診断や採点を変えたら、demoRates.json を作り直す(このテストの出力を貼る)
it("保存済みの実演データが今の採点と一致する", () => {
  expect(saved).toEqual(computeDemoRates());
});
