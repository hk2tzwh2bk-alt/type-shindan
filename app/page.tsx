import Link from "next/link";
import { SAMPLES } from "@/lib/samples";
import { simulate, withCalibration } from "@/lib/engine";
import { listQuizzes, type QuizSummary } from "@/lib/db";
import { BalanceDemo } from "@/components/BalanceDemo";
import { QuizGrid } from "@/components/QuizCard";
import { SAMPLE_CARDS } from "@/lib/sampleCards";

// 一覧は1分ごとに作り直す
export const revalidate = 60;

const DEMO_ID = "sample-kyujitsu";

function demoRates() {
  const base = SAMPLES[DEMO_ID];
  // 標準化なしの素の点数で偏りを見せ、調整後と比べる
  const def = withCalibration({ ...base, settings: { ...base.settings, standardize: false, balance: true } });
  return {
    before: simulate(def, 3000, 7, { ...def.settings, balance: false }).rate,
    after: simulate(def, 3000, 7).rate,
  };
}

async function safeList(sort: "new" | "popular"): Promise<QuizSummary[]> {
  try {
    return await listQuizzes({ sort, limit: 6 });
  } catch (e) {
    console.error(e);
    return [];
  }
}

const STEPS = [
  { title: "タイプを決める", body: "結果として出したいタイプを2〜20個。名前と説明を書きます。" },
  { title: "質問と点数を書く", body: "5段階か選択肢の質問を作り、答えごとにどのタイプに何点入るかを決めます。" },
  { title: "公開する", body: "保存すると「みんなの診断」に並びます。URLだけで配る限定公開にもできます。" },
];

function SectionHead({ title, href, more }: { title: string; href: string; more: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="font-display text-2xl">{title}</h2>
      <Link href={href} className="text-sm font-bold text-cobalt underline-offset-4 hover:underline">
        {more}
      </Link>
    </div>
  );
}

export default async function Home() {
  const [popular, latest] = await Promise.all([safeList("popular"), safeList("new")]);
  const hasPlays = popular.some((q) => q.playCount > 0);
  const demo = SAMPLES[DEMO_ID];
  const { before, after } = demoRates();

  return (
    <main className="mx-auto max-w-5xl px-5">
      <section className="py-12 sm:py-16">
        <h1 className="font-display text-[clamp(2.1rem,7.4vw,3.6rem)] leading-[1.25]">
          <span className="block whitespace-nowrap">みんなが作った、</span>
          <span className="block whitespace-nowrap">タイプ診断。</span>
        </h1>
        <p className="mt-5 max-w-[32em] text-lg leading-relaxed">
          気になる診断に答えるのも、自分で作って公開するのも、ログインなしでできます。
        </p>
        <form action="/explore" role="search" className="mt-7 flex max-w-xl gap-2">
          <input className="field" type="search" name="q" maxLength={60} placeholder="性格、恋愛、趣味…で診断を探す" aria-label="診断を探す" />
          <button className="btn btn-primary shrink-0">探す</button>
        </form>
      </section>

      {latest.length === 0 ? (
        <section className="pb-14">
          <SectionHead title="サンプルの診断" href="/new" more="最初の診断を作る" />
          <QuizGrid items={SAMPLE_CARDS} />
        </section>
      ) : (
        <>
          {hasPlays && (
            <section className="pb-14">
              <SectionHead title="よく答えられている診断" href="/explore?sort=popular" more="もっと見る" />
              <QuizGrid items={popular} />
            </section>
          )}
          <section className="pb-14">
            <SectionHead title="新しく公開された診断" href="/explore" more="もっと見る" />
            <QuizGrid items={latest} />
          </section>
        </>
      )}

      <section className="grid items-start gap-10 border-t-2 border-ink py-12 sm:py-16 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div>
          <h2 className="font-display text-3xl leading-tight">診断を作る</h2>
          <p className="mt-4 max-w-[30em] leading-relaxed">
            タイプと質問と点数を決めるだけで作れます。作っている途中で、どのタイプがどれくらい出るかを確かめられるので、ひとつのタイプばかり出る診断になりません。
          </p>
          <ol className="mt-8 space-y-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[2.25rem_1fr] gap-3">
                <span className="font-display text-3xl leading-none text-cobalt tabular-nums">{i + 1}</span>
                <span>
                  <span className="block font-bold">{s.title}</span>
                  <span className="block text-sm text-mute">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link href="/new" className="btn btn-primary mt-8 px-7 py-3 text-base">
            診断を作る
          </Link>
        </div>
        <BalanceDemo title={demo.title} types={demo.types} before={before} after={after} />
      </section>
    </main>
  );
}
