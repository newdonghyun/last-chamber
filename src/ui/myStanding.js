/**
 * ODD ROULETTE - 내 랭킹 순위 · 전적 (이 기기의 거울). 원본은 서버 — 순위는 TOP 10 과 같은 기준으로 서버가 센다 (userStore.rankOf).
 *
 *   myStanding()          지금 계정의 { rank(1부터 | null = 랭킹전 0판), wins, losses, mmr, streak, maxStreak } | null(아직 모름 · 손님)
 *   rememberStanding(me)  서버가 준 내 기록(rank 포함)을 이 기기에 → 바뀌었으면 true (document 'lastchamber:standing-changed')
 *   rankText · rateText   화면 문구: '#1' | '배치 전' | '-'  ·  '71.4% (5승 2패)'
 *   topRank(rank)         1~3위면 '1' | '2' | '3' (골드 · 실버 · 브론즈 강조용 data-top), 아니면 ''
 */

import { userSession } from './session.js';
import { formatWinRate } from './storeData.js';

export const STANDING_KEY = 'lastchamber.standing';
export const STANDING_CHANGED = 'lastchamber:standing-changed';

let memory = null; // 저장소를 못 쓰는 환경 — 이번 접속에서만

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(storage) {
  try {
    return JSON.parse(storage?.getItem(STANDING_KEY) ?? 'null') ?? memory;
  } catch {
    return memory;
  }
}

const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function myStanding({ session = userSession, storage = defaultStorage() } = {}) {
  const id = session.userId;
  const saved = read(storage);
  if (!id || saved?.id !== id) return null;
  const { id: _id, ...standing } = saved;
  return standing;
}

export function rememberStanding(me, { session = userSession, storage = defaultStorage() } = {}) {
  const id = session.userId;
  if (!id || !me || !('rank' in me) || ![me.wins, me.losses, me.mmr].every(Number.isFinite)) return false; // 순위를 모르는 예전 서버 응답은 무시
  const next = {
    id,
    rank: Number.isInteger(me.rank) && me.rank > 0 ? me.rank : null,
    wins: count(me.wins), losses: count(me.losses), mmr: count(me.mmr), streak: count(me.streak), maxStreak: count(me.maxStreak),
  };
  if (JSON.stringify(read(storage)) === JSON.stringify(next)) return false;
  memory = next;
  try {
    storage?.setItem(STANDING_KEY, JSON.stringify(next));
  } catch {
    /* 저장 실패 → 이번 접속에서만 */
  }
  globalThis.document?.dispatchEvent(new CustomEvent(STANDING_CHANGED, { detail: next }));
  return true;
}

export const rankText = (standing) => (!standing ? '-' : standing.rank ? `#${standing.rank}` : '배치 전');
export const rateText = (wins, losses) => `${wins + losses > 0 ? formatWinRate(wins, losses) : '-'} (${wins}승 ${losses}패)`;
export const topRank = (rank) => (rank >= 1 && rank <= 3 ? String(rank) : '');
