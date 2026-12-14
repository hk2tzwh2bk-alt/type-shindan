import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedQuiz } from "@/lib/db";
import { ShareBox } from "@/components/ShareBox";
import { ReportButton } from "@/components/ReportButton";
import { SAMPLES } from "@/lib/samples";
import { Themed } from "@/components/Themed";

type Props = {
  params: Promise<{ id: string; typeId: string }>;
  searchParams: Promise<{ and?: string }>;
};

async function load(props: Props) {
  const { id, typeId } = await props.params;
  const { and } = await props.searchParams;
  const def = await getPublishedQuiz(id).catch(() => null);
  if (!def) return null;
  const ids = [typeId, ...(and ? and.split(",") : [])].map(decodeURIComponent);
  const types = ids.map((tid) => def.types.find((t) => t.id === tid)).filter((t) => t !== undefined);
  if (types.length === 0) return null;
  const image = `/api/og/${encodeURIComponent(id)}/${encodeURIComponent(types[0].id)}${
    types.length > 1 ? `?and=${types.slice(1).map((t) => encodeURIComponent(t.id)).join(",")}` : ""
  }`;
  return { id, def, types, image };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const data = await load(props);
  if (!data) return { title: "結果が見つかりません" };
  const names = data.types.map((t) => t.name).join("・");
  const title = `${data.def.title}:${names}`;
  return {
    title,
    description: data.types[0].description.slice(0, 120),
    openGraph: {
      title,
      description: data.types[0].description.slice(0, 120),
      images: [data.image],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function ResultPage(props: Props) {
  const data = await load(props);
  if (!data) notFound();
  const { id, def, types, image } = data;
  const names = types.map((t) => t.name).join("と");
  return (
    <Themed theme={def.theme} className="min-h-[85dvh]">
      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-16">
        <p className="text-sm text-mute">{def.title}</p>
        <p className="mt-6 font-bold">{types.length > 1 ? "あなたは、同点でこの2つのタイプです" : "あなたは"}</p>
        <div className="mt-3 space-y-10">
          {types.map((t) => (
            <section key={t.id}>
              {t.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.image} alt={t.name} className="mb-6 max-h-[28rem] w-auto max-w-full rounded-2xl" />
              )}
              <h1 className="font-display text-4xl leading-tight text-cobalt sm:text-5xl">{t.name}</h1>
              {t.description && <p className="mt-5 max-w-[34em] whitespace-pre-wrap text-lg leading-loose">{t.description}</p>}
            </section>
          ))}
        </div>
        <div className="mt-12 space-y-6 border-t-2 border-ink pt-8">
          <ShareBox text={`「${def.title}」の結果は ${names} でした`} path={`/q/${encodeURIComponent(id)}`} image={image} />
          <div className="flex flex-wrap gap-3">
            <Link href={`/q/${encodeURIComponent(id)}`} className="btn btn-primary px-8 py-3 text-base">
              自分もやってみる
            </Link>
            <Link href="/" className="btn btn-quiet px-6 py-3 text-base">
              ほかの診断を見る
            </Link>
          </div>
        </div>
        {!(id in SAMPLES) && (
          <div className="mt-16 text-right">
            <ReportButton quizId={id} />
          </div>
        )}
      </main>
    </Themed>
  );
}
