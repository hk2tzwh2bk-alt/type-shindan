"use client";

import { useState } from "react";
import type { QuizType } from "@/lib/schema";
import { RateBars } from "./RateBars";

type Props = { title: string; types: QuizType[]; before: Record<string, number>; after: Record<string, number> };

/** トップページの実演:バランス調整のオンオフで出現率が変わる */
export function BalanceDemo({ title, types, before, after }: Props) {
  const [on, setOn] = useState(false);
  const rate = on ? after : before;
  const target = 1 / types.length;
  const flagged = new Set(types.filter((t) => rate[t.id] > target * 2 || rate[t.id] < target / 2).map((t) => t.id));
  return (
    <div className="rounded-3xl bg-card p-5 sm:p-7">
      <p className="text-sm text-mute">{title}</p>
      <p className="mb-5 text-lg font-bold">でたらめに答えたときの結果</p>
      <RateBars types={types} rate={rate} target={target} flagged={flagged} compact />
      <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5">
        <label className="flex shrink-0 cursor-pointer items-center gap-3 font-bold whitespace-nowrap">
          <span className="relative inline-flex">
            <input type="checkbox" role="switch" className="peer sr-only" checked={on} onChange={(e) => setOn(e.target.checked)} />
            <span className="h-7 w-12 rounded-full bg-line transition-colors peer-checked:bg-cobalt peer-focus-visible:outline-3 peer-focus-visible:outline-marigold" />
            <span className="absolute top-1 left-1 size-5 rounded-full bg-white transition-transform peer-checked:translate-x-5" />
          </span>
          バランス調整
        </label>
        <span className="text-right text-sm text-mute" aria-live="polite">
          {on ? "どのタイプも同じくらい出ます" : "出すぎるタイプがあります"}
        </span>
      </div>
    </div>
  );
}
