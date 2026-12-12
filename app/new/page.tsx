import type { Metadata } from "next";
import { Editor } from "@/components/Editor";

export const metadata: Metadata = { title: "診断を作る", robots: { index: false } };

export default function NewPage() {
  return <Editor mode="new" />;
}
