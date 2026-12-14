"use client";

import { useEffect, useRef, useState } from "react";

const REASONS: [string, string][] = [
  ["rights", "権利を侵害している(画像・キャラクターなど)"],
  ["offensive", "不快・攻撃的な内容"],
  ["personal", "個人情報が含まれている"],
  ["other", "その他"],
];

export function ReportButton({ quizId }: { quizId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="text-xs text-mute underline underline-offset-2 hover:text-ink" onClick={() => setOpen(true)}>
        この診断を報告
      </button>
      {open && <ReportDialog quizId={quizId} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReportDialog({ quizId, onClose }: { quizId: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function send() {
    if (!reason) return setError("理由を選んでください");
    setState("sending");
    setError("");
    try {
      const res = await fetch(`/api/quizzes/${encodeURIComponent(quizId)}/report`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason, detail }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "送信できませんでした");
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "送信できませんでした");
      setState("idle");
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-2xl bg-paper p-0 text-ink backdrop:bg-ink/40"
    >
      <div className="space-y-5 p-6">
        <h2 className="text-lg font-bold">この診断を報告</h2>
        {state === "done" ? (
          <>
            <p>報告を受け付けました。運営が確認します。</p>
            <button className="btn btn-primary" onClick={() => ref.current?.close()}>
              閉じる
            </button>
          </>
        ) : (
          <>
            <fieldset className="space-y-2">
              <legend className="sr-only">理由</legend>
              {REASONS.map(([v, label]) => (
                <label key={v} className="flex items-center gap-2.5">
                  <input type="radio" name="reason" value={v} checked={reason === v} onChange={() => setReason(v)} className="size-4 accent-cobalt" />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            <textarea
              className="field text-sm"
              rows={3}
              maxLength={500}
              placeholder="詳しい内容(任意)"
              aria-label="詳しい内容"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
            />
            {error && (
              <p role="alert" className="text-sm font-bold text-rose">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button className="btn btn-primary" disabled={state === "sending"} onClick={send}>
                {state === "sending" ? "送信中…" : "送信"}
              </button>
              <button className="btn btn-quiet" onClick={() => ref.current?.close()}>
                キャンセル
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
