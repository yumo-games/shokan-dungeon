-- 召喚ダンジョン — 公開用サーバー（Neon）の初期テーブル。
-- サーバー起動時に src/index.ts がこの内容と同じ SQL を自動実行する
-- （IF NOT EXISTS なので再実行しても安全）。手動で流す必要はない。
CREATE TABLE IF NOT EXISTS player_state (
  player_key text PRIMARY KEY,
  state_json text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
