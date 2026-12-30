# 召喚ダンジョン — 外部ホスティング用パッケージ（Render ＋ Neon）

家族規模の限定公開（URL を知っている人だけが遊ぶ形）で外部ホスティングへ
移すための完成一式です。公開先は **Render の無料 Web サービス1つ**、
保存先は **Neon の無料 Postgres** です（『時空札伝 対戦』の公開版と同じ形）。
ゲーム本体の遊び方・今の環境（調整版）の保存データは変えていません
（公開版は全員新規スタートです）。

**管理者の作業はスマホだけで完結します。** `packages/` の zip を
ダウンロードし、手順書の順番で GitHub に上げるだけです。

## 受け渡しの形（packages/）

`packages/` に、リポジトリへそのまま置ける分割 zip が入っています
（各ファイル25MB未満＝GitHub のWebアップロード上限に合わせた分割）:

| ファイル | 中身 |
|---|---|
| `shokan-package-1-core.zip` | サーバー本体・`render.yaml`・画面の土台・手順書・家族向け案内・画像の一部 |
| `shokan-package-2-images.zip` | カード絵などの画像（残り全部） |

（2026-12-30の大型アップデート＝1マップ5×5化＋術式システム＋第18・19バッチの内容で作り直し済み。さらに術式のHP制化＝第21バッチの内容で作り直し済み。旧 `shokan-package-3-images.zip` は不要になったので、リポジトリに残っていたら削除してから新しい2つを上げてください）

zip の中身はリポジトリのルートから見たフォルダ構成そのものです。
GitHub 側では `workflow/extract-packages.yml`（自動展開ワークフロー）が
zip の追加・更新を検知して展開し、結果を自動コミットします。
管理者は最初に1回だけ、この yml を GitHub の「Create new file」画面に
貼り付けて作ります（全文と手順は手順書の中にあります）。

## 中身

| ファイル・フォルダ | 役割 |
|---|---|
| `手順書-管理者向け-Render-Neon.md` | **管理者はまずこれ。** スマホだけで進める全手順（Neon 作成→GitHub リポジトリ作成→ワークフロー貼り付け→zip アップロード→自動展開の確認→Render 読み込み→DATABASE_URL 設定→URL 確認） |
| `家族向け-はじめ方.md` | 家族にそのまま渡せる案内（URL を開く→ホーム画面に追加→アイコンから開く） |
| `render.yaml` | Render の Blueprint 設定。無料プラン指定・ビルド／起動コマンド・環境変数（`DATABASE_URL` は値なし宣言＝Render の画面で入力） |
| `.env.example` | 環境変数の見本。実値はここに書かず Render の画面で設定します |
| `server-neon/` | **完成版の公開用サーバー。** ゲームの全アクション（保存・召喚・10連召喚・無料召喚）を実装済み。Neon 接続は環境変数 `DATABASE_URL`。テーブルは起動時に自動作成。画面は `server-neon/public/` から静的配信 |
| `workflow/extract-packages.yml` | GitHub Actions の自動展開ワークフロー（リポジトリの `.github/workflows/` に置くもの） |
| `packages/` | 上記の分割 zip |
| `manifest.webmanifest` | ホーム画面追加の名前・アイコン・テーマカラー・全画面表示（standalone）の定義（zip 内では `server-neon/public/` に入ります） |
| `sw.js` | サービスワーカー。静的ファイルだけをキャッシュし、保存データの通信（`/actions`）には一切触れません |
| `icons/` | ホーム画面アイコン一式（zip 内では `server-neon/public/icons/` に入ります） |

## 公開までの流れ（要点）

詳しい手順は `手順書-管理者向け-Render-Neon.md` が正本です。要点だけ:

1. Neon でこのゲーム専用のプロジェクトを作り、接続文字列（プール版）を控える。
   **Render の無料 Postgres は30日で切れるため使いません。**
2. GitHub で新しいリポジトリ（例：`shokan-dungeon`）を作る。
3. ワークフロー（yml）を貼り付けて作る（最初の1回だけ）。
4. zip を番号順に1つずつアップロードする → 自動で展開される。
5. Render で Blueprint からデプロイし、環境変数 `DATABASE_URL` に
   Neon の接続文字列を設定する。
6. 発行された URL（`https://….onrender.com`）を開いて確認する。
   テーブルは初回起動時に自動で作られるので、初期化作業はありません。
   HTTPS は Render 標準で有効です（PWA のインストール条件）。
