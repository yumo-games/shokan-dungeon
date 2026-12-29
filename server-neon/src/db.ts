// Neon (Postgres) への接続。接続文字列は環境変数 DATABASE_URL だけで
// 受け取り、リポジトリやログには絶対に出さない。
// DATABASE_URL が無い場合は pool を作らず、サーバーは画面配信と
// ヘルスチェックだけを行う（/actions は理由を返して失敗する）。
import pg from "pg";

const url = (process.env.DATABASE_URL ?? "").trim();

export const hasDatabase = url.length > 0;

export const pool: pg.Pool | null = hasDatabase
  ? new pg.Pool({
      connectionString: url,
      // Neon は SSL 必須。接続文字列に sslmode が含まれていても
      // 明示しておく（証明書の検証は接続先が Neon 前提のため緩める）。
      ssl: /neon\.tech|sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined,
      max: 4,
    })
  : null;

if (!hasDatabase) {
  console.warn("[shokan-dungeon] DATABASE_URL が設定されていません。保存・召喚の API は動きません。");
}

const INIT_SQL = `
CREATE TABLE IF NOT EXISTS player_state (
  player_key text PRIMARY KEY,
  state_json text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
`;

// テーブルの自動作成（drizzle-pg/0001_init.sql と同じ内容）。
export async function initDb(): Promise<void> {
  if (!pool) return;
  await pool.query(INIT_SQL);
}
