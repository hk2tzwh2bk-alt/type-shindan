"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Answers, QuizDefinition } from "@/lib/schema";
import { judge, LIKERT_VALUES } from "@/lib/engine";

type Props = {
  def: QuizDefinition;
  /** 公開URLのID。結果ページへ移動するのに使う */
  quizId?: string;
  /** プレビュー時は移動せず、結果をここに返す */
  onFinish?: (typeIds: string[]) => void;
};

const LIKERT_LABELS: Record<number, string> = {
  2: "そう思う",
  1: "ややそう思う",
  0: "どちらでもない",
  [-1]: "あまりそう思わない",
  [-2]: "そう思わない",
};

export function resultPath(quizId: string, typeIds: string[]) {
  const [first, ...rest] = typeIds;
  const q = rest.length ? `?and=${rest.map(encodeURIComponent).join(",")}` : "";
  return `/q/${encodeURIComponent(quizId)}/r/${encodeURIComponent(first)}${q}`;
}

export function QuizPlayer({ def, quizId, onFinish }: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(-1); // -1 = 開始前
  const [answers, setAnswers] = useState<Answers>({});
  const [noResult, setNoResult] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const total = def.questions.length;
  const q = index >= 0 ? def.questions[index] : null;

  useEffect(() => {
    if (index >= 0) headingRef.current?.focus();
  }, [index]);

  function answer(value: number | string) {
    if (!q) return;
    const next = { ...answers, [q.id]: value };
    setAnswers(next);
    if (index < total - 1) {
      setIndex(index + 1);
      return;
    }
    const { typeIds } = judge(def, next);
    if (typeIds.length === 0) {
      setNoResult(true);
      return;
    }
    if (onFinish) onFinish(typeIds);
    else if (quizId) {
      // 回答数を記録する(失敗しても結果表示は止めない)
      fetch(`/api/quizzes/${encodeURIComponent(quizId)}/play`, { method: "POST", keepalive: true }).catch(() => {});
      router.push(resultPath(quizId, typeIds));
    }
  }

  if (index < 0) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-3xl sm:text-4xl">{def.title || "(タイトル未設定)"}</h1>
        {def.description && <p className="max-w-[38em] whitespace-pre-wrap text-mute">{def.description}</p>}
        <p className="text-sm text-mute">
          全{total}問 ・ {def.types.length}タイプ
        </p>
        <button className="btn btn-primary px-8 py-3 text-base" onClick={() => setIndex(0)}>
          診断をはじめる
        </button>
      </div>
    );
  }

  if (noResult) {
    return (
      <div className="space-y-4">
        <p className="font-bold">結果を出せませんでした。</p>
        <p className="text-sm text-mute">この診断には、どの回答でも点が入るタイプがありません。作成者がタイプと質問の点数を設定すると診断できるようになります。</p>
      </div>
    );
  }

  if (!q) return null;
  const current = answers[q.id];

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-mute">
          <span className="tabular-nums">
            {index + 1} / {total}
          </span>
          {index > 0 && (
            <button className="underline underline-offset-4 hover:text-ink" onClick={() => setIndex(index - 1)}>
              前の質問に戻る
            </button>
          )}
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index}
          aria-label="進み具合"
        >
          <div className="h-full rounded-full bg-cobalt transition-[width] duration-300" style={{ width: `${(index / total) * 100}%` }} />
        </div>
      </div>

      <h2 ref={headingRef} tabIndex={-1} className="min-h-[3.6em] text-xl font-bold leading-relaxed outline-none sm:text-2xl">
        {q.text || "(質問文が未入力です)"}
      </h2>

      {q.kind === "likert" ? (
        <fieldset>
          <legend className="sr-only">{q.text}</legend>
          <div className="flex items-center justify-between gap-1 sm:justify-center sm:gap-5">
            {LIKERT_VALUES.map((v) => {
              const size = { 2: 56, 1: 44, 0: 32 }[Math.abs(v)]!;
              const side = v > 0 ? "agree" : v < 0 ? "disagree" : "mid";
              const selected = current === v;
              const ring =
                side === "agree" ? "border-cobalt" : side === "disagree" ? "border-rose" : "border-[#aab2c8]";
              const fill =
                side === "agree" ? "bg-cobalt" : side === "disagree" ? "bg-rose" : "bg-[#aab2c8]";
              return (
                <button
                  key={v}
                  onClick={() => answer(v)}
                  aria-label={LIKERT_LABELS[v]}
                  aria-pressed={selected}
                  className="grid h-16 w-14 place-items-center sm:w-16"
                >
                  <span
                    className={`block rounded-full border-[3px] transition-colors ${ring} ${selected ? fill : "bg-card hover:opacity-80"}`}
                    style={{ width: size, height: size }}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-sm font-bold sm:mx-auto sm:max-w-[24rem]">
            <span className="text-cobalt">そう思う</span>
            <span className="text-rose">そう思わない</span>
          </div>
        </fieldset>
      ) : (
        <div className="grid gap-3" role="group" aria-label={q.text}>
          {q.options.map((o, oi) => (
            <button
              key={o.id}
              onClick={() => answer(o.id)}
              aria-pressed={current === o.id}
              className={`rounded-xl border-[1.5px] px-4 py-3.5 text-left font-medium transition-colors ${
                current === o.id ? "border-cobalt bg-cobalt text-white" : "border-line bg-card hover:border-ink"
              }`}
            >
              {o.label || `選択肢 ${oi + 1}`}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
