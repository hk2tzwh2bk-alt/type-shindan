"use client";

import { useEffect, useState } from "react";

/** path: 共有するページ(診断の最初のページ) */
export function ShareBox({ text, path }: { text: string; path: string }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState<"" | "text" | "url">("");
  useEffect(() => setUrl(new URL(path, window.location.origin).href), [path]);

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
      <p aria-live="polite" className="sr-only">
        {copied && "コピーしました"}
      </p>
    </div>
  );
}
