/**
 * ODD ROULETTE - 커스텀 프로필(아바타 · 프레임 · 한 줄 소개)의 규칙 — 서버(server/)와 화면(src/ui)이 같은 파일을 쓴다. DOM 없음.
 *
 *   아바타 AVATARS · 프로필 프레임 FRAMES (그림은 src/ui/avatarArt.js · 프레임 모양은 src/ui/profile.css). 모르는 값 · null 은 기본값으로.
 *   얻는 길(via): free 기본 제공 · achievement 랭킹전 기록으로 해금(goal) · shells 탄피로 구매 · gold 골드 불릿(유료 재화)으로 구매
 *     골드 불릿은 이 파일의 치장 아이템을 사는 데만 쓴다 — 대전 참가비 · 보상 · 탄피와는 어디서도 바꾸지 않는다.
 *     산 아이템은 players.unlocked_items 에 영구히 남는다. 승률 업적(떨어질 수 있는 조건)도 처음 달성할 때 거기에 남긴다.
 *   한 줄 소개(bio): BIO_MAX 자 이내 (줄바꿈 · 제어문자는 지우고, 욕설 · 비속어는 거절). 빈 문자열 = 소개 없음.
 *   저장: Supabase players.avatar_id · players.bio (server/userStore.js PROFILE_SQL)
 */

import { hasProfanity } from './nicknameRules.js';
import { findGoldSkin } from './goldSkins.js';
import { findEmotePack, findPaidEmote } from './emotes.js';

const cosmetic = (item) => Object.freeze({ via: 'free', ...item, ...(item.goal ? { goal: Object.freeze(item.goal) } : {}) });
export const AVATARS = Object.freeze([
  { id: 'revolver', name: '리볼버' },
  { id: 'skull', name: '해골 딜러' },
  { id: 'casing', name: '탄피' },
  { id: 'mask', name: '가면' },
  { id: 'raven', name: '까마귀' },
  { id: 'ace', name: '에이스 카드' },
  { id: 'cigar', name: '시가' },
  { id: 'gasmask', name: '방독면' },
  { id: 'dice', name: '주사위' },
  { id: 'cat', name: '검은 고양이' },
  { id: 'gold_revolver', name: '황금 리볼버', via: 'achievement', goal: { stat: 'wins', need: 5 } },
  { id: 'reaper', name: '사신의 낫', via: 'achievement', goal: { stat: 'wins', need: 15 } },
  { id: 'blood_crown', name: '블러드 크라운', via: 'achievement', goal: { stat: 'rate', need: 60, minGames: 10 } }, // 1승 0패(100%)로 얻지 못하게 10판 이상
  { id: 'joker', name: '광대 가면', via: 'achievement', goal: { stat: 'games', need: 10 } },
  { id: 'poker_chip', name: '황동 탄피', via: 'shells', price: 400 },
  { id: 'widow', name: '블랙 위도우', via: 'gold', price: 150 },
  { id: 'phantom', name: '팬텀 딜러', via: 'gold', price: 200 },
  { id: 'gold_skull', name: '황금 해골', via: 'gold', price: 250 },
].map(cosmetic));
export const AVATAR_IDS = Object.freeze(AVATARS.map((a) => a.id));
export const DEFAULT_AVATAR_ID = 'revolver';
export const FRAMES = Object.freeze([
  { id: 'default', name: '기본 스틸' },
  { id: 'frame_ember', name: '연승의 불꽃', via: 'achievement', goal: { stat: 'maxStreak', need: 3 } },
  { id: 'frame_crimson', name: '크림슨 네온', via: 'shells', price: 500 },
  { id: 'frame_emerald', name: '에메랄드 펠트', via: 'shells', price: 800 },
  { id: 'frame_phantom', name: '팬텀 스모크', via: 'gold', price: 100 },
  { id: 'frame_royal', name: '로열 골드', via: 'gold', price: 200 },
  { id: 'frame_champion', name: '챔피언 오라', via: 'gold', price: 300 },
].map(cosmetic));
export const FRAME_IDS = Object.freeze(FRAMES.map((f) => f.id));
export const DEFAULT_FRAME_ID = 'default';
export const BIO_MAX = 24;
export const BIO_TEXT = Object.freeze({
  too_long: `한 줄 소개는 ${BIO_MAX}자까지 쓸 수 있어요.`,
  banned: '사용할 수 없는 단어가 들어 있어요.',
  invalid: '한 줄 소개를 확인해 주세요.',
});

