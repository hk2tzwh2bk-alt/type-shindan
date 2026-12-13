# タイプ診断メーカー

タイプと質問と点数を決めるだけで、タイプ診断を作ってURLで配れるWebアプリ。

- みんなの診断:公開された診断を新着順・回答の多い順で一覧でき、タイトルと説明で検索できる
- 作る人:ログイン不要。保存すると公開URLと編集URL(編集キー付き)が発行される。公開範囲は「公開(一覧に載る)」「限定公開(URLを知っている人だけ)」「非公開」
- 答える人:ログイン不要で回答し、結果URLをSNSに共有できる
- 作成画面で、ランダム回答3,000回のシミュレーションによるタイプの出現率と警告を表示し、バランス調整(補正値)をかけられる

## 構成

| 役割 | 採用 |
| --- | --- |
| フレームワーク | Next.js (App Router) + TypeScript |
| スタイル | Tailwind CSS v4 |
| DB | Supabase (Postgres) の `shindan_quizzes` テーブル |
| 検証 | Zod (`lib/schema.ts`) |
| 採点エンジン | `lib/engine`(UI・DBに依存しない純粋関数) |
| シミュレーション | Web Worker (`workers/balance.worker.ts`) |
| テスト | Vitest |

### データベース

`supabase/migrations/` のSQLで `public.shindan_quizzes` と4つの関数を作る。
テーブルは RLS をオンにしてポリシーを作らず、公開キー(anon / publishable)からは直接読み書きできない。
読み書きは `shindan_create` / `shindan_update` / `shindan_get` / `shindan_get_for_edit` / `shindan_list` / `shindan_record_play` だけを通し、
編集キーは関数の中で SHA-256 にしてから照合する。DBには編集キーのハッシュだけが残る。
そのため、サーバーに置くのは公開キーだけでよく、サービスロールキーは不要。

## 開発

```bash
cp .env.example .env.local   # SUPABASE_URL と SUPABASE_PUBLISHABLE_KEY を書く
npm install
npm run dev
npm test
```

DBを設定しなくても、サンプル診断(`/q/sample-asagohan`, `/q/sample-kyujitsu`)と作成画面のプレビューは動く。

## Vercelへのデプロイ

1. Vercelで「Add New → Project」からこのリポジトリをインポートする(Framework Preset は Next.js のまま)
2. Environment Variables に次を設定する
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL`(任意。独自ドメインを使う場合。OGPの絶対URLに使う)
   - `NEXT_PUBLIC_REPORT_URL`(任意。不適切な診断の報告先。設定するとフッターに報告リンクが出る)
3. Deploy

## 採点の仕組み

1. 生の点数:5段階は `points × |a| / 2` を「そう思う」側か「そう思わない」側のタイプへ。選択肢は選んだ選択肢の点数をそのまま
2. 標準化(`standardize`):ランダム回答での平均 μ と標準偏差 σ で z 値にする。σ=0 のタイプは到達不能として判定から外す
3. バランス補正(`balance`):補正値 b を足す。b は保存時に、出現率が 1/K に近づくよう反復して求める
4. 最大のタイプを結果にする。差が 1e-9 未満は同点で、`tieRule` に従う

μ・σ・b は保存時にサーバーで計算して `calibration` に入れる。回答画面では再計算しない。

プランからの変更点:

- 回答の組み合わせが 60,000 通り以下の診断は、ランダム3,000回ではなく全通りを数えて μ・σ・b を求める。質問が少ない診断は点数がとびとびで、ランダム標本だと補正が標本に合わせすぎてしまうため
- バランス補正は、補正幅を毎回少しずつ小さくしながら最大150回まわし、いちばん偏りの小さかった補正値を採る(一定幅だと行ったり来たりして収束しないため)

## まだやっていないこと

- 実際の回答データの集計(`results` テーブル)
- OGP画像の自動生成、タイプ画像
- 管理者が不適切な診断を非公開にする画面(今はSupabaseのテーブルで `published` を false にする)
