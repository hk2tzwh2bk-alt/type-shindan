import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedQuiz } from "@/lib/db";
import { QuizPlayer } from "@/components/QuizPlayer";
import { ReportButton } from "@/components/ReportButton";
import { SAMPLES } from "@/lib/samples";
import { Themed } from "@/components/Themed";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const def = await getPublishedQuiz(id).catch(() => null);
  if (!def) return { title: "診断が見つかりません" };
  return {
    title: def.title,
    description: def.description || `${def.types.length}タイプの診断です。`,
    openGraph: { title: def.title, description: def.description || undefined, images: [`/api/og/${encodeURIComponent(id)}`] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function QuizPage({ params }: Props) {
  const { id } = await params;
  const def = await getPublishedQuiz(id);
  if (!def) notFound();
  return (
    <Themed theme={def.theme} className="min-h-[85dvh]">
      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-16">
        <QuizPlayer def={def} quizId={id} />
        {!(id in SAMPLES) && (
          <div className="mt-16 text-right">
            <ReportButton quizId={id} />
          </div>
        )}
      </main>
    </Themed>
  );
}
