/**
 * ODD ROULETTE - 빠른 매칭의 대리 상대(봇) — 골드 미만 유저가 상대를 기다리다 나가지 않게 서버가 앉히는 좌석.
 *
 *   · 누가 만나는가: 서버 전적 MMR 이 골드(1300) 미만인 계정만 (botEligible). 골드부터는 실제 유저만 기다린다.
 *     언제: 빠른 매칭 대기 botWaitMs 안에 실제 상대가 없을 때 (server/matchmaker.js)
 *   · 무엇: 사람과 똑같은 모양의 프로필(makeBotProfile) + AI 딜러(src/engine/aiDealer.js)로 두는 두뇌(createBotBrain).
 *     고민 시간 · 이모티콘은 server/roomManager.js. 클라이언트에는 봇이라는 표시를 보내지 않는다.
 *   · 봇은 계정 · 지갑이 없다 → 전적 · 순위표에 남지 않는다. 사람의 전적 · MMR · 탄피 · 승급 보상은 보통 랭킹전과 똑같이 정산된다.
 *   DOM · 소켓 없음.
 */

import { AIDealer } from '../src/engine/aiDealer.js';
import { EMOTES } from '../src/engine/emotes.js';
import { DEFAULT_FINISHER_ID } from '../src/engine/finishers.js';
import { toGunSkinId } from '../src/engine/goldSkins.js';
import { DEFAULT_FRAME_ID, AVATARS } from '../src/engine/profileRules.js';
import { TIERS, tierOf, DEFAULT_ID, DEFAULT_FLAME_ID, KIND } from '../src/ui/storeData.js';

/** 이 티어부터는 봇을 붙이지 않는다 (높은 티어의 승급 보상을 봇으로 쌓지 못하게) */
export const BOT_BELOW_TIER = 'gold';
const BOT_BELOW_INDEX = TIERS.findIndex((t) => t.id === BOT_BELOW_TIER);
export const botEligible = (mmr) => Number.isFinite(mmr) && tierOf(mmr).index < BOT_BELOW_INDEX;

/** 봇 닉네임 후보 — 회원가입 닉네임 규칙(src/engine/nicknameRules.js)에 맞는 이름만 */
export const BOT_NICKNAMES = Object.freeze([
  '새벽두시', '한발남음', '쫄보아님', '퇴근마렵다', '민트초코단', '고양이집사', '방아쇠장인', '운빨게이머', '조용한승부', '콜라중독',
  '블러핑장인', '감자튀김', '탄피수집가', '눈치백단', '심장쫄깃', '라면먹고감', '월요병환자', '검은우산', '일단당겨', '새우깡',
  '동네고수', '졸린너구리', 'noirfox', 'Raven07', 'dustyace', 'LuckyJay', 'sixthshot', 'mintwolf', 'coldbrew22', 'redchip',
  'harin98', 'ghostkim', 'JunoPark', 'blanktap', 'moonwalker', 'tkdgus12', 'qkrwnsgh', 'zeroHP',
]);

/** 봇이 쓰는 이모티콘: 누구나 가진 기본 2종 */
export const BOT_EMOTE_IDS = Object.freeze(EMOTES.filter((e) => !e.pack).map((e) => e.id));

export const between = ([min, max], rng = Math.random) => min + rng() * (max - min);
const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
/** [[값, 비율]] 에서 하나 — 비율의 합은 1 */
const weighted = (table, rng) => {
  let roll = rng();
  for (const [value, share] of table) {
    roll -= share;
    if (roll < 0) return value;
  }
  return table[0][0];
};

const FREE_AVATARS = Object.freeze(AVATARS.filter((a) => a.via === 'free').map((a) => a.id));
const GUNS = Object.freeze([[DEFAULT_ID[KIND.GUN], 0.74], ['gun_chrome', 0.16], ['gun_gold', 0.1]]);
const FRAMES = Object.freeze([[DEFAULT_FRAME_ID, 0.72], ['frame_crimson', 0.14], ['frame_emerald', 0.09], ['frame_ember', 0.05]]);

/**
 * 봇의 닉네임: 후보에서 무작위로 — avoid(상대 자신 · 방금 쓴 이름)와 이미 가입한 계정의 이름(isTaken)은 피한다.
 * 실제 유저를 흉내 내지 않기 위해서다.
 */
async function pickNickname(avoid, isTaken, rng) {
  const skip = new Set(avoid.map((n) => String(n ?? '').toLowerCase()));
  const pool = BOT_NICKNAMES.filter((n) => !skip.has(n.toLowerCase()));
  for (let i = 0; i < 8 && pool.length; i += 1) {
    const [name] = pool.splice(Math.min(pool.length - 1, Math.floor(rng() * pool.length)), 1);
    if (!(await isTaken(name))) return name;
  }
  return `${pick(['noir', 'ace', 'fox', 'kim'], rng)}${1000 + Math.floor(rng() * 9000)}`;
}

/**
 * 상대 화면에 그려질 봇 프로필 — roomManager 의 profileOf 가 로그인한 계정에 만드는 것과 같은 모양.
 *   mmr = 상대(사람)의 MMR 근처(±60, 골드 미만) · 전적은 그 MMR 이 나올 만한 승패 (승 +25 · 패 −20)
 */
export async function makeBotProfile({ mmr, avoid = [], isTaken = async () => false, rng = Math.random }) {
  const ceiling = TIERS[BOT_BELOW_INDEX].min - 5;
  const near = (Number.isFinite(mmr) ? mmr : 1000) + between([-60, 60], rng);
  const rating = Math.min(ceiling, Math.max(880, Math.round(near / 5) * 5));
  const losses = Math.floor(rng() * 18);
  const wins = Math.max(0, Math.round((rating - 1000 + losses * 20) / 25));
  const gun = weighted(GUNS, rng);
  return {
    nickname: await pickNickname(avoid, isTaken, rng),
    mmr: rating,
    tier: tierOf(rating).id,
    cosmetics: { gun, table: DEFAULT_ID[KIND.TABLE], flame: DEFAULT_FLAME_ID, taunt: null },
    avatarId: pick(FREE_AVATARS, rng),
    frameId: weighted(FRAMES, rng),
    bio: '',
    wins,
    losses,
    gunSkinId: toGunSkinId(gun),
    finisherId: DEFAULT_FINISHER_ID,
  };
}

/** 봇 좌석의 두뇌: 자기 시점의 새 사건을 모두 본 뒤 AI 딜러의 판단을 돌려준다 — { type: 'item', slotIndex } | { type: 'shoot', target } | null(내 턴 아님) */
export function createBotBrain(seatId) {
  const dealer = new AIDealer(seatId);
  const memory = { knownShell: null };
  let seen = 0;
  return {
    decide(engine) {
      const events = engine.getLog(seatId, seen);
      seen += events.length;
      dealer.observe(events, memory);
      return dealer.decideNextAction(engine.getPublicState(seatId), memory);
    },
  };
}
