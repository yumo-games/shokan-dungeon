# 召喚ダンジョン — 公開用サーバー（Render + Neon）

画面の静的配信と、ゲームの保存・召喚 API（`POST /actions`）を担う
完成版サーバーです。本体（Muse 環境）の全アクション
（getState / saveState / summon / summon10 / grantSummons）を移植してあり、
保存先は Neon の Postgres（環境変数 `DATABASE_URL`）です。

## 動かし方（Render）

`render.yaml`（リポジトリのルート）の Blueprint から作るのが前提です。

- rootDir: `server-neon`
- buildCommand: `npm install --include=dev && npm run build`
- startCommand: `npm run start`
- 環境変数: `DATABASE_URL`（Neon の接続文字列。Render の画面で入力）
- テーブルは起動時に自動作成されます（`drizzle-pg/0001_init.sql` と同じ内容）

## プレイヤーの分け方

公開版には Muse のアカウントが無いため、端末ごとに発行される
ランダムなID（クライアントが localStorage に持ち、`x-player-token`
ヘッダで送信）をキーにプレイヤーを分けます。ブラウザごとに記録が
分かれるので、家族には「ホーム画面に追加したアイコンから開く」よう
案内してください（`家族向け-はじめ方.md` 参照）。

## ローカルでの動作確認

```sh
npm install
DATABASE_URL=postgres://… npm run build
DATABASE_URL=postgres://… npm run start   # http://localhost:3000
```

`DATABASE_URL` が無い場合もサーバーは起動し、画面配信と
`GET /healthz` は応答します（保存・召喚の API だけが理由を返して失敗します）。
