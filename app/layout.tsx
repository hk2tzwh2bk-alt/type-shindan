import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Dela_Gothic_One, Zen_Kaku_Gothic_New } from "next/font/google";
import "./globals.css";
import { SITE_NAME, siteUrl } from "@/lib/site";

const dela = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--font-dela", preload: false, display: "swap" });
const zen = Zen_Kaku_Gothic_New({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-zen",
  preload: false,
  display: "swap",
});


export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: "みんなが作ったタイプ診断に答えたり、自分で診断を作って公開したりできます。",
};

export const viewport: Viewport = { themeColor: "#e8ebf1" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={`${dela.variable} ${zen.variable}`}>
      <body className="flex flex-col">
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-5 pt-5 pb-2">
          <Link href="/" className="font-display shrink-0 text-base text-ink no-underline sm:text-lg">
            {SITE_NAME}
          </Link>
          <nav className="flex items-center gap-0.5 text-sm font-bold whitespace-nowrap">
            <Link href="/explore" className="rounded-full px-2.5 py-1.5 hover:bg-card sm:px-3">
              みんなの診断
            </Link>
            <Link href="/new" className="rounded-full px-2.5 py-1.5 hover:bg-card sm:px-3">
              作る
            </Link>
          </nav>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-6 gap-y-1 px-5 py-10 text-xs text-mute">
          <span>診断の内容は、それぞれの作成者が書いたものです。</span>
          {process.env.NEXT_PUBLIC_REPORT_URL && (
            <a href={process.env.NEXT_PUBLIC_REPORT_URL} className="underline underline-offset-2">
              不適切な診断を報告する
            </a>
          )}
        </footer>
      </body>
    </html>
  );
}
