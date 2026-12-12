import type { QuizType } from "@/lib/schema";

type Props = {
  types: QuizType[];
  /** 補正前(または唯一)の出現率 */
  rate: Record<string, number>;
  /** 補正後の出現率。あるときは2本並べる */
  after?: Record<string, number>;
  /** 目安線(1/K) */
  target?: number;
  /** 目安から外れたタイプのID */
  flagged?: Set<string>;
  compact?: boolean;
};

const pct = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;

/** タイプごとの出現率の横棒グラフ。目安線を縦に引く */
export function RateBars({ types, rate, after, target, flagged, compact }: Props) {
  const values = [...Object.values(rate), ...(after ? Object.values(after) : []), target ?? 0];
  // 目盛りの上限:最大値を少し超える 10% 刻み
  const max = Math.min(1, Math.max(0.2, Math.ceil((Math.max(...values) + 0.02) * 10) / 10));
  const w = (x: number) => `${(Math.max(0, x) / max) * 100}%`;
  return (
    <div role="table" aria-label="タイプごとの出現率" className={compact ? "space-y-2" : "space-y-3"}>
      {types.map((t) => {
        const r = rate[t.id] ?? 0;
        const a = after?.[t.id];
        const bad = flagged?.has(t.id);
        return (
          <div role="row" key={t.id} className="grid grid-cols-[minmax(5.5rem,9rem)_1fr] items-center gap-3">
            <div role="rowheader" className={`truncate text-sm ${bad ? "font-bold text-rose" : ""}`} title={t.name}>
              {t.name || "(名前なし)"}
            </div>
            <div role="cell" className="flex items-center gap-2">
              <div className="relative flex-1 space-y-1 py-0.5">
                {target !== undefined && (
                  <div
                    aria-hidden
                    className="absolute -top-1 -bottom-1 w-0 border-l-2 border-dashed border-ink/45"
                    style={{ left: w(target) }}
                  />
                )}
                <Bar value={r} width={w(r)} tone={after ? "muted" : bad ? "rose" : "cobalt"} />
                {a !== undefined && <Bar value={a} width={w(a)} tone={bad ? "rose" : "cobalt"} />}
              </div>
              <div className={`${after ? "w-24" : "w-12"} shrink-0 text-right text-xs leading-[1.1rem] tabular-nums text-mute`}>
                {a !== undefined ? (
                  <>
                    <span className="sr-only">補正前 </span>
                    {pct(r)}
                    <span aria-hidden> → </span>
                    <span className="sr-only">補正後 </span>
                    <span className="font-bold text-ink">{pct(a)}</span>
                  </>
                ) : (
                  pct(r)
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Bar({ value, width, tone }: { value: number; width: string; tone: "cobalt" | "rose" | "muted" }) {
  const color = tone === "cobalt" ? "bg-cobalt" : tone === "rose" ? "bg-rose" : "bg-[#aab2c8]";
  return (
    <div className="h-3">
      <div
        className={`h-full rounded-r-full ${color} transition-[width] duration-500 ease-out`}
        style={{ width, minWidth: value > 0 ? 3 : 0 }}
      />
    </div>
  );
}
