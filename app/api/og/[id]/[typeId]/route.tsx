import { getPublishedQuiz } from "@/lib/db";
import { resultImage } from "@/lib/ogImage";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; typeId: string }> }) {
  const { id, typeId } = await params;
  const def = await getPublishedQuiz(decodeURIComponent(id)).catch(() => null);
  if (!def) return new Response("not found", { status: 404 });
  const and = new URL(req.url).searchParams.get("and");
  const ids = [decodeURIComponent(typeId), ...(and ? and.split(",").slice(0, 3) : [])];
  const types = ids.map((tid) => def.types.find((t) => t.id === tid)).filter((t) => t !== undefined);
  if (types.length === 0) return new Response("not found", { status: 404 });
  return resultImage(def, types);
}
