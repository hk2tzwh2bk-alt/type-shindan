import { SAMPLES } from "./samples";
import { simulate, withCalibration } from "./engine";

export const DEMO_ID = "sample-kyujitsu";

/** トップページの実演用の出現率。重い計算なので、結果を demoRates.json に保存して使う */
export function computeDemoRates() {
  const base = SAMPLES[DEMO_ID];
  // 標準化なしの素の点数で偏りを見せ、調整後と比べる
  const def = withCalibration({ ...base, settings: { ...base.settings, standardize: false, balance: true } });
  const round = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v * 1e4) / 1e4]));
  return {
    before: round(simulate(def, 3000, 7, { ...def.settings, balance: false }).rate),
    after: round(simulate(def, 3000, 7).rate),
  };
}
