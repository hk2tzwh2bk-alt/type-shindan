import "server-only";
import { ImageResponse } from "next/og";
import type { QuizDefinition, QuizType } from "./schema";
import { DISPLAY_FONTS, getTheme, type Theme } from "./themes";
import { SITE_NAME } from "./site";
import { SUPABASE_URL } from "./supabase/env";

export const OG_SIZE = { width: 1200, height: 630 };

type Font = { name: string; data: ArrayBuffer; weight: 400 | 500 | 700 | 800; style: "normal" };

/** Google Fonts から、使う文字だけの TrueType を取ってくる */
async function googleFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url, { next: { revalidate: 60 * 60 * 24 } })).text();
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const res = await fetch(src);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function loadFonts(theme: Theme, text: string): Promise<Font[]> {
  const display = DISPLAY_FONTS[theme.font];
  const chars = Array.from(new Set(text + SITE_NAME + "あなたはタイプ診断をはじめる問・0123456789")).join("");
  const [d, g5, g7] = await Promise.all([
    googleFont(display.google, display.weight, chars),
    googleFont("Zen Kaku Gothic New", 500, chars),
    googleFont("Zen Kaku Gothic New", 700, chars),
  ]);
  const fonts: Font[] = [];
  if (d) fonts.push({ name: "Display", data: d, weight: display.weight as 400 | 800, style: "normal" });
  if (g5) fonts.push({ name: "Body", data: g5, weight: 500, style: "normal" });
  if (g7) fonts.push({ name: "Body", data: g7, weight: 700, style: "normal" });
  return fonts;
}

/** タイプの画像を埋め込める形で取ってくる(自分たちの保存先の JPEG・PNG だけ) */
async function typeImage(url: string | undefined): Promise<string | null> {
  if (!url || !SUPABASE_URL) return null;
  if (!url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/shindan-type-images/`)) return null;
  try {
    const res = await fetch(url);
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 3 * 1024 * 1024) return null;
    return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

function clip(s: string, n: number) {
  const chars = Array.from(s.replace(/\s*\n\s*/g, "").replace(/\s+/g, " ").trim());
  return chars.length > n ? chars.slice(0, n - 1).join("") + "…" : chars.join("");
}

function nameSize(name: string, wide: boolean) {
  const n = Array.from(name).length;
  const base = wide ? 1 : 0.8;
  if (n <= 5) return 120 * base;
  if (n <= 8) return 96 * base;
  if (n <= 12) return 76 * base;
  return 60 * base;
}

const headers = { "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" };

function Frame({ theme, children }: { theme: Theme; children: React.ReactNode }) {
  const c = theme.colors;
  return (
    <div style={{ display: "flex", width: "100%", height: "100%", background: c.paper, padding: 36, fontFamily: "Body" }}>
      <div
        style={{
          display: "flex",
          flex: 1,
          background: c.card,
          borderRadius: 36,
          border: `4px solid ${c.ink}`,
          boxShadow: `10px 10px 0 ${c.accent}`,
          padding: 52,
          position: "relative",
        }}
      >
        {children}
        <div style={{ position: "absolute", right: 48, bottom: 36, display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 16, height: 16, borderRadius: 8, background: c.spot }} />
          <div style={{ fontSize: 26, fontWeight: 700, color: c.mute }}>{SITE_NAME}</div>
        </div>
      </div>
    </div>
  );
}

/** 診断結果の画像 */
export async function resultImage(def: QuizDefinition, types: QuizType[]) {
  const theme = getTheme(def.theme);
  const c = theme.colors;
  const name = types.map((t) => t.name).join("・");
  const img = types.length === 1 ? await typeImage(types[0].image) : null;
  // 画像があるときは文字の場所が狭いので短くする
  const desc = types.length === 1 ? clip(types[0].description, img ? 38 : 64) : "";
  const title = clip(def.title, img ? 22 : 30);
  const fonts = await loadFonts(theme, title + name + desc + "同点で");
  return new ImageResponse(
    (
      <Frame theme={theme}>
        <div style={{ display: "flex", flex: 1, gap: 48, alignItems: "center" }}>
          {img && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt="" width={420} height={420} style={{ borderRadius: 28, objectFit: "cover" }} />
          )}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingBottom: 40 }}>
            <div style={{ fontSize: img ? 26 : 30, fontWeight: 700, color: c.mute }}>{title}</div>
            <div style={{ marginTop: 28, fontSize: 36, fontWeight: 700, color: c.ink }}>
              {types.length > 1 ? "あなたは同点で" : "あなたは"}
            </div>
            <div
              style={{
                marginTop: 8,
                fontFamily: "Display",
                fontSize: nameSize(name, !img),
                lineHeight: 1.15,
                color: c.accent,
              }}
            >
              {name}
            </div>
            {desc && (
              <div style={{ marginTop: 24, fontSize: img ? 26 : 28, fontWeight: 500, lineHeight: 1.6, color: c.ink }}>{desc}</div>
            )}
          </div>
        </div>
      </Frame>
    ),
    { ...OG_SIZE, fonts, headers },
  );
}

/** 診断(はじめのページ)の画像 */
export async function quizImage(def: QuizDefinition) {
  const theme = getTheme(def.theme);
  const c = theme.colors;
  const title = clip(def.title, 40);
  const desc = clip(def.description ?? "", 70);
  const meta = `${def.questions.length}問・${def.types.length}タイプ`;
  const fonts = await loadFonts(theme, title + desc + meta);
  const n = Array.from(title).length;
  return new ImageResponse(
    (
      <Frame theme={theme}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", paddingBottom: 40 }}>
          <div style={{ display: "flex" }}>
            <div
              style={{
                fontSize: 26,
                fontWeight: 700,
                color: c.onAccent,
                background: c.accent,
                borderRadius: 999,
                padding: "6px 22px",
              }}
            >
              {meta}
            </div>
          </div>
          <div
            style={{
              marginTop: 28,
              fontFamily: "Display",
              fontSize: n <= 10 ? 96 : n <= 18 ? 76 : 60,
              lineHeight: 1.2,
              color: c.ink,
            }}
          >
            {title}
          </div>
          {desc && <div style={{ marginTop: 24, fontSize: 30, fontWeight: 500, lineHeight: 1.6, color: c.mute }}>{desc}</div>}
        </div>
      </Frame>
    ),
    { ...OG_SIZE, fonts, headers },
  );
}
