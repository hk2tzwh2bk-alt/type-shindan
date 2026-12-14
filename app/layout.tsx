import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Dela_Gothic_One, Mochiy_Pop_One, Shippori_Mincho_B1, Zen_Kaku_Gothic_New } from "next/font/google";
import "./globals.css";
import { SITE_NAME, siteUrl } from "@/lib/site";
import { getCurrentUser } from "@/lib/supabase/server";
import { ClaimGuestQuizzes } from "@/components/ClaimGuestQuizzes";

const dela = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--font-dela", preload: false, display: "swap" });
// 診断のデザイン用(使うページでだけ読み込まれる)
const mochiy = Mochiy_Pop_One({ weight: "400", subsets: ["latin"], variable: "--font-mochiy", preload: false, display: "swap" });
const mincho = Shippori_Mincho_B1({ weight: "800", subsets: ["latin"], variable: "--font-mincho", preload: false, display: "swap" });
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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="ja" className={`${dela.variable} ${mochiy.variable} ${mincho.variable} ${zen.variable}`}>
      <body className="flex flex-col">
        {user && <ClaimGuestQuizzes />}
        <header className="mx-auto flex w-full max-w-5xl items-center gap-3 px-5 pt-4 pb-2">
          <Link href="/" className="font-display shrink-0 text-base text-ink no-underline sm:text-lg">
            {SITE_NAME}
          </Link>
          <form action="/" role="search" className="ml-auto hidden w-full max-w-xs sm:block">
            <input className="field py-1.5 text-sm" type="search" name="q" maxLength={60} placeholder="診断を探す" aria-label="診断を探す" />
          </form>
          <Link href="/new" className="btn btn-primary ml-auto shrink-0 px-4 py-1.5 text-sm sm:ml-0">
            診断を作る
          </Link>
          {user ? (
            <Link href="/my" className="shrink-0 rounded-full" aria-label="マイページ" title="マイページ">
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt="" className="size-8 rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-bold text-white">{user.name.slice(0, 1)}</span>
              )}
            </Link>
          ) : (
            <Link href="/login" className="shrink-0 text-sm font-bold hover:underline">
              ログイン
            </Link>
          )}
        </header>
        <div className="flex-1">{children}</div>
        <footer className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-6 gap-y-1 px-5 py-10 text-xs text-mute">
          <Link href="/terms" className="underline underline-offset-2">
            利用規約
          </Link>
        </footer>
      </body>
    </html>
  );
}
