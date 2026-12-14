"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { readGuestKeys, removeGuestKeys } from "@/lib/guestKeys";

/** ログイン中、このブラウザでログインせずに作った診断を自分のものにする */
export function ClaimGuestQuizzes() {
  const router = useRouter();
  useEffect(() => {
    const items = Object.entries(readGuestKeys()).map(([id, key]) => ({ id, key }));
    if (items.length === 0) return;
    fetch("/api/quizzes/claim", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ items: items.slice(0, 50) }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { done: string[]; claimed: string[] } | null) => {
        if (!data) return;
        removeGuestKeys(data.done);
        if (data.claimed.length > 0) router.refresh();
      })
      .catch(() => {});
  }, [router]);
  return null;
}
