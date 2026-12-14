import { getPublishedQuiz } from "@/lib/db";
import { quizImage } from "@/lib/ogImage";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const def = await getPublishedQuiz(decodeURIComponent(id)).catch(() => null);
  if (!def) return new Response("not found", { status: 404 });
  return quizImage(def);
}