export const isAvatarId = (raw) => typeof raw === 'string' && AVATAR_IDS.includes(raw);
export const cleanAvatarId = (raw) => (isAvatarId(raw) ? raw : DEFAULT_AVATAR_ID);
export const avatarName = (id) => AVATARS.find((a) => a.id === cleanAvatarId(id)).name;
export const isFrameId = (raw) => typeof raw === 'string' && FRAME_IDS.includes(raw);
export const cleanFrameId = (raw) => (isFrameId(raw) ? raw : DEFAULT_FRAME_ID);

// ── 소유 · 해금 ──
const COSMETICS = Object.freeze([...AVATARS, ...FRAMES]); // id 는 둘을 통틀어 하나뿐 (프레임은 'frame_' · 'default')
export const findCosmetic = (id) => COSMETICS.find((it) => it.id === id) ?? null;
export const isForSale = (item) => item?.via === 'shells' || item?.via === 'gold';
/** 승률처럼 다시 떨어질 수 있는 업적 — 달성한 순간 서버가 영구 해금으로 남긴다 */
export const LASTING_ACHIEVEMENTS = Object.freeze(COSMETICS.filter((it) => it.goal?.stat === 'rate'));
/** 저장된 unlocked_items → 알려진 (무료가 아닌) id 만, 겹치지 않게 — 아바타 · 프레임 · 골드로 산 스킨(goldSkins.js) · 도발 팩(emotes.js) */
export const cleanUnlocked = (raw) => (Array.isArray(raw) ? [...new Set(raw.filter((id) => findGoldSkin(id) || findEmotePack(id) || findPaidEmote(id) || (findCosmetic(id) && findCosmetic(id).via !== 'free')))] : []);

const whole = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
/** 업적 아이템의 진행도 (랭킹전 기록 { wins, losses, maxStreak }) → { done, text } | null(업적 아이템이 아님) */
export function goalProgress(item, stats = {}) {
  const goal = item?.goal;
  if (!goal) return null;
  const wins = whole(stats.wins);
  const games = wins + whole(stats.losses);
  if (goal.stat === 'rate') {
    const done = games >= goal.minGames && wins * 100 >= goal.need * games;
    const text = games < goal.minGames ? `${games}/${goal.minGames}판 · 승률 ${goal.need}%` : `승률 ${Math.floor((wins * 100) / games)}/${goal.need}%`;
    return { done, text };
  }
  const [have, unit] = goal.stat === 'wins' ? [wins, '승'] : goal.stat === 'games' ? [games, '판'] : [whole(stats.maxStreak), '연승'];
  return { done: have >= goal.need, text: `${Math.min(have, goal.need)}/${goal.need}${unit}` };
}

/** 이 계정이 지금 장착할 수 있는가: 기본 제공 · 영구 해금(unlocked) · 업적 달성 */
export function ownsCosmetic(id, { unlocked = [], stats = {} } = {}) {
  const item = findCosmetic(id);
  if (!item) return false;
  return item.via === 'free' || unlocked.includes(item.id) || goalProgress(item, stats)?.done === true;
}

// 문장에서는 '날 보지 마' · '아직 자지 마' 처럼 평범한 말이 되는 낱말 — 소개 전체가 그 말일 때만 막는다
const EVERYDAY = ['보지', '자지'];

function bioHasProfanity(bio) {
  if (EVERYDAY.includes(bio.replace(/[^가-힣]/g, ''))) return true;
  const words = bio.split(' ');
  let spaced = ''; // '시 발' 처럼 한 글자씩 띄어 쓴 것은 붙여서 본다
  const joined = [];
  for (const word of [...words, '']) {
    if ([...word].length === 1) spaced += word;
    else {
      if (spaced) joined.push(spaced);
      spaced = '';
    }
  }
  return [...words, ...joined].some((word) => hasProfanity(word, EVERYDAY));
}

/** 입력한 소개 검사 → { ok: true, bio } | { ok: false, reason: 'invalid' | 'too_long' | 'banned' } */
export function checkBio(raw) {
  if (typeof raw !== 'string' || raw.length > 500) return { ok: false, reason: typeof raw === 'string' ? 'too_long' : 'invalid' };
  const bio = raw.normalize('NFC').replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim(); // 줄바꿈은 공백으로, 보이지 않는 문자(방향 제어 등)는 지운다
  if ([...bio].length > BIO_MAX) return { ok: false, reason: 'too_long' };
  if (bio && bioHasProfanity(bio)) return { ok: false, reason: 'banned' };
  return { ok: true, bio };
}

/** 저장된 값 · 받은 값을 화면에 쓸 때: 규칙에 안 맞거나 없으면 빈 소개 */
export function cleanBio(raw) {
  const res = checkBio(raw ?? '');
  return res.ok ? res.bio : '';
}
