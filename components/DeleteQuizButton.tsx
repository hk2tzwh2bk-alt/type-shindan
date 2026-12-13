"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteQuizButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm(`「${title || "タイトルなし"}」を削除しますか? 回答数も含めて元に戻せません。`)) return;
    setBusy(true);
    const res = await fetch(`/api/quizzes/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      const data = await res?.json().catch(() => ({}));
      window.alert(data?.error ?? "削除できませんでした。時間をおいてもう一度試してください");
      return;
    }
    localStorage.removeItem(`shindan:draft:${id}`);
    router.refresh();
  }
  return (
    <button className="btn btn-danger py-1.5" onClick={remove} disabled={busy}>
      {busy ? "削除中…" : "削除"}
    </button>
  );
}
