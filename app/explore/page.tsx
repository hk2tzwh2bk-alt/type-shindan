import { redirect } from "next/navigation";

/** 一覧はトップページに統合した。古いURLはトップへ送る */
export default async function ExplorePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = new URLSearchParams(await searchParams);
  const s = sp.toString();
  redirect(s ? `/?${s}` : "/");
}
