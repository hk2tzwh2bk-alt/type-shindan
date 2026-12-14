/** 診断のデザイン。回答ページ・結果ページ・結果画像に使う */

export const THEME_IDS = ["standard", "pop", "night", "wa", "pastel", "mono"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

type Colors = {
  paper: string;
  card: string;
  ink: string;
  mute: string;
  line: string;
  /** 主な色(ボタン・「そう思う」側) */
  accent: string;
  accentDeep: string;
  accentSoft: string;
  /** ボタンの文字色 */
  onAccent: string;
  /** 「そう思わない」側 */
  sub: string;
  subSoft: string;
  /** 差し色 */
  spot: string;
};

/** 見出しの書体。layout.tsx で読み込む next/font の変数名と、画像生成で使う Google Fonts の名前 */
export const DISPLAY_FONTS = {
  dela: { cssVar: "--font-dela", google: "Dela Gothic One", weight: 400 },
  mochiy: { cssVar: "--font-mochiy", google: "Mochiy Pop One", weight: 400 },
  mincho: { cssVar: "--font-mincho", google: "Shippori Mincho B1", weight: 800 },
} as const;
export type DisplayFont = keyof typeof DISPLAY_FONTS;

export type Theme = { id: ThemeId; name: string; font: DisplayFont; colors: Colors };

export const THEMES: Record<ThemeId, Theme> = {
  standard: {
    id: "standard",
    name: "スタンダード",
    font: "dela",
    colors: {
      paper: "#e8ebf1",
      card: "#ffffff",
      ink: "#151937",
      mute: "#5b6280",
      line: "#cdd2df",
      accent: "#2a47e8",
      accentDeep: "#1d33b3",
      accentSoft: "#e2e7fd",
      onAccent: "#ffffff",
      sub: "#e0466f",
      subSoft: "#fbe3ea",
      spot: "#ffb81c",
    },
  },
  pop: {
    id: "pop",
    name: "ポップ",
    font: "mochiy",
    colors: {
      paper: "#fff1f6",
      card: "#ffffff",
      ink: "#3a1a37",
      mute: "#7d5876",
      line: "#f3cfe0",
      accent: "#e8337f",
      accentDeep: "#c41f66",
      accentSoft: "#ffe0ee",
      onAccent: "#ffffff",
      sub: "#5867f2",
      subSoft: "#e4e7ff",
      spot: "#ffd23f",
    },
  },
  night: {
    id: "night",
    name: "ナイト",
    font: "dela",
    colors: {
      paper: "#13152d",
      card: "#1f2247",
      ink: "#f4f1e8",
      mute: "#aeb0cf",
      line: "#373b6e",
      accent: "#f2c14e",
      accentDeep: "#ffd77a",
      accentSoft: "#2d3061",
      onAccent: "#13152d",
      sub: "#ff7c9d",
      subSoft: "#3a2445",
      spot: "#f2c14e",
    },
  },
  wa: {
    id: "wa",
    name: "和風",
    font: "mincho",
    colors: {
      paper: "#f2e9d6",
      card: "#fbf6ea",
      ink: "#2b2320",
      mute: "#6d6158",
      line: "#dccdb2",
      accent: "#b3302a",
      accentDeep: "#8c231e",
      accentSoft: "#f2d8d0",
      onAccent: "#ffffff",
      sub: "#2f4e6e",
      subSoft: "#dbe3ec",
      spot: "#c49a2c",
    },
  },
  pastel: {
    id: "pastel",
    name: "パステル",
    font: "mochiy",
    colors: {
      paper: "#edf6f3",
      card: "#ffffff",
      ink: "#2d3a45",
      mute: "#667683",
      line: "#cfe2dc",
      accent: "#3b9583",
      accentDeep: "#2a7768",
      accentSoft: "#d9f0e9",
      onAccent: "#ffffff",
      sub: "#a36cc0",
      subSoft: "#f0e5f6",
      spot: "#f5b97d",
    },
  },
  mono: {
    id: "mono",
    name: "モノクロ",
    font: "dela",
    colors: {
      paper: "#f3f3f1",
      card: "#ffffff",
      ink: "#111111",
      mute: "#5f5f5f",
      line: "#d4d4d4",
      accent: "#111111",
      accentDeep: "#3a3a3a",
      accentSoft: "#e6e6e6",
      onAccent: "#ffffff",
      sub: "#7a7a7a",
      subSoft: "#ececec",
      spot: "#111111",
    },
  },
};

export function getTheme(id: string | undefined): Theme {
  return THEMES[(id as ThemeId) ?? "standard"] ?? THEMES.standard;
}

/** ページの色と書体をテーマに差し替える CSS 変数 */
export function themeStyle(id: string | undefined): React.CSSProperties {
  const t = getTheme(id);
  const c = t.colors;
  return {
    "--color-paper": c.paper,
    "--color-card": c.card,
    "--color-ink": c.ink,
    "--color-mute": c.mute,
    "--color-line": c.line,
    "--color-cobalt": c.accent,
    "--color-cobalt-deep": c.accentDeep,
    "--color-cobalt-soft": c.accentSoft,
    "--color-on-accent": c.onAccent,
    "--color-rose": c.sub,
    "--color-rose-soft": c.subSoft,
    "--color-marigold": c.spot,
    "--font-display": `var(${DISPLAY_FONTS[t.font].cssVar}), "Hiragino Sans", sans-serif`,
  } as React.CSSProperties;
}
