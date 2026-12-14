"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { nanoid } from "nanoid";
import {
  LIMITS,
  QuizDefinitionSchema,
  firstIssueMessage,
  type ChoiceQuestion,
  type LikertQuestion,
  type Question,
  type QuizDefinition,
  type QuizType,
  type Visibility,
} from "@/lib/schema";
import type { Warning } from "@/lib/engine";
import { RateBars } from "./RateBars";
import { QuizPlayer } from "./QuizPlayer";
import { useBalance } from "./useBalance";
import { IdeasDialog } from "./IdeasDialog";
import { TypeImageInput } from "./TypeImageInput";
import { editLink, removeGuestKeys, setGuestKey } from "@/lib/guestKeys";
import { THEME_IDS, THEMES, themeStyle } from "@/lib/themes";
import { likertTypes, losesDetail, optionType, setLikertTypes, setOptionType, toEasy } from "@/lib/easyScoring";

type Props =
  | { mode: "new"; loggedIn: boolean }
  | {
      mode: "edit";
      id: string;
      initial: QuizDefinition;
      initialVisibility: Visibility;
      justCreated?: boolean;
      /** ログインせずに作った診断の編集キー */
      guestKey?: string;
    };

type Draft = { def: QuizDefinition; visibility: Visibility; savedAt: number };

const TABS = [
  { key: "basic", label: "基本情報" },
  { key: "types", label: "タイプ" },
  { key: "questions", label: "質問" },
  { key: "balance", label: "バランス" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const newId = () => nanoid(8);

const VISIBILITY_LABEL: Record<Visibility, string> = { public: "公開中", unlisted: "限定公開", private: "非公開" };
const VISIBILITY_OPTIONS: [Visibility, string, string][] = [
  ["public", "公開", "一覧に載ります"],
  ["unlisted", "限定公開", "URLを知っている人だけ回答できます"],
  ["private", "非公開", "誰も回答できません"],
];

function blankQuiz(): QuizDefinition {
  const a = newId();
  const b = newId();
  return {
    version: 1,
    title: "",
    description: "",
    types: [
      { id: a, name: "", description: "" },
      { id: b, name: "", description: "" },
    ],
    questions: [{ id: newId(), kind: "likert", text: "", points: { [a]: 3, [b]: -3 } }],
    settings: { standardize: true, balance: false, tieRule: "first", easyScoring: true },
  };
}

function stripCalibration(def: QuizDefinition): QuizDefinition {
  const { calibration: _c, ...rest } = def;
  return rest;
}

function draftKey(props: Props) {
  return props.mode === "new" ? "shindan:draft:new" : `shindan:draft:${props.id}`;
}

function readDraft(key: string): Draft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    if (!d || !d.def) return null;
    // 以前の形式(5段階の質問が「そう思う側」「そう思わない側」の2タイプだけ)の下書きを変換する
    d.def.questions = d.def.questions.map((q) => {
      const old = q as unknown as { agreeTypeId?: string | null; disagreeTypeId?: string | null; points: unknown };
      if (q.kind !== "likert" || typeof old.points !== "number") return q;
      const pts: Record<string, number> = {};
      if (old.agreeTypeId) pts[old.agreeTypeId] = old.points;
      if (old.disagreeTypeId) pts[old.disagreeTypeId] = -old.points;
      return { id: q.id, kind: "likert", text: q.text, points: pts };
    });
    return d;
  } catch {
    return null;
  }
}

