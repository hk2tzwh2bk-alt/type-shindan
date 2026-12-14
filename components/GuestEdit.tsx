"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { QuizDefinition, Visibility } from "@/lib/schema";
import { getGuestKey, removeGuestKeys, setGuestKey } from "@/lib/guestKeys";
import { Editor } from "./Editor";

type State =
  | { kind: "loading" }
  | { kind: "denied" }
  | { kind: "error" }
  | { kind: "ready"; key: string; definition: QuizDefinition; visibility: Visibility };

export function GuestEdit({ id, loggedIn, justCreated }: { id: string; loggedIn: boolean; justCreated: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // 編集用リンク(#key=...)で開いたらこのブラウザに覚えさせて、アドレスからは消す
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get("key");
    if (fromHash) {
      setGuestKey(id, fromHash);
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    const key = fromHash ?? getGuestKey(id);
    if (!key) return setState({ kind: "denied" });

    if (loggedIn) {
      // ログイン中なら自分の診断にしてから開き直す
      fetch("/api/quizzes/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: [{ id, key }] }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { done: string[] } | null) => {
          if (data) removeGuestKeys(data.done);
          setState({ kind: "denied" });
          router.refresh();
        })
        .catch(() => setState({ kind: "error" }));
      return;
    }

    fetch(`/api/quizzes/${encodeURIComponent(id)}/edit`, { headers: { "x-edit-key": key } })
      .then(async (r) => {
        if (r.status === 403) return setState({ kind: "denied" });
        if (!r.ok) return setState({ kind: "error" });
        const data = await r.json();
        setState({ kind: "ready", key, definition: data.definition, visibility: data.visibility });
      })
      .catch(() => setState({ kind: "error" }));
  }, [id, loggedIn, router]);

  if (state.kind === "ready") {
    return (
      <Editor
        mode="edit"
        id={id}
        initial={state.definition}
        initialVisibility={state.visibility}
        justCreated={justCreated}
        guestKey={state.key}
      />
    );
  }
  if (state.kind === "loading") return <p className="px-5 py-16 text-center text-mute">読み込み中…</p>;
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-16">
      <h1 className="font-display text-3xl">{state.kind === "error" ? "読み込めませんでした" : "編集できません"}</h1>
      {state.kind === "denied" && !loggedIn && (
        <p className="text-mute">ログインせずに作った診断は、作ったブラウザか編集用リンクから開けます。</p>
      )}
      <div className="flex flex-wrap gap-2">
        {loggedIn ? (
          <Link href="/my" className="btn btn-quiet">
            マイページへ
          </Link>
        ) : (
          <Link href={`/login?next=${encodeURIComponent(`/edit/${id}`)}`} className="btn btn-quiet">
            ログイン
          </Link>
        )}
      </div>
    </main>
  );
}
