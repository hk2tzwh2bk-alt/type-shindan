import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getQuizForEdit } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import { Editor } from "@/components/Editor";

export const metadata: Metadata = { title: "診断を編集", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

export default async function EditPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { created } = await searchParams;
  if (!(await getCurrentUser())) redirect(`/login?next=${encodeURIComponent(`/edit/${id}`)}`);
  const row = await getQuizForEdit(id);
  if (!row) {
    return (
      <main className="mx-auto max-w-2xl space-y-5 px-5 py-16">
        <h1 className="font-display text-3xl">編集できません</h1>
        <p className="text-mute">この診断がないか、別のアカウントで作られた診断です。作ったときと同じGoogleアカウントでログインしているか確かめてください。</p>
        <Link href="/my" className="btn btn-quiet">
          マイページへ
        </Link>
      </main>
    );
  }
  return <Editor mode="edit" id={id} initial={row.definition} initialVisibility={row.visibility} justCreated={created === "1"} />;
}