export function Editor(props: Props) {
  const router = useRouter();
  const key = draftKey(props);
  const guest = props.mode === "new" ? !props.loggedIn : Boolean(props.guestKey);
  const guestKey = props.mode === "edit" ? props.guestKey : undefined;
  const loginHref = `/login?next=${encodeURIComponent(props.mode === "new" ? "/new" : `/edit/${props.id}`)}`;
  const [def, setDef] = useState<QuizDefinition>(() =>
    props.mode === "edit" ? stripCalibration(props.initial) : blankQuiz(),
  );
  const [visibility, setVisibility] = useState<Visibility>(
    props.mode === "edit" ? props.initialVisibility : guest ? "unlisted" : "public",
  );
  const [tab, setTab] = useState<TabKey>("basic");
  const [loaded, setLoaded] = useState(false);
  const [restorable, setRestorable] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const { result: balance, pending } = useBalance(def);

  // 下書きの読み込み
  useEffect(() => {
    const d = readDraft(key);
    if (d) {
      if (props.mode === "new") {
        setDef(d.def);
        setVisibility(guest && d.visibility === "public" ? "unlisted" : (d.visibility ?? (guest ? "unlisted" : "public")));
      } else if (JSON.stringify(d.def) !== JSON.stringify(stripCalibration(props.initial))) {
        setRestorable(d);
      }
    }
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 下書きの自動保存
  useEffect(() => {
    if (!loaded || !dirty) return;
    const t = setTimeout(() => {
      const d: Draft = { def, visibility, savedAt: Date.now() };
      try {
        localStorage.setItem(key, JSON.stringify(d));
      } catch {
        /* 容量オーバーなどは無視 */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [def, visibility, loaded, dirty, key]);

  // 保存していない変更があるときは離脱を確認
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  function update(fn: (d: QuizDefinition) => QuizDefinition) {
    setDef((d) => fn(d));
    setDirty(true);
    setMessage(null);
  }

  async function save() {
    const parsed = QuizDefinitionSchema.safeParse(def);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const where = issue?.path[0];
      if (where === "types") setTab("types");
      else if (where === "questions") setTab("questions");
      else setTab("basic");
      setMessage({ tone: "error", text: `保存できません:${firstIssueMessage(parsed.error)}` });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const body = JSON.stringify({ definition: parsed.data, visibility });
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (guestKey) headers["x-edit-key"] = guestKey;
      const res =
        props.mode === "new"
          ? await fetch("/api/quizzes", { method: "POST", headers, body })
          : await fetch(`/api/quizzes/${encodeURIComponent(props.id)}`, { method: "PUT", headers, body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ tone: "error", text: data.error ?? `保存できませんでした(${res.status})` });
        return;
      }
      setDirty(false);
      localStorage.removeItem(key);
      if (props.mode === "new") {
        if (data.key) setGuestKey(data.id, data.key);
        router.replace(`/edit/${encodeURIComponent(data.id)}?created=1`);
      } else {
        setMessage({ tone: "ok", text: "保存しました" });
      }
    } catch {
      setMessage({ tone: "error", text: "通信できませんでした。接続を確かめてもう一度保存してください" });
    } finally {
      setSaving(false);
    }
  }

  const warnings = balance?.warnings ?? [];
  const typeName = (id: string) => def.types.find((t) => t.id === id)?.name || "(名前なし)";
  const previewDef = useMemo<QuizDefinition>(
    () => ({ ...def, calibration: balance?.calibration }),
    [def, balance],
  );

  return (
    <div className="mx-auto max-w-3xl px-5 pb-24">
      <div className="sticky top-0 z-20 -mx-5 mb-6 bg-paper/95 px-5 pt-3 pb-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-mute">{props.mode === "new" ? "新しい診断" : `${VISIBILITY_LABEL[visibility]}の診断を編集`}</p>
            <p className="truncate font-bold">{def.title || "タイトル未設定"}</p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <button className="btn btn-quiet" onClick={() => setPreviewing(true)}>
              回答してみる
            </button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
        <nav className="mt-3 flex gap-1 overflow-x-auto" role="tablist" aria-label="編集する項目">
          {TABS.map((t) => {
            const count =
              t.key === "types" ? def.types.length : t.key === "questions" ? def.questions.length : t.key === "balance" ? warnings.length : null;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                  tab === t.key ? "bg-ink text-white" : "text-mute hover:text-ink"
                }`}
              >
                {t.label}
                {count !== null && count > 0 && (
                  <span
                    className={`ml-1.5 tabular-nums ${t.key === "balance" ? (tab === t.key ? "text-marigold" : "text-rose") : "opacity-60"}`}
                  >
                    {t.key === "balance" ? `⚠${count}` : count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        {message && (
          <p role="status" className={`mt-3 rounded-lg px-3 py-2 text-sm font-bold ${message.tone === "error" ? "bg-rose-soft text-rose" : "bg-cobalt-soft text-cobalt-deep"}`}>
            {message.text}
          </p>
        )}
      </div>

      {props.mode === "edit" && (
        <SharePanel id={props.id} visibility={props.initialVisibility} justCreated={props.justCreated} guestKey={guestKey} />
      )}

      {restorable && (
        <div className="mb-6 rounded-xl border-[1.5px] border-marigold bg-card p-4 text-sm">
          <p className="font-bold">保存していない下書きがあります。</p>
          <div className="mt-3 flex gap-2">
            <button
              className="btn btn-primary"
              onClick={() => {
                setDef(restorable.def);
                setVisibility(guest && restorable.visibility === "public" ? "unlisted" : (restorable.visibility ?? "public"));
                setDirty(true);
                setRestorable(null);
              }}
            >
              下書きを復元する
            </button>
            <button
              className="btn btn-quiet"
              onClick={() => {
                localStorage.removeItem(key);
                setRestorable(null);
              }}
            >
              下書きを捨てる
            </button>
          </div>
        </div>
      )}

      <div role="tabpanel">
        {tab === "basic" && (
          <BasicTab
            def={def}
            visibility={visibility}
            update={update}
            setVisibility={(v) => {
              setVisibility(v);
              setDirty(true);
            }}
            loginHref={guest ? loginHref : undefined}
          />
        )}
        {tab === "types" && <TypesTab def={def} update={update} loginHref={guest ? loginHref : undefined} />}
        {tab === "questions" && <QuestionsTab def={def} update={update} />}
        {tab === "balance" && (
          <BalanceTab def={def} update={update} balance={balance} pending={pending} typeName={typeName} />
        )}
      </div>

      {props.mode === "edit" && guestKey && <GuestDeleteButton id={props.id} guestKey={guestKey} title={def.title} />}

      {previewing && <PreviewDialog def={previewDef} onClose={() => setPreviewing(false)} />}
    </div>
  );
}

// ---------------- 基本情報 ----------------

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <span className="mb-1.5 block">
      <span className="font-bold">{children}</span>
      {hint && <span className="ml-2 text-xs text-mute">{hint}</span>}
    </span>
  );
}

function BasicTab({
  def,
  visibility,
  update,
  setVisibility,
  loginHref,
}: {
  def: QuizDefinition;
  visibility: Visibility;
  update: (fn: (d: QuizDefinition) => QuizDefinition) => void;
  setVisibility: (v: Visibility) => void;
  /** ログインしていないときだけ渡す */
  loginHref?: string;
}) {
  return (
    <div className="space-y-7">
      <label className="block">
        <Label hint={`${def.title.length}/${LIMITS.title}`}>タイトル</Label>
        <input
          className="field text-lg font-bold"
          value={def.title}
          maxLength={LIMITS.title}
          placeholder="例:あなたの朝ごはんタイプ診断"
          onChange={(e) => update((d) => ({ ...d, title: e.target.value }))}
        />
      </label>
      <label className="block">
        <Label hint={`${def.description.length}/${LIMITS.description}`}>説明</Label>
        <textarea
          className="field"
          rows={3}
          value={def.description}
          maxLength={LIMITS.description}
          placeholder="診断の説明"
          onChange={(e) => update((d) => ({ ...d, description: e.target.value }))}
        />
      </label>
      <fieldset>
        <Label hint="回答ページ・結果ページ・結果画像に使われます">デザイン</Label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {THEME_IDS.map((id) => {
            const selected = (def.theme ?? "standard") === id;
            return (
              <label
                key={id}
                style={themeStyle(id)}
                className={`cursor-pointer rounded-2xl bg-paper p-3 text-ink outline-offset-2 has-focus-visible:outline-2 has-focus-visible:outline-ink ${
                  selected ? "ring-[3px] ring-ink ring-offset-2 ring-offset-white" : "ring-1 ring-line"
                }`}
              >
                <input
                  type="radio"
                  name="theme"
                  className="sr-only"
                  checked={selected}
                  onChange={() => update((d) => ({ ...d, theme: id }))}
                />
                <span className="block rounded-xl bg-card px-3 py-3">
                  <span className="font-display block truncate text-lg leading-tight text-cobalt">{THEMES[id].name}</span>
                  <span className="mt-2 flex gap-1.5" aria-hidden>
                    <span className="h-2 flex-1 rounded-full bg-cobalt" />
                    <span className="h-2 w-5 rounded-full bg-rose" />
                    <span className="h-2 w-3 rounded-full bg-marigold" />
                  </span>
                  <span className="mt-3 block w-fit rounded-full bg-cobalt px-3 py-0.5 text-xs font-bold text-on-accent" aria-hidden>
                    はじめる
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <Label>同点になったとき</Label>
        <div className="space-y-2">
          {(
            [
              ["first", "タイプの一覧で先にあるタイプを結果にする"],
              ["showBoth", "同点のタイプをすべて結果に出す"],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className="flex cursor-pointer items-center gap-2.5">
              <input
                type="radio"
                name="tieRule"
                className="size-4 accent-cobalt"
                checked={def.settings.tieRule === v}
                onChange={() => update((d) => ({ ...d, settings: { ...d.settings, tieRule: v } }))}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <Label>公開範囲</Label>
        <div className="space-y-3">
          {VISIBILITY_OPTIONS.map(([v, label, hint]) => {
            const locked = Boolean(loginHref) && v === "public";
            return (
              <label key={v} className={`flex items-start gap-2.5 ${locked ? "" : "cursor-pointer"}`}>
                <input
                  type="radio"
                  name="visibility"
                  className="mt-1.5 size-4 shrink-0 accent-cobalt"
                  checked={visibility === v}
                  disabled={locked}
                  onChange={() => setVisibility(v)}
                />
                <span>
                  <span className={`block font-medium ${locked ? "text-mute" : ""}`}>{label}</span>
                  <span className="block text-sm text-mute">
                    {locked ? (
                      <>
                        一覧に載せるには
                        <a href={loginHref} className="font-bold text-cobalt underline underline-offset-4">
                          ログイン
                        </a>
                        が必要です
                      </>
                    ) : (
                      hint
                    )}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {loginHref && (
          <p className="mt-4 text-sm text-mute">
            保存すると
            <a href="/terms" target="_blank" className="underline underline-offset-4">
              利用規約
            </a>
            に同意したことになります
          </p>
        )}
      </fieldset>
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-cobalt peer-focus-visible:outline-3 peer-focus-visible:outline-marigold" />
        <span className="absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform peer-checked:translate-x-5" />
      </span>
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-sm text-mute">{hint}</span>}
      </span>
    </label>
  );
}

// ---------------- タイプ ----------------

function countRefs(def: QuizDefinition, typeId: string): number {
  return def.questions.filter((q) =>
    q.kind === "likert" ? (q.points[typeId] ?? 0) !== 0 : q.options.some((o) => (o.points[typeId] ?? 0) !== 0),
  ).length;
}

function removeTypeRefs(q: Question, typeId: string): Question {
  if (q.kind === "likert") {
    const { [typeId]: _removed, ...rest } = q.points;
    return { ...q, points: rest };
  }
  return {
    ...q,
    options: q.options.map((o) => {
      const { [typeId]: _removed, ...rest } = o.points;
      return { ...o, points: rest };
    }),
  };
}

function move<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const next = arr.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function RowTools({ onUp, onDown, onDelete, deleteLabel }: { onUp?: () => void; onDown?: () => void; onDelete: () => void; deleteLabel: string }) {
  return (
    <div className="flex items-center gap-0.5 text-sm">
      <button className="btn btn-quiet size-8 p-0" onClick={onUp} disabled={!onUp} aria-label="上へ">
        ↑
      </button>
      <button className="btn btn-quiet size-8 p-0" onClick={onDown} disabled={!onDown} aria-label="下へ">
        ↓
      </button>
      <button className="btn btn-danger" onClick={onDelete}>
        {deleteLabel}
      </button>
    </div>
  );
}

function TypesTab({
  def,
  update,
  loginHref,
}: {
  def: QuizDefinition;
  update: (fn: (d: QuizDefinition) => QuizDefinition) => void;
  loginHref?: string;
}) {
  const setType = (i: number, patch: Partial<QuizType>) =>
    update((d) => ({ ...d, types: d.types.map((t, j) => (j === i ? { ...t, ...patch } : t)) }));

  function remove(i: number) {
    const t = def.types[i];
    if (def.types.length <= LIMITS.minTypes) {
      window.alert(`タイプは${LIMITS.minTypes}つ以上必要です`);
      return;
    }
    const n = countRefs(def, t.id);
    const msg = n > 0 ? `「${t.name || "名前なし"}」は${n}問の質問で使われています。削除すると、その質問からこのタイプへの加点も消えます。削除しますか?` : `「${t.name || "名前なし"}」を削除しますか?`;
    if (!window.confirm(msg)) return;
    update((d) => ({ ...d, types: d.types.filter((_, j) => j !== i), questions: d.questions.map((q) => removeTypeRefs(q, t.id)) }));
  }

  return (
    <div className="space-y-4">
      <ol className="space-y-4">
        {def.types.map((t, i) => (
          <li key={t.id} className="rounded-2xl bg-card p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-mute tabular-nums">タイプ {i + 1}</span>
              <RowTools
                onUp={i > 0 ? () => update((d) => ({ ...d, types: move(d.types, i, -1) })) : undefined}
                onDown={i < def.types.length - 1 ? () => update((d) => ({ ...d, types: move(d.types, i, 1) })) : undefined}
                onDelete={() => remove(i)}
                deleteLabel="削除"
              />
            </div>
            <div className="space-y-3">
              <input
                className="field font-bold"
                aria-label={`タイプ${i + 1}の名前`}
                value={t.name}
                maxLength={LIMITS.typeName}
                placeholder="タイプ名(例:ごはんと味噌汁派)"
                onChange={(e) => setType(i, { name: e.target.value })}
              />
              <textarea
                className="field text-sm"
                aria-label={`タイプ${i + 1}の説明`}
                rows={3}
                value={t.description}
                maxLength={LIMITS.typeDescription}
                placeholder="結果ページに出る説明"
                onChange={(e) => setType(i, { description: e.target.value })}
              />
              {loginHref && !t.image ? (
                <p className="text-sm text-mute">
                  画像は
                  <a href={loginHref} className="font-bold text-cobalt underline underline-offset-4">
                    ログイン
                  </a>
                  すると追加できます
                </p>
              ) : (
              <TypeImageInput
                value={t.image}
                label={`タイプ${i + 1}の画像`}
                onChange={(url) =>
                  update((d) => ({
                    ...d,
                    types: d.types.map((x, j) => {
                      if (j !== i) return x;
                      const { image: _old, ...rest } = x;
                      return url ? { ...rest, image: url } : rest;
                    }),
                  }))
                }
              />
              )}
            </div>
          </li>
        ))}
      </ol>
      <button
        className="btn btn-quiet w-full py-3"
        disabled={def.types.length >= LIMITS.maxTypes}
        onClick={() => update((d) => ({ ...d, types: [...d.types, { id: newId(), name: "", description: "" }] }))}
      >
        タイプを追加
      </button>
    </div>
  );
}

// ---------------- 質問 ----------------

/** 点数の入力。空欄は0 */
function PointsInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const show = (v: number) => (v === 0 ? "" : String(v));
  const [text, setText] = useState(show(value));
  useEffect(() => {
    if ((Number(text) || 0) !== value) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      className={`field w-20 py-1.5 text-right tabular-nums ${value > 0 ? "text-cobalt-deep font-bold" : value < 0 ? "text-rose font-bold" : ""}`}
      type="number"
      inputMode="decimal"
      step="0.5"
      min={-LIMITS.maxPoints}
      max={LIMITS.maxPoints}
      placeholder="0"
      aria-label={label}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        if (e.target.value === "" || e.target.value === "-") return onChange(0);
        const n = Number(e.target.value);
        if (Number.isFinite(n)) onChange(Math.max(-LIMITS.maxPoints, Math.min(LIMITS.maxPoints, n)));
      }}
    />
  );
}

/** すべてのタイプの点数を並べて入力する */
function TypePoints({
  types,
  points,
  onChange,
  label,
}: {
  types: QuizType[];
  points: Record<string, number>;
  onChange: (p: Record<string, number>) => void;
  label: string;
}) {
  const set = (tid: string, v: number) => {
    const next = { ...points };
    if (v === 0) delete next[tid];
    else next[tid] = v;
    onChange(next);
  };
  return (
    <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
      {types.map((t, i) => (
        <label key={t.id} className="flex items-center justify-between gap-3 text-sm">
          <span className="truncate">{t.name || `タイプ ${i + 1}`}</span>
          <PointsInput value={points[t.id] ?? 0} label={`${label}:${t.name || `タイプ ${i + 1}`}の点数`} onChange={(v) => set(t.id, v)} />
        </label>
      ))}
    </div>
  );
}

function QuestionsTab({ def, update }: { def: QuizDefinition; update: (fn: (d: QuizDefinition) => QuizDefinition) => void }) {
  const setQ = (i: number, q: Question) => update((d) => ({ ...d, questions: d.questions.map((x, j) => (j === i ? q : x)) }));
  const full = def.questions.length >= LIMITS.maxQuestions;
  const easy = def.settings.easyScoring === true;
  const [ideasOpen, setIdeasOpen] = useState(false);

  function addLikert(text = "") {
    update((d) => ({
      ...d,
      questions: [...d.questions, { id: newId(), kind: "likert", text, points: {} }],
    }));
  }
  function addChoice(text = "") {
    update((d) => ({
      ...d,
      questions: [
        ...d.questions,
        {
          id: newId(),
          kind: "choice",
          text,
          options: [0, 1, 2].map(() => ({ id: newId(), label: "", points: {} })),
        },
      ],
    }));
  }
  function setEasy(on: boolean) {
    if (on === easy) return;
    if (on && def.questions.some(losesDetail) && !window.confirm("細かく付けた点数の一部が消えます。かんたん点数設定に切り替えますか?")) return;
    update((d) => ({
      ...d,
      settings: { ...d.settings, easyScoring: on },
      questions: on ? d.questions.map(toEasy) : d.questions,
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="点数のつけ方" className="inline-flex rounded-full bg-card p-1">
          {([
            [true, "かんたん"],
            [false, "点数を細かく"],
          ] as const).map(([v, label]) => (
            <button
              key={label}
              role="radio"
              aria-checked={easy === v}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${easy === v ? "bg-ink text-white" : "text-mute hover:text-ink"}`}
              onClick={() => setEasy(v)}
            >
              {label}
            </button>
          ))}
        </div>
        <button className="btn btn-quiet py-1.5" disabled={full} onClick={() => setIdeasOpen(true)}>
          アイデアから追加
        </button>
      </div>
      <ol className="space-y-4">
        {def.questions.map((q, i) => (
          <li key={q.id} className="rounded-2xl bg-card p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-mute">
                <span className="tabular-nums">Q{i + 1}</span>
                <span className="ml-2 rounded-full bg-paper px-2.5 py-0.5 text-xs">{q.kind === "likert" ? "5段階" : "選択肢"}</span>
              </span>
              <RowTools
                onUp={i > 0 ? () => update((d) => ({ ...d, questions: move(d.questions, i, -1) })) : undefined}
                onDown={i < def.questions.length - 1 ? () => update((d) => ({ ...d, questions: move(d.questions, i, 1) })) : undefined}
                onDelete={() => {
                  if (def.questions.length <= 1) return window.alert("質問は1つ以上必要です");
                  if (window.confirm(`Q${i + 1}を削除しますか?`)) update((d) => ({ ...d, questions: d.questions.filter((_, j) => j !== i) }));
                }}
                deleteLabel="削除"
              />
            </div>
            <input
              className="field mb-4 font-bold"
              aria-label={`Q${i + 1}の質問文`}
              value={q.text}
              maxLength={LIMITS.questionText}
              placeholder={q.kind === "likert" ? "例:朝起きてすぐにお腹が空いている" : "例:土曜の朝、最初にすることは?"}
              onChange={(e) => setQ(i, { ...q, text: e.target.value })}
            />
            {q.kind === "likert" ? (
              <LikertEditor q={q} types={def.types} easy={easy} onChange={(nq) => setQ(i, nq)} />
            ) : (
              <ChoiceEditor q={q} types={def.types} easy={easy} onChange={(nq) => setQ(i, nq)} />
            )}
          </li>
        ))}
      </ol>
      <div className="grid gap-2 sm:grid-cols-2">
        <button className="btn btn-quiet py-3" disabled={full} onClick={() => addLikert()}>
          5段階の質問を追加
        </button>
        <button className="btn btn-quiet py-3" disabled={full} onClick={() => addChoice()}>
          選択肢の質問を追加
        </button>
      </div>
      {ideasOpen && (
        <IdeasDialog
          used={new Set(def.questions.map((q) => q.text))}
          onAdd={(kind, text) => (kind === "likert" ? addLikert(text) : addChoice(text))}
          onClose={() => setIdeasOpen(false)}
        />
      )}
    </div>
  );
}

/** タイプを1つ選ぶ */
function TypeSelect({
  types,
  value,
  onChange,
  label,
  empty,
  className = "",
}: {
  types: QuizType[];
  value: string | null;
  onChange: (v: string | null) => void;
  label: string;
  empty: string;
  className?: string;
}) {
  return (
    <select className={`field ${className}`} aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{empty}</option>
      {types.map((t, i) => (
        <option key={t.id} value={t.id}>
          {t.name || `タイプ ${i + 1}`}
        </option>
      ))}
    </select>
  );
}

function LikertEditor({ q, types, easy, onChange }: { q: LikertQuestion; types: QuizType[]; easy: boolean; onChange: (q: LikertQuestion) => void }) {
  if (easy) {
    const { agree, disagree } = likertTypes(q);
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-bold text-cobalt">そう思う人は</span>
          <TypeSelect types={types} value={agree} empty="選ばない" label="そう思う人のタイプ" onChange={(v) => onChange(setLikertTypes(q, v, disagree))} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-bold text-rose">そう思わない人は</span>
          <TypeSelect types={types} value={disagree} empty="選ばない" label="そう思わない人のタイプ" onChange={(v) => onChange(setLikertTypes(q, agree, v))} />
        </label>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-mute">
        <span className="font-bold text-cobalt">そう思う</span>で+点数、<span className="font-bold text-rose">そう思わない</span>で−点数
      </p>
      <TypePoints types={types} points={q.points} label={q.text || "質問"} onChange={(p) => onChange({ ...q, points: p })} />
    </div>
  );
}

function ChoiceEditor({ q, types, easy, onChange }: { q: ChoiceQuestion; types: QuizType[]; easy: boolean; onChange: (q: ChoiceQuestion) => void }) {
  const setOpt = (oi: number, patch: Partial<ChoiceQuestion["options"][number]>) =>
    onChange({ ...q, options: q.options.map((o, j) => (j === oi ? { ...o, ...patch } : o)) });

  return (
    <div className={easy ? "space-y-5 sm:space-y-3" : "space-y-3"}>
      {q.options.map((o, oi) => (
        <div key={o.id} className={easy ? "" : "rounded-xl border-[1.5px] border-line p-3"}>
          <div className={`flex flex-wrap gap-2 sm:flex-nowrap ${easy ? "" : "mb-3"}`}>
            <input
              className="field"
              aria-label={`選択肢${oi + 1}`}
              value={o.label}
              maxLength={LIMITS.optionLabel}
              placeholder={`選択肢 ${oi + 1}`}
              onChange={(e) => setOpt(oi, { label: e.target.value })}
            />
            {easy && (
              <TypeSelect
                types={types}
                value={optionType(o)}
                empty="向いているタイプ"
                label={`選択肢${oi + 1}が向いているタイプ`}
                className="min-w-0 flex-1 sm:w-48 sm:flex-none"
                onChange={(v) => setOpt(oi, setOptionType(o, q.id, v))}
              />
            )}
            <button
              className="btn btn-danger shrink-0"
              aria-label={`選択肢${oi + 1}を削除`}
              disabled={q.options.length <= LIMITS.minOptions}
              onClick={() => onChange({ ...q, options: q.options.filter((_, j) => j !== oi) })}
            >
              削除
            </button>
          </div>
          {!easy && (
            <TypePoints types={types} points={o.points} label={o.label || `選択肢${oi + 1}`} onChange={(p) => setOpt(oi, { points: p })} />
          )}
        </div>
      ))}
      <button
        className="btn btn-quiet"
        disabled={q.options.length >= LIMITS.maxOptions}
        onClick={() => onChange({ ...q, options: [...q.options, { id: newId(), label: "", points: {} }] })}
      >
        選択肢を追加
      </button>
    </div>
  );
}

// ---------------- バランス ----------------

function warningText(w: Warning, name: (id: string) => string): string {
  const n = `「${name(w.typeId)}」`;
  switch (w.kind) {
    case "noPoints":
      return `${n}に加点する質問がありません`;
    case "unreachable":
      return `${n}は結果に出ません`;
    case "tooFrequent":
      return `${n}が出すぎています(${(w.rate * 100).toFixed(0)}%)`;
    case "tooRare":
      return `${n}がほとんど出ません(${(w.rate * 100).toFixed(1)}%)`;
  }
}

function BalanceTab({
  def,
  update,
  balance,
  pending,
  typeName,
}: {
  def: QuizDefinition;
  update: (fn: (d: QuizDefinition) => QuizDefinition) => void;
  balance: ReturnType<typeof useBalance>["result"];
  pending: boolean;
  typeName: (id: string) => string;
}) {
  const reachable = balance ? def.types.filter((t) => (balance.calibration.std[t.id] ?? 0) > 0) : def.types;
  const target = reachable.length > 0 ? 1 / reachable.length : undefined;
  const flagged = new Set(balance?.warnings.map((w) => w.typeId) ?? []);
  const setSetting = (patch: Partial<QuizDefinition["settings"]>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-card p-4 sm:p-6">
        <div className="mb-1 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold">タイプの出やすさ</h2>
          <span className="text-xs text-mute" aria-live="polite">
            {pending ? "計算中…" : ""}
          </span>
        </div>
        <p className="mb-5 text-sm text-mute">
          点線:均等({target ? `${(target * 100).toFixed(0)}%` : "—"})
          {def.settings.balance && " / 灰色:調整前 / 青:調整後"}
        </p>
        {balance ? (
          <div className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <RateBars
              types={def.types}
              rate={balance.before}
              after={def.settings.balance ? balance.after : undefined}
              target={target}
              flagged={flagged}
            />
          </div>
        ) : (
          <div className="h-32 animate-pulse rounded-xl bg-paper" />
        )}
      </section>

      <section className="space-y-5">
        <Toggle
          checked={def.settings.balance}
          onChange={(v) => setSetting({ balance: v })}
          label="バランス調整を使う"
        />
        <Toggle
          checked={def.settings.standardize}
          onChange={(v) => setSetting({ standardize: v })}
          label="点数の散らばりをそろえる"
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">気になるところ</h2>
        {balance && balance.warnings.length === 0 && <p className="text-sm text-mute">問題はありません。</p>}
        <ul className="space-y-2">
          {balance?.warnings.map((w, i) => (
            <li key={i} className="rounded-xl border-l-4 border-rose bg-card px-4 py-3 text-sm">
              {warningText(w, typeName)}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">タイプごとの最大点</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-[1.5px] border-ink text-left">
              <th className="py-2 font-bold">タイプ</th>
              <th className="py-2 text-right font-bold">最大点</th>
              <th className="py-2 text-right font-bold">加点する質問</th>
            </tr>
          </thead>
          <tbody>
            {def.types.map((t) => (
              <tr key={t.id} className="border-b border-line">
                <td className="py-2">{t.name || "(名前なし)"}</td>
                <td className="py-2 text-right tabular-nums">{balance ? balance.maxPoints[t.id] : "—"}</td>
                <td className="py-2 text-right tabular-nums">{countRefs(def, t.id)}問</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

// ---------------- プレビュー ----------------

function PreviewDialog({ def, onClose }: { def: QuizDefinition; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [result, setResult] = useState<string[] | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const types = (result ?? []).map((id) => def.types.find((t) => t.id === id)).filter((t) => t !== undefined);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      style={themeStyle(def.theme)}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-paper p-0 text-ink backdrop:bg-ink/40 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-2xl"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <span className="text-sm font-bold text-mute">プレビュー</span>
        <button className="btn btn-quiet py-1.5" onClick={() => ref.current?.close()}>
          閉じる
        </button>
      </div>
      <div className="px-5 py-8">
        {result ? (
          <div className="space-y-6">
            <p className="font-bold">{types.length > 1 ? "同点でこの2つのタイプです" : "結果"}</p>
            {types.map((t) => (
              <div key={t.id}>
                {t.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.image} alt="" className="mb-4 max-h-72 w-auto max-w-full rounded-2xl" />
                )}
                <p className="font-display text-3xl text-cobalt">{t.name || "(名前なし)"}</p>
                <p className="mt-3 whitespace-pre-wrap">{t.description}</p>
              </div>
            ))}
            <button
              className="btn btn-primary"
              onClick={() => {
                setResult(null);
                setRound((r) => r + 1);
              }}
            >
              もう一度回答する
            </button>
          </div>
        ) : (
          <QuizPlayer key={round} def={def} onFinish={setResult} />
        )}
      </div>
    </dialog>
  );
}

// ---------------- 公開URL ----------------

function SharePanel({
  id,
  visibility,
  justCreated,
  guestKey,
}: {
  id: string;
  visibility: Visibility;
  justCreated?: boolean;
  guestKey?: string;
}) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<"" | "public" | "edit">("");
  const [open, setOpen] = useState(Boolean(justCreated));
  useEffect(() => setOrigin(window.location.origin), []);
  const publicUrl = `${origin}/q/${id}`;
  const editUrl = guestKey ? editLink(origin, id, guestKey) : "";
  const copy = async (kind: "public" | "edit") => {
    const value = kind === "public" ? publicUrl : editUrl;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      window.prompt("コピーしてください", value);
    }
  };
  const note = visibility === "private" ? "非公開なので回答できません。" : "";
  const editBlock = guestKey && (
    <div className="space-y-2 border-t border-line pt-4">
      <p className="font-bold">編集用リンク</p>
      <p className="text-sm text-mute">ほかの端末やブラウザで編集するときに使います。控えておいてください。</p>
      <button className="btn btn-quiet" onClick={() => copy("edit")}>
        {copied === "edit" ? "コピーしました" : "編集用リンクをコピー"}
      </button>
    </div>
  );
  if (!open) {
    return (
      <div className="mb-6 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-mute">回答用URL</span>
          <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="break-all font-medium underline underline-offset-4">
            {publicUrl.replace(/^https?:\/\//, "")}
          </a>
          <button className="font-bold text-cobalt" onClick={() => copy("public")}>
            {copied === "public" ? "コピーしました" : "コピー"}
          </button>
        </div>
        {guestKey && (
          <div className="flex flex-wrap items-center gap-x-3">
            <span className="text-mute">編集用リンク</span>
            <button className="font-bold text-cobalt" onClick={() => copy("edit")}>
              {copied === "edit" ? "コピーしました" : "コピー"}
            </button>
          </div>
        )}
      </div>
    );
  }
  return (
    <section className="mb-8 space-y-3 rounded-2xl border-[3px] border-marigold bg-card p-5">
      <h2 className="text-lg font-bold">保存しました</h2>
      {note && <p className="text-sm">{note}</p>}
      <p className="break-all rounded-lg bg-paper px-3 py-2 text-sm">{publicUrl}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => copy("public")}>
          {copied === "public" ? "コピーしました" : "回答用URLをコピー"}
        </button>
        <a className="btn btn-quiet" href={publicUrl} target="_blank" rel="noopener noreferrer">
          公開ページを開く
        </a>
        <button className="btn btn-quiet" onClick={() => setOpen(false)}>
          閉じる
        </button>
      </div>
      {editBlock}
    </section>
  );
}

function GuestDeleteButton({ id, guestKey, title }: { id: string; guestKey: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm(`「${title || "タイトルなし"}」を削除しますか?`)) return;
    setBusy(true);
    const res = await fetch(`/api/quizzes/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-edit-key": guestKey },
    }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      const data = await res?.json().catch(() => ({}));
      window.alert(data?.error ?? "削除できませんでした");
      return;
    }
    removeGuestKeys([id]);
    localStorage.removeItem(`shindan:draft:${id}`);
    router.replace("/");
  }
  return (
    <div className="mt-16 text-right">
      <button className="text-sm text-mute underline underline-offset-4 hover:text-rose" onClick={remove} disabled={busy}>
        {busy ? "削除中…" : "この診断を削除"}
      </button>
    </div>
  );
}
