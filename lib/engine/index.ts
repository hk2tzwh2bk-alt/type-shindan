import type { Answers, Calibration, QuizDefinition, QuizSettings } from "../schema";

export type TypeId = string;
export type Scores = Record<TypeId, number>;

/** 2つの値の差がこれ未満なら同点 */
export const TIE_EPS = 1e-9;
export const CALIBRATION_SAMPLES = 3000;
export const BALANCE_MAX_ITER = 150;
export const BALANCE_TOLERANCE = 0.02;
export const BALANCE_STEP = 0.5;
export const BALANCE_DECAY = 0.97;
export const DEFAULT_SEED = 20261212;

export const LIKERT_VALUES = [2, 1, 0, -1, -2] as const;

// ---------- 乱数 ----------

/** シード付き乱数 (mulberry32) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 1. 生の点数 ----------

export function likertGain(points: number, a: number): number {
  return (points * Math.abs(a)) / 2;
}

export function scoreRaw(def: QuizDefinition, answers: Answers): Scores {
  const scores: Scores = {};
  for (const t of def.types) scores[t.id] = 0;
  for (const q of def.questions) {
    const ans = answers[q.id];
    if (ans === undefined) continue;
    if (q.kind === "likert") {
      const a = Number(ans);
      if (!Number.isFinite(a) || a === 0) continue;
      const target = a > 0 ? q.agreeTypeId : q.disagreeTypeId;
      if (target === null || !(target in scores)) continue;
      scores[target] += likertGain(q.points, a);
    } else {
      const opt = q.options.find((o) => o.id === ans);
      if (!opt) continue;
      for (const [tid, p] of Object.entries(opt.points)) {
        if (tid in scores) scores[tid] += p;
      }
    }
  }
  return scores;
}

// ---------- 判定 ----------

export type JudgeResult = { typeIds: TypeId[]; scores: Scores };

/** 判定に使えるタイプか(σ=0 は到達不能として除外) */
function isEligible(tid: TypeId, cal: Calibration | undefined, def: QuizDefinition): boolean {
  if (cal) return (cal.std[tid] ?? 0) > 0;
  return receivesAnyPoints(def, tid);
}

export function finalScores(
  def: QuizDefinition,
  raw: Scores,
  cal: Calibration | undefined = def.calibration,
  settings: QuizSettings = def.settings,
): Scores {
  const out: Scores = {};
  for (const t of def.types) {
    let s = raw[t.id] ?? 0;
    if (settings.standardize && cal) {
      const sd = cal.std[t.id] ?? 0;
      s = sd > 0 ? (s - (cal.mean[t.id] ?? 0)) / sd : 0;
    }
    if (settings.balance && cal) s += cal.bias[t.id] ?? 0;
    out[t.id] = s;
  }
  return out;
}

export function pickWinners(
  def: QuizDefinition,
  scores: Scores,
  cal: Calibration | undefined,
  tieRule: QuizSettings["tieRule"],
): TypeId[] {
  let best = -Infinity;
  const winners: TypeId[] = [];
  for (const t of def.types) {
    if (!isEligible(t.id, cal, def)) continue;
    const s = scores[t.id];
    if (s > best + TIE_EPS) {
      best = s;
      winners.length = 0;
      winners.push(t.id);
    } else if (Math.abs(s - best) < TIE_EPS) {
      winners.push(t.id);
    }
  }
  if (winners.length === 0) return [];
  return tieRule === "first" ? [winners[0]] : winners;
}

export function judge(def: QuizDefinition, answers: Answers): JudgeResult {
  const raw = scoreRaw(def, answers);
  const scores = finalScores(def, raw);
  return { typeIds: pickWinners(def, scores, def.calibration, def.settings.tieRule), scores };
}

// ---------- シミュレーション ----------

/** ランダム回答を n 回作り、生の点数を行列(n × K)で返す */
type Compiled = (readonly (readonly [number, number])[])[][];

/** 質問を「選択肢ごとの加点リスト(タイプ番号, 点数)」に変換する */
function compile(def: QuizDefinition): Compiled {
  const index = new Map(def.types.map((t, i) => [t.id, i]));
  return def.questions.map((q) => {
    if (q.kind === "likert") {
      return LIKERT_VALUES.map((a) => {
        const target = a > 0 ? q.agreeTypeId : a < 0 ? q.disagreeTypeId : null;
        const k = target === null ? undefined : index.get(target);
        return k === undefined ? [] : [[k, likertGain(q.points, a)] as const];
      });
    }
    return q.options.map((o) =>
      Object.entries(o.points)
        .map(([tid, p]) => [index.get(tid), p] as const)
        .filter((e): e is readonly [number, number] => e[0] !== undefined),
    );
  });
}

