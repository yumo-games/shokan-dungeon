// テーブル初期化だけを行う入口（npm run db:init）。
// 通常はサーバー起動時に自動で同じ処理が走るため、手動実行は不要。
import { initDb, pool } from "./db.js";

await initDb();
await pool?.end();
console.log("[shokan-dungeon] db:init done");
