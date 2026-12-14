import type { Metadata } from "next";
import { Editor } from "@/components/Editor";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "診断を作る", robots: { index: false } };

export default async function NewPage() {
  const user = await getCurrentUser();
  return <Editor mode="new" loggedIn={Boolean(user)} />;
}
