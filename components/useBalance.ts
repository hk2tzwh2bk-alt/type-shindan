"use client";

import { useEffect, useRef, useState } from "react";
import type { QuizDefinition } from "@/lib/schema";
import type { BalanceRequest, BalanceResponse } from "@/workers/balance.worker";

/** 編集内容が変わるたびに、500ms 遅らせて Web Worker でシミュレーションする */
export function useBalance(def: QuizDefinition) {
  const workerRef = useRef<Worker | null>(null);
  const seqRef = useRef(0);
  const [result, setResult] = useState<BalanceResponse | null>(null);
  const [pending, setPending] = useState(true);

  useEffect(() => {
    const w = new Worker(new URL("../workers/balance.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<BalanceResponse>) => {
      if (e.data.seq === seqRef.current) {
        setResult(e.data);
        setPending(false);
      }
    };
    workerRef.current = w;
    return () => w.terminate();
  }, []);

  useEffect(() => {
    setPending(true);
    const t = setTimeout(() => {
      const seq = ++seqRef.current;
      const msg: BalanceRequest = { seq, def: { ...def, calibration: undefined } };
      workerRef.current?.postMessage(msg);
    }, 500);
    return () => clearTimeout(t);
  }, [def]);

  return { result, pending };
}
