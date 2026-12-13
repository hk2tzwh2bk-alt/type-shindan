import type { Metadata } from "next";
import Link from "next/link";
import { dbConfigured, getQuizForEdit } from "@/lib/db";
import { Editor } from "@/components/Editor";

export const metadata: Metadata = { title: "診断を編集", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ key?: string }> };

export default async function EditPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { key } = await searchParams;
  const row = key && dbConfigured() ? await getQuizForEdit(id, key) : null;
  if (!row || !key) {
    return (
      <main className="mx-auto max-w-2xl space-y-5 px-5 py-16">
        <h1 className="font-display text-3xl">編集できません</h1>
        <p className="text-mute">編集URLが正しくないか、途中で切れています。作成したときに控えた編集URLを、最後までそのまま開いてください。</p>
        <Link href="/" className="btn btn-quiet">
          トップに戻る
        </Link>
      </main>
    );
  }
  return <Editor mode="edit" id={id} editKey={key} initial={row.definition} initialVisibility={row.visibility} />;
}
