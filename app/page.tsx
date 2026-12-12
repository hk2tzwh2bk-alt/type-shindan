import Link from "next/link";
import { SAMPLES } from "@/lib/samples";
import { simulate, withCalibration } from "@/lib/engine";
import { BalanceDemo } from "@/components/BalanceDemo";

export const dynamic = "force-static";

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

const STEPS = [
  { title: "タイプを決める", body: "結果として出したいタイプを2〜20個。名前と説明を書きます。" },
  { title: "質問と点数を書く", body: "「そう思う〜そう思わない」の5段階か、選択肢から選ぶ質問。答えごとに、どのタイプに何点入るかを決めます。" },
  { title: "URLを配る", body: "保存すると回答用のURLができます。答える人はログインなしで回答し、結果をSNSに共有できます。" },
];

export default function Home() {
  const demo = SAMPLES[DEMO_ID];
  const { before, after } = demoRates();
  return (
    <main className="mx-auto max-w-5xl px-5">
      <section className="grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div>
          <h1 className="font-display text-[clamp(2.1rem,7.4vw,3.6rem)] leading-[1.25]">
            <span className="block whitespace-nowrap">質問を書けば、</span>
            <span className="block whitespace-nowrap">タイプ診断になる。</span>
          </h1>
          <p className="mt-6 max-w-[30em] text-lg leading-relaxed">
            タイプと質問と点数を決めるだけで、自分だけの診断が作れます。作っている途中で、どのタイプがどれくらい出るかを確かめられるので、ひとつのタイプばかり出る診断になりません。
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/new" className="btn btn-primary px-7 py-3 text-base">
              診断を作る
            </Link>
            <Link href={`/q/${DEMO_ID}`} className="btn btn-quiet px-7 py-3 text-base">
              サンプルに答えてみる
            </Link>
          </div>
        </div>
        <BalanceDemo title={demo.title} types={demo.types} before={before} after={after} />
      </section>

      <section className="border-t-2 border-ink py-12 sm:py-16">
        <h2 className="font-display text-2xl">作り方</h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="font-display text-4xl text-cobalt tabular-nums">{i + 1}</span>
              <h3 className="mt-2 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-mute">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-line py-12">
        <h2 className="text-lg font-bold">サンプルの診断</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {Object.entries(SAMPLES).map(([id, s]) => (
            <li key={id}>
              <Link href={`/q/${id}`} className="block rounded-2xl bg-card p-5 transition-colors hover:bg-cobalt-soft">
                <span className="block font-bold">{s.title}</span>
                <span className="mt-1 block text-sm text-mute">
                  {s.questions.length}問・{s.types.length}タイプ
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
