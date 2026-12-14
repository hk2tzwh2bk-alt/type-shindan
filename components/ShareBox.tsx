"use client";

import { useEffect, useState } from "react";

/** path: 共有するページ(診断の最初のページ) / image: 結果画像 */
export function ShareBox({ text, path, image }: { text: string; path: string; image?: string }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState<"" | "text" | "url">("");
  const [imgState, setImgState] = useState<"" | "busy" | "error">("");
  const [canShareFile, setCanShareFile] = useState(false);
  useEffect(() => setUrl(new URL(path, window.location.origin).href), [path]);
  useEffect(() => {
    const probe = new File([""], "a.png", { type: "image/png" });
    setCanShareFile(typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] }));
  }, []);

  async function saveImage() {
    if (!image) return;
    setImgState("busy");
    try {
      const res = await fetch(image);
      if (!res.ok) throw new Error(String(res.status));
      const file = new File([await res.blob()], "shindan.png", { type: "image/png" });
      if (canShareFile && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: `${text}\n${url}` });
        } catch (e) {
          if ((e as Error).name !== "AbortError") throw e;
        }
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
      setImgState("");
    } catch (e) {
      console.error(e);
      setImgState("error");
    }
  }

  async function copy(kind: "text" | "url") {
    const value = kind === "text" ? `${text}\n${url}` : url;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      window.prompt("コピーしてください", value);
    }
  }

  const tweet = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;

  return (
    <div className="space-y-3">
      <p className="font-bold">結果を共有する</p>
      <p className="rounded-xl bg-card px-4 py-3 text-sm">
        {text}
        <br />
        <span className="break-all text-mute">{url}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {image && (
          <button className="btn btn-quiet" onClick={saveImage} disabled={imgState === "busy"}>
            {imgState === "busy" ? "画像を作っています…" : canShareFile ? "画像で共有" : "画像を保存"}
          </button>
        )}
        <button className="btn btn-quiet" onClick={() => copy("text")}>
          {copied === "text" ? "コピーしました" : "文章とURLをコピー"}
        </button>
        <button className="btn btn-quiet" onClick={() => copy("url")}>
          {copied === "url" ? "コピーしました" : "URLだけコピー"}
        </button>
        <a className="btn btn-quiet" href={tweet} target="_blank" rel="noopener noreferrer">
          Xに投稿
        </a>
      </div>
      {imgState === "error" && (
        <p role="alert" className="text-sm font-bold text-rose">
          画像を用意できませんでした
        </p>
      )}
      <p aria-live="polite" className="sr-only">
        {copied && "コピーしました"}
      </p>
    </div>
  );
}
