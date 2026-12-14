"use client";

import { useEffect, useRef, useState } from "react";
import { QUESTION_IDEAS } from "@/lib/questionIdeas";

export function IdeasDialog({
  used,
  onAdd,
  onClose,
}: {
  used: Set<string>;
  onAdd: (kind: "likert" | "choice", text: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-paper p-0 text-ink backdrop:bg-ink/40 sm:m-auto sm:h-auto sm:max-h-[85dvh] sm:max-w-xl sm:rounded-2xl"
    >
      <div className="sticky top-0 flex items-center justify-between border-b border-line bg-paper px-5 py-3">
        <span className="font-bold">質問のアイデア</span>
        <button className="btn btn-quiet py-1.5" onClick={() => ref.current?.close()}>
          閉じる
        </button>
      </div>
      <div className="space-y-6 px-5 py-5">
        {QUESTION_IDEAS.map((g) => (
          <section key={g.title}>
            <h3 className="mb-2 text-sm font-bold text-mute">
              {g.title}
              <span className="ml-2 rounded-full bg-card px-2 py-0.5 text-xs">{g.kind === "likert" ? "5段階" : "選択肢"}</span>
            </h3>
            <ul className="divide-y divide-line rounded-xl bg-card">
              {g.items.map((text) => {
                const done = used.has(text) || added.has(text);
                return (
                  <li key={text}>
                    <button
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-cobalt-soft disabled:hover:bg-transparent"
                      disabled={done}
                      onClick={() => {
                        onAdd(g.kind, text);
                        setAdded((s) => new Set(s).add(text));
                      }}
                    >
                      <span className={done ? "text-mute" : ""}>{text}</span>
                      <span className={`shrink-0 text-sm font-bold ${done ? "text-mute" : "text-cobalt"}`}>{done ? "追加済み" : "追加"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  );
}
