"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowser } from "@/lib/supabase/client";

const MAX_NAME = 30;
const AVATAR_SIZE = 256;

/** 画像を正方形に切り抜いて 256px の WebP にする */
async function toAvatarBlob(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("画像を変換できませんでした"))), "image/webp", 0.85),
  );
}

export function ProfileForm({ userId, initialName, initialAvatar }: { userId: string; initialName: string; initialAvatar: string | null }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<string | null>(initialAvatar);
  const [pending, setPending] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("画像ファイルを選んでください");
    try {
      const blob = await toAvatarBlob(file);
      setPending(blob);
      setPreview(URL.createObjectURL(blob));
      setError("");
    } catch {
      setError("この画像は使えません");
    }
  }

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) return setError("名前を入力してください");
    setSaving(true);
    setError("");
    try {
      const supabase = createSupabaseBrowser();
      let url = avatar;
      if (pending) {
        const path = `${userId}/${Date.now()}.webp`;
        const { error: upErr } = await supabase.storage
          .from("shindan-avatars")
          .upload(path, pending, { contentType: "image/webp", upsert: false });
        if (upErr) throw upErr;
        url = supabase.storage.from("shindan-avatars").getPublicUrl(path).data.publicUrl;
      }
      const { error: dbErr } = await supabase
        .from("shindan_profiles")
        .upsert({ user_id: userId, display_name: trimmed, avatar_url: url, updated_at: new Date().toISOString() });
      if (dbErr) throw dbErr;
      router.push("/my");
      router.refresh();
    } catch (e) {
      console.error(e);
      setError("保存できませんでした");
      setSaving(false);
    }
  }

  const shown = preview ?? avatar;

  return (
    <div className="space-y-7">
      <div className="flex items-center gap-5">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className="size-24 rounded-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid size-24 place-items-center rounded-full bg-ink text-3xl font-bold text-white">{name.trim().slice(0, 1) || "?"}</span>
        )}
        <div className="flex flex-col items-start gap-2">
          <button className="btn btn-quiet" onClick={() => fileRef.current?.click()}>
            画像を選ぶ
          </button>
          {shown && (
            <button
              className="text-sm text-mute underline underline-offset-4 hover:text-ink"
              onClick={() => {
                setAvatar(null);
                setPending(null);
                setPreview(null);
              }}
            >
              画像をなしにする
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={pick} tabIndex={-1} aria-hidden />
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block font-bold">名前</span>
        <input className="field" value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} />
      </label>

      {error && (
        <p role="alert" className="text-sm font-bold text-rose">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button className="btn btn-primary" onClick={save} disabled={saving}>
          {saving ? "保存中…" : "保存"}
        </button>
        <button className="btn btn-quiet" onClick={() => router.push("/my")} disabled={saving}>
          キャンセル
        </button>
      </div>
    </div>
  );
}
