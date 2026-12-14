# タイプ診断メーカー

タイプと質問と点数を決めるだけで、タイプ診断を作ってURLで配れるWebアプリ。

- みんなの診断:公開された診断を新着順・回答の多い順で一覧でき、タイトルと説明で検索できる
- 作る人:Googleでログインして作る。作った診断はマイページから編集・削除できる。公開範囲は「公開(一覧に載る)」「限定公開(URLを知っている人だけ)」「非公開」
- ログインしなくても「限定公開」「非公開」なら作れる。作ったブラウザか編集用リンク(`/edit/{id}#key=...`)で編集でき、あとでログインするとそのブラウザで作った診断が自分のものになる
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

### データベースとログイン

`supabase/migrations/` のSQLで `public.shindan_quizzes` と関数を作る。
テーブルは RLS をオンにしてポリシーを作らず、公開キーからは直接読み書きできない。読み書きは関数だけを通す。

- 誰でも呼べる:`shindan_get`(公開中の診断)、`shindan_list`(一覧・検索)、`shindan_record_play`(回答数)
- ログインなし(編集キーのハッシュで照合):`shindan_guest_create` / `shindan_guest_get_for_edit` / `shindan_guest_update` / `shindan_guest_delete`。一覧には載せられない。`shindan_claim`(ログイン中)で自分のものにする
- ログイン中だけ:`shindan_create` / `shindan_update` / `shindan_delete` / `shindan_get_for_edit` / `shindan_my_list`。どれも `auth.uid()` が作成者と一致する行だけを扱う

ログインは Supabase Auth の Google ログイン(`@supabase/ssr` で Cookie にセッションを持つ)。

## 開発

```bash
cp .env.example .env.local   # NEXT_PUBLIC_SUPABASE_URL と NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY を書く
npm install
npm run dev
npm test
```

DBを設定しなくても、サンプル診断(`/q/sample-asagohan`, `/q/sample-kyujitsu`)と作成画面のプレビューは動く。

## Vercelへのデプロイ

1. Vercelで「Add New → Project」からこのリポジトリをインポートする(Framework Preset は Next.js のまま)
2. Environment Variables に次を設定する
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL`(任意。独自ドメインを使う場合。OGPの絶対URLに使う)
3. Deploy

### Googleログインの設定

1. Google Cloud Console の「APIとサービス → 認証情報」で OAuth クライアントID(ウェブアプリケーション)を作る。承認済みのリダイレクトURIは `https://<SupabaseのプロジェクトID>.supabase.co/auth/v1/callback`
2. Supabase の Authentication → Sign In / Providers → Google を有効にし、クライアントIDとシークレットを入れる
3. Supabase の Authentication → URL Configuration で、Site URL に本番のURL、Redirect URLs に `https://<本番のドメイン>/auth/callback` と `http://localhost:3000/auth/callback` を入れる

## 採点の仕組み

1. 生の点数:5段階は各タイプに `点数 × 回答(+2〜−2) / 2`。選択肢は選んだ選択肢の点数をそのまま
2. 標準化(`standardize`):ランダム回答での平均 μ と標準偏差 σ で z 値にする。σ=0 のタイプは到達不能として判定から外す
3. バランス補正(`balance`):補正値 b を足す。b は保存時に、出現率が 1/K に近づくよう反復して求める
4. 最大のタイプを結果にする。差が 1e-9 未満は同点で、`tieRule` に従う

μ・σ・b は保存時にサーバーで計算して `calibration` に入れる。回答画面では再計算しない。

プランからの変更点:

- 回答の組み合わせが 60,000 通り以下の診断は、ランダム3,000回ではなく全通りを数えて μ・σ・b を求める。質問が少ない診断は点数がとびとびで、ランダム標本だと補正が標本に合わせすぎてしまうため
- バランス補正は、補正幅を毎回少しずつ小さくしながら最大150回まわし、いちばん偏りの小さかった補正値を採る(一定幅だと行ったり来たりして収束しないため)

## まだやっていないこと

- 実際の回答データの集計(`results` テーブル)
- OGP画像の自動生成

## 運営

- 報告は `/admin` で確認し、診断を非表示にできる。マイページに「報告を確認」が出る
- 運営にする人は、Supabase の SQL Editor で追加する:
  `insert into public.shindan_admins (user_id) values ('<auth.users の id>');`
