"use client";

import { useRef, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { resizeImage } from "@/lib/resizeImage";

const BUCKET = "shindan-type-images";

/** タイプの画像。選ぶとすぐ縮小してアップロードする */
export function TypeImageInput({ value, onChange, label }: { value?: string; onChange: (url: string | undefined) => void; label: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("画像ファイルを選んでください");
    setBusy(true);
    setError("");
    try {
      // 結果画像の生成で使えるよう JPEG にする
      const blob = await resizeImage(file, { max: 1000, type: "image/jpeg" });
      const supabase = createSupabaseBrowser();
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("not logged in");
      const path = `${data.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) throw upErr;
      onChange(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
    } catch (err) {
      console.error(err);
      setError("画像を追加できませんでした");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="size-20 rounded-xl bg-paper object-cover" />
      )}
      <button type="button" className="btn btn-quiet py-1.5" disabled={busy} onClick={() => fileRef.current?.click()}>
        {busy ? "アップロード中…" : value ? "画像を変更" : "画像を追加"}
      </button>
      {value && !busy && (
        <button type="button" className="text-sm text-mute underline underline-offset-4 hover:text-ink" onClick={() => onChange(undefined)}>
          画像を外す
        </button>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label={label} onChange={pick} />
      {error && (
        <p role="alert" className="w-full text-sm font-bold text-rose">
          {error}
        </p>
      )}
    </div>
  );
}
