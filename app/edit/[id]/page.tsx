import type { Metadata } from "next";
import { getQuizForEdit } from "@/lib/db";
import { getCurrentUser } from "@/lib/supabase/server";
import { Editor } from "@/components/Editor";
import { GuestEdit } from "@/components/GuestEdit";

export const metadata: Metadata = { title: "診断を編集", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

export default async function EditPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { created } = await searchParams;
  const user = await getCurrentUser();
  const row = user ? await getQuizForEdit(id) : null;
  if (row) {
    return <Editor mode="edit" id={id} initial={row.definition} initialVisibility={row.visibility} justCreated={created === "1"} />;
  }
  // ログインせずに作った診断は、このブラウザの編集キーか編集用リンクで開く
  return <GuestEdit id={id} loggedIn={Boolean(user)} justCreated={created === "1"} />;
}
