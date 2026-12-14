import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "利用規約" };

const SECTIONS: [string, string[]][] = [
  ["1. この規約について", [`この規約は「${SITE_NAME}」(以下「本サービス」)を使うすべての方に適用されます。本サービスを使った時点で、この規約に同意したものとみなします。`]],
  [
    "2. 診断の作成",
    [
      "診断を作るにはGoogleアカウントでのログインが必要です。",
      "作った診断の内容(文章・画像など)の責任は、作った方が負います。",
      "作った診断は、本サービスの中で表示・共有するために必要な範囲で、運営が利用することがあります。",
    ],
  ],
  [
    "3. 禁止していること",
    [
      "他人の著作権・肖像権・商標権などを侵害すること(漫画・アニメの公式画像、芸能人の写真を権利者の許可なく載せることを含みます)",
      "他人を傷つける、差別する、おとしめる内容",
      "他人の個人情報(本名・住所・連絡先など)を載せること",
      "わいせつな内容、暴力的な内容",
      "宣伝や勧誘だけを目的とした内容",
      "法令に違反すること、本サービスの運営を妨げること",
    ],
  ],
  [
    "4. 削除について",
    [
      "運営は、禁止していることに当たると判断した診断や、権利者から申し出があった診断を、事前の連絡なく非表示または削除することがあります。",
      "問題のある診断を見つけたら、各診断のページにある「この診断を報告」から知らせてください。",
    ],
  ],
  [
    "5. 診断の結果について",
    ["診断の結果は楽しむためのものです。結果をもとに判断・行動したことによって生じた損害について、運営は責任を負いません。"],
  ],
  [
    "6. サービスの変更・停止",
    ["運営は、予告なく本サービスの内容を変えたり、停止したりすることがあります。それによって生じた損害について、運営は責任を負いません。"],
  ],
  ["7. 規約の変更", ["運営は、必要に応じてこの規約を変更することがあります。変更後の規約は、このページに載せた時点から適用されます。"]],
];

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
      <h1 className="font-display mb-2 text-3xl">利用規約</h1>
      <p className="mb-10 text-sm text-mute">2026年12月14日 制定</p>
      <div className="space-y-8">
        {SECTIONS.map(([title, items]) => (
          <section key={title}>
            <h2 className="mb-2 font-bold">{title}</h2>
            {items.length === 1 ? (
              <p className="leading-relaxed">{items[0]}</p>
            ) : (
              <ul className="list-disc space-y-1.5 pl-5 leading-relaxed">
                {items.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