export function sampleRaw(def: QuizDefinition, n: number, seed: number): Float64Array {
  const K = def.types.length;
  const rand = mulberry32(seed);
  const out = new Float64Array(n * K);
  const compiled = compile(def);
  for (let i = 0; i < n; i++) {
    const row = i * K;
    for (const choices of compiled) {
      const pick = choices[Math.floor(rand() * choices.length)];
      for (const [k, p] of pick) out[row + k] += p;
    }
  }
  return out;
}

export function rawStats(def: QuizDefinition, raws: Float64Array, n: number, weights?: Float64Array) {
  const K = def.types.length;
  const mean: Scores = {};
  const std: Scores = {};
  const w = (i: number) => (weights ? weights[i] : 1 / n);
  def.types.forEach((t, k) => {
    let m = 0;
    for (let i = 0; i < n; i++) m += raws[i * K + k] * w(i);
    let v = 0;
    for (let i = 0; i < n; i++) v += (raws[i * K + k] - m) ** 2 * w(i);
    const sd = Math.sqrt(v);
    mean[t.id] = m;
    std[t.id] = sd < 1e-12 ? 0 : sd;
  });
  return { mean, std };
}

/** サンプル済みの点数から、各タイプの出現率を数える。同点は等分する */
export function ratesFrom(
  def: QuizDefinition,
  raws: Float64Array,
  n: number,
  cal: Calibration,
  settings: QuizSettings,
  weights?: Float64Array,
): Scores {
  const K = def.types.length;
  const counts = new Float64Array(K);
  const eligible = def.types.map((t) => (cal.std[t.id] ?? 0) > 0);
  const mean = def.types.map((t) => cal.mean[t.id] ?? 0);
  const std = def.types.map((t) => cal.std[t.id] ?? 0);
  const bias = def.types.map((t) => cal.bias[t.id] ?? 0);
  const ties: number[] = [];
  for (let i = 0; i < n; i++) {
    let best = -Infinity;
    ties.length = 0;
    for (let k = 0; k < K; k++) {
      if (!eligible[k]) continue;
      let s = raws[i * K + k];
      if (settings.standardize) s = (s - mean[k]) / std[k];
      if (settings.balance) s += bias[k];
      if (s > best + TIE_EPS) {
        best = s;
        ties.length = 0;
        ties.push(k);
      } else if (Math.abs(s - best) < TIE_EPS) ties.push(k);
    }
    if (ties.length === 0) continue;
    const w = weights ? weights[i] : 1 / n;
    if (settings.tieRule === "first") counts[ties[0]] += w;
    else for (const k of ties) counts[k] += w / ties.length;
  }
  const rate: Scores = {};
  def.types.forEach((t, k) => (rate[t.id] = counts[k]));
  return rate;
}

export type SimulateResult = { rate: Scores; mean: Scores; std: Scores };

/**
 * ランダム回答で出現率を出す。
 * 標準化は今回のサンプルの μ・σ を使い、バランス補正は def.calibration.bias を使う。
 */
export function simulate(
  def: QuizDefinition,
  n: number,
  seed: number,
  settings: QuizSettings = def.settings,
): SimulateResult {
  const raws = sampleRaw(def, n, seed);
  const { mean, std } = rawStats(def, raws, n);
  const bias = def.calibration?.bias ?? {};
  const rate = ratesFrom(def, raws, n, { mean, std, bias }, settings);
  return { rate, mean, std };
}

// ---------- 2〜3. 標準化とバランス補正の計算 ----------

/** 回答の組み合わせがこれ以下なら、乱数を使わず全通りを数える */
export const EXACT_LIMIT = 60000;

/**
 * 補正の計算に使う回答の集まり。
 * 組み合わせが少ない診断は全通り(重み = 出る確率)、多い診断はランダム回答 3,000回。
 */
export function calibrationSample(def: QuizDefinition, seed: number) {
  const compiled = compile(def);
  const total = compiled.reduce((acc, c) => acc * c.length, 1);
  if (total > EXACT_LIMIT) {
    const n = CALIBRATION_SAMPLES;
    return { raws: sampleRaw(def, n, seed), n, weights: undefined };
  }
  const K = def.types.length;
  const raws = new Float64Array(total * K);
  const weights = new Float64Array(total).fill(1 / total);
  // 混合基数で全通りを数え上げる
  const digits = new Array(compiled.length).fill(0);
  for (let i = 0; i < total; i++) {
    const row = i * K;
    for (let qi = 0; qi < compiled.length; qi++) {
      for (const [k, p] of compiled[qi][digits[qi]]) raws[row + k] += p;
    }
    for (let qi = 0; qi < compiled.length; qi++) {
      digits[qi]++;
      if (digits[qi] < compiled[qi].length) break;
      digits[qi] = 0;
    }
  }
  return { raws, n: total, weights };
}

