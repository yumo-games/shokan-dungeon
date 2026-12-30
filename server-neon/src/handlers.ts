// 召喚ダンジョン — 公開用サーバーのアクション実装。
// 本体（Muse 環境の server/src/actions.ts）の7アクション
// （getState / saveState / summon / summon10 / summonHigh / freeSummon / grantSummons）を、
// 保存先を Neon (Postgres) に替えてそのまま移植したもの。
// ゲームの仕様・検証・召喚の抽選は本体と同一。
//
// プレイヤーの分け方（公開版）:
//   端末ごとに発行するランダムなID（クライアントが localStorage に
//   持ち、リクエストの x-player-token ヘッダで送る）から player_key
//   を作る。ブラウザごとに記録が分かれるため、家族にはホーム画面
//   アイコンから開くよう案内すること（手順書・家族向け案内参照）。

import type { Request } from "express";
import { pool } from "./db.js";
import {
  HIGH_SUMMON_COST,
  SUMMON_COST,
  gameStateSchema,
  rollCardId,
  rollHighCardId,
  type GameStateParsed,
} from "./pool.js";

export function playerKeyOf(req: Request): string {
  const token = (req.header("x-player-token") ?? "").trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(token)) {
    throw new Error("端末の識別情報がありません。ページを開き直してください。");
  }
  return `device:${token}`;
}

function requirePool() {
  if (!pool) {
    throw new Error("サーバーのデータベース設定（DATABASE_URL）が未設定です。");
  }
  return pool;
}

async function loadRow(playerKey: string): Promise<string | null> {
  const db = requirePool();
  const res = await db.query<{ state_json: string }>(
    "SELECT state_json FROM player_state WHERE player_key = $1 LIMIT 1",
    [playerKey],
  );
  return res.rows[0]?.state_json ?? null;
}

async function loadState(playerKey: string): Promise<GameStateParsed | null> {
  const raw = await loadRow(playerKey);
  if (raw === null) return null;
  try {
    const parsed = gameStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// 保存データの読み込み結果。「データが無い」と「壊れていて読めない」を区別する。
// 読めない場合は黙って初期状態に差し替えず、クライアントが理由を表示して止める。
async function loadStateChecked(
  playerKey: string,
): Promise<{ state: GameStateParsed | null; loadError: string | null }> {
  const raw = await loadRow(playerKey);
  if (raw === null) return { state: null, loadError: null };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { state: null, loadError: "保存データが壊れていて読み込めませんでした（JSONの解析に失敗）。" };
  }
  const parsed = gameStateSchema.safeParse(json);
  if (!parsed.success) {
    return { state: null, loadError: "保存データの形式が想定と違っていて読み込めませんでした。" };
  }
  return { state: parsed.data, loadError: null };
}

async function storeState(playerKey: string, state: GameStateParsed): Promise<void> {
  const db = requirePool();
  await db.query(
    `INSERT INTO player_state (player_key, state_json, updated_at)
     VALUES ($1, $2, now())
     ON CONFLICT (player_key) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = now()`,
    [playerKey, JSON.stringify(state)],
  );
}

function newUid(i: number): string {
  return `c${Date.now().toString(36)}${i}${Math.floor(Math.random() * 1e9).toString(36)}`;
}

export const handlers: Record<string, (playerKey: string, args: any) => Promise<unknown>> = {
  async getState(playerKey) {
    return await loadStateChecked(playerKey);
  },

  async saveState(playerKey, args) {
    const parsed = gameStateSchema.safeParse(args?.state);
    if (!parsed.success) {
      throw new Error("保存データの形式が正しくありません。");
    }
    await storeState(playerKey, parsed.data);
    return { ok: true as const };
  },

  async summon(playerKey) {
    const state = await loadState(playerKey);
    if (!state) return { ok: false, cardId: null, state: null, error: "保存データがありません" };
    if (state.stones < SUMMON_COST) {
      return { ok: false, cardId: null, state, error: "召喚石が足りません" };
    }
    const cardId = rollCardId();
    const next: GameStateParsed = {
      ...state,
      stones: state.stones - SUMMON_COST,
      collection: [
        ...state.collection,
        { uid: newUid(0), cardId, atkPlus: 0, hpNow: null, down: false, uses: 0 },
      ],
    };
    await storeState(playerKey, next);
    return { ok: true, cardId, state: next, error: null };
  },

  async summonHigh(playerKey) {
    const state = await loadState(playerKey);
    if (!state) return { ok: false, cardId: null, state: null, error: "保存データがありません" };
    if (state.stones < HIGH_SUMMON_COST) {
      return { ok: false, cardId: null, state, error: "召喚石が足りません" };
    }
    const cardId = rollHighCardId();
    const next: GameStateParsed = {
      ...state,
      stones: state.stones - HIGH_SUMMON_COST,
      collection: [
        ...state.collection,
        { uid: newUid(0), cardId, atkPlus: 0, hpNow: null, down: false, uses: 0 },
      ],
    };
    await storeState(playerKey, next);
    return { ok: true, cardId, state: next, error: null };
  },

  async freeSummon(playerKey) {
    const state = await loadState(playerKey);
    if (!state) return { ok: false, cardId: null, state: null, error: "保存データがありません" };
    // 「1日」は日本時間の日付で区切る
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(new Date());
    if (state.lastFreeSummonDay === today) {
      return { ok: false, cardId: null, state, error: "今日の無料召喚はもう使いました。明日また引けます" };
    }
    const cardId = rollCardId();
    const next: GameStateParsed = {
      ...state,
      lastFreeSummonDay: today,
      collection: [
        ...state.collection,
        { uid: newUid(0), cardId, atkPlus: 0, hpNow: null, down: false, uses: 0 },
      ],
    };
    await storeState(playerKey, next);
    return { ok: true, cardId, state: next, error: null };
  },

  async summon10(playerKey) {
    const state = await loadState(playerKey);
    if (!state) return { ok: false, results: [], state: null, error: "保存データがありません" };
    const cost = SUMMON_COST * 10;
    if (state.stones < cost) {
      return { ok: false, results: [], state, error: "召喚石が足りません" };
    }
    // 新規入手の判定：召喚前の所持カードid＋この10連で先に引いた分を「所持済み」とする
    const ownedIds = new Set(state.collection.map((c) => c.cardId));
    const results: { cardId: string; isNew: boolean }[] = [];
    const added = [];
    for (let i = 0; i < 10; i++) {
      const cardId = rollCardId();
      results.push({ cardId, isNew: !ownedIds.has(cardId) });
      ownedIds.add(cardId);
      added.push({ uid: newUid(i), cardId, atkPlus: 0, hpNow: null, down: false, uses: 0 });
    }
    const next: GameStateParsed = {
      ...state,
      stones: state.stones - cost,
      collection: [...state.collection, ...added],
    };
    await storeState(playerKey, next);
    return { ok: true, results, state: next, error: null };
  },

  async grantSummons(playerKey, args) {
    const count = args?.count;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > 3) {
      throw new Error("枚数の指定が正しくありません。");
    }
    const state = await loadState(playerKey);
    if (!state) return { ok: false, cardIds: [], state: null, error: "保存データがありません" };
    const cardIds: string[] = [];
    const added = [];
    for (let i = 0; i < count; i++) {
      const cardId = rollCardId();
      cardIds.push(cardId);
      added.push({ uid: newUid(i), cardId, atkPlus: 0, hpNow: null, down: false, uses: 0 });
    }
    const next: GameStateParsed = {
      ...state,
      collection: [...state.collection, ...added],
    };
    await storeState(playerKey, next);
    return { ok: true, cardIds, state: next, error: null };
  },
};
