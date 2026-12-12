/// <reference lib="webworker" />
import { calibrate, lint, maxPoints, simulate, type Warning } from "@/lib/engine";
import type { Calibration, QuizDefinition } from "@/lib/schema";

export type BalanceRequest = { seq: number; def: QuizDefinition };
export type BalanceResponse = {
  seq: number;
  calibration: Calibration;
  before: Record<string, number>;
  after: Record<string, number>;
  warnings: Warning[];
  maxPoints: Record<string, number>;
};

const SIM_N = 3000;
const SIM_SEED = 7;

self.onmessage = (e: MessageEvent<BalanceRequest>) => {
  const { seq, def } = e.data;
  const calibration = calibrate(def);
  const withCal = { ...def, calibration };
  const before = simulate(withCal, SIM_N, SIM_SEED, { ...def.settings, balance: false }).rate;
  const after = simulate(withCal, SIM_N, SIM_SEED, { ...def.settings, balance: true }).rate;
  const res: BalanceResponse = {
    seq,
    calibration,
    before,
    after,
    warnings: lint(withCal, def.settings.balance ? after : before),
    maxPoints: maxPoints(def),
  };
  (self as unknown as Worker).postMessage(res);
};