export function calibrate(def: QuizDefinition, seed: number = DEFAULT_SEED): Calibration {
  const { raws, n, weights } = calibrationSample(def, seed);
  const { mean, std } = rawStats(def, raws, n, weights);
  const bias: Scores = {};
  for (const t of def.types) bias[t.id] = 0;
  const cal: Calibration = { mean, std, bias };

  const eligible = def.types.filter((t) => std[t.id] > 0);
  const K = eligible.length;
  if (K < 2) return cal;
  const target = 1 / K;
  const settings: QuizSettings = { ...def.settings, balance: true };

  // 点数はとびとびの値をとるので、補正を一定の幅で動かし続けると行ったり来たりする。
  // 幅を少しずつ小さくし、いちばん偏りが小さかった補正値を採用する
  let best = { dev: Infinity, bias: { ...bias } };
  let step = BALANCE_STEP;
  for (let iter = 0; iter < BALANCE_MAX_ITER; iter++) {
    const rate = ratesFrom(def, raws, n, cal, settings, weights);
    const dev = Math.max(...eligible.map((t) => Math.abs(rate[t.id] - target)));
    if (dev < best.dev) best = { dev, bias: { ...bias } };
    if (dev <= BALANCE_TOLERANCE / 2) break;
    // 出現率の差を「スコアの尺度」に直してから足す。
    // 標準化しない場合は点数の散らばりが大きいので、σ を掛けて同じ効き方にそろえる
    for (const t of eligible) {
      const scale = def.settings.standardize ? 1 : std[t.id];
      bias[t.id] += step * K * (target - rate[t.id]) * scale;
    }
    step *= BALANCE_DECAY;
  }
  const out: Scores = {};
  for (const t of def.types) out[t.id] = round(best.bias[t.id] ?? 0);
  return { mean: roundAll(mean), std: roundAll(std), bias: out };
}

function round(x: number) {
  return Math.round(x * 1e6) / 1e6;
}
function roundAll(r: Scores): Scores {
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, round(v)]));
}

/** calibration を埋めた定義を返す */
export function withCalibration(def: QuizDefinition, seed: number = DEFAULT_SEED): QuizDefinition {
  return { ...def, calibration: calibrate({ ...def, calibration: undefined }, seed) };
}

// ---------- lint ----------

export type Warning =
  | { kind: "noPoints"; typeId: TypeId }
  | { kind: "unreachable"; typeId: TypeId }
  | { kind: "tooFrequent"; typeId: TypeId; rate: number }
  | { kind: "tooRare"; typeId: TypeId; rate: number };

export function receivesAnyPoints(def: QuizDefinition, tid: TypeId): boolean {
  return maxPoints(def)[tid] > 0;
}

/** タイプごとの「獲得できる最大点」 */
export function maxPoints(def: QuizDefinition): Scores {
  const out: Scores = {};
  for (const t of def.types) out[t.id] = 0;
  for (const q of def.questions) {
    if (q.kind === "likert") {
      if (q.agreeTypeId && q.agreeTypeId in out) out[q.agreeTypeId] += q.points;
      // 同じタイプが両端にあるときは、どちらか片側しか取れないので1回だけ数える
      if (q.disagreeTypeId && q.disagreeTypeId in out && q.disagreeTypeId !== q.agreeTypeId)
        out[q.disagreeTypeId] += q.points;
    } else {
      for (const t of def.types) {
        const best = Math.max(0, ...q.options.map((o) => o.points[t.id] ?? 0));
        out[t.id] += best;
      }
    }
  }
  return out;
}

/**
 * 診断の問題点を返す。rate を渡すと偏りの警告も出す。
 * 出現率の目安は 1/K の 2倍超 と 半分未満。
 */
export function lint(def: QuizDefinition, rate?: Scores): Warning[] {
  const warnings: Warning[] = [];
  const max = maxPoints(def);
  const reachable: TypeId[] = [];
  for (const t of def.types) {
    if (max[t.id] <= 0) warnings.push({ kind: "noPoints", typeId: t.id });
    else if (rate && rate[t.id] === 0) warnings.push({ kind: "unreachable", typeId: t.id });
    else if (def.calibration && def.calibration.std[t.id] === 0) warnings.push({ kind: "unreachable", typeId: t.id });
    else reachable.push(t.id);
  }
  if (rate && reachable.length > 0) {
    const target = 1 / reachable.length;
    for (const tid of reachable) {
      const r = rate[tid];
      if (r > target * 2) warnings.push({ kind: "tooFrequent", typeId: tid, rate: r });
      else if (r < target / 2) warnings.push({ kind: "tooRare", typeId: tid, rate: r });
    }
  }
  return warnings;
}
