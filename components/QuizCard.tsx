import Link from "next/link";

export type CardData = {
  id: string;
  title: string;
  description: string;
  typeCount: number;
  questionCount: number;
  playCount?: number;
  official?: boolean;
};

export function QuizCard({ q }: { q: CardData }) {
  return (
    <Link
      href={`/q/${encodeURIComponent(q.id)}`}
      className="group flex h-full flex-col rounded-2xl bg-card p-5 transition-colors hover:bg-cobalt-soft"
    >
      {q.official && (
        <span className="mb-2 self-start rounded-full bg-marigold px-2 py-0.5 text-xs font-bold text-ink">公式</span>
      )}
      <span className="text-lg leading-snug font-bold group-hover:text-cobalt-deep">{q.title || "(タイトルなし)"}</span>
      {q.description && <span className="mt-2 line-clamp-2 text-sm text-mute">{q.description}</span>}
      <span className="mt-auto pt-4 text-xs text-mute tabular-nums">
        {q.questionCount}問 / {q.typeCount}タイプ
        {q.playCount !== undefined && q.playCount > 0 && <span className="ml-3">{q.playCount.toLocaleString("ja-JP")}回答</span>}
      </span>
    </Link>
  );
}

export function QuizGrid({ items }: { items: CardData[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((q) => (
        <li key={q.id}>
          <QuizCard q={q} />
        </li>
      ))}
    </ul>
  );
}
