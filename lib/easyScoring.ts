import type { ChoiceOption, LikertQuestion, Question } from "./schema";

/**
 * かんたん点数設定。
 * 選択肢は「どのタイプ向きか」を1つ、5段階は「そう思う人」「そう思わない人」のタイプを選ぶだけで点数が決まる。
 * 点数は質問ごとに 2.5〜3.5 で少しずつ変え、同点が出にくいようにする。
 */
export function easyWeight(questionId: string): number {
  let h = 0;
  for (const c of questionId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 2.5 + (h % 5) * 0.25;
}

function topKey(points: Record<string, number>, sign: 1 | -1): string | null {
  let best: string | null = null;
  let bestV = 0;
  for (const [k, v] of Object.entries(points)) {
    if (v * sign > bestV) {
      best = k;
      bestV = v * sign;
    }
  }
  return best;
}

export function optionType(o: ChoiceOption): string | null {
  return topKey(o.points, 1);
}

export function setOptionType(o: ChoiceOption, questionId: string, typeId: string | null): ChoiceOption {
  return { ...o, points: typeId ? { [typeId]: easyWeight(questionId) } : {} };
}

export function likertTypes(q: LikertQuestion): { agree: string | null; disagree: string | null } {
  return { agree: topKey(q.points, 1), disagree: topKey(q.points, -1) };
}

export function setLikertTypes(q: LikertQuestion, agree: string | null, disagree: string | null): LikertQuestion {
  const w = easyWeight(q.id);
  const points: Record<string, number> = {};
  if (agree) points[agree] = w;
  if (disagree && disagree !== agree) points[disagree] = -w;
  return { ...q, points };
}

/** かんたん点数設定に切り替えたときに失われる点数があるか */
export function losesDetail(q: Question): boolean {
  const nonzero = (p: Record<string, number>) => Object.values(p).filter((v) => v !== 0);
  if (q.kind === "likert") {
    const v = nonzero(q.points);
    return v.filter((x) => x > 0).length > 1 || v.filter((x) => x < 0).length > 1;
  }
  return q.options.some((o) => {
    const v = nonzero(o.points);
    return v.length > 1 || v.some((x) => x < 0);
  });
}

/** かんたん点数設定の形にそろえる */
export function toEasy(q: Question): Question {
  if (q.kind === "likert") {
    const { agree, disagree } = likertTypes(q);
    return setLikertTypes(q, agree, disagree);
  }
  return { ...q, options: q.options.map((o) => setOptionType(o, q.id, optionType(o))) };
}
