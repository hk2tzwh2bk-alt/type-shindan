import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Editor } from "@/components/Editor";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "診断を作る", robots: { index: false } };

export default async function NewPage() {
  if (!(await getCurrentUser())) redirect("/login?next=/new");
  return <Editor mode="new" />;
}
