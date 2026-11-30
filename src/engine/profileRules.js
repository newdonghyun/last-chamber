/**
 * ODD ROULETTE - 커스텀 프로필(아바타 + 한 줄 소개)의 규칙 — 서버(server/)와 화면(src/ui)이 같은 파일을 쓴다. DOM 없음.
 *
 *   아바타: AVATARS 10종 중 하나 (그림은 src/ui/avatarArt.js). 모르는 값 · null 은 기본 아바타(DEFAULT_AVATAR_ID)로.
 *   한 줄 소개(bio): BIO_MAX 자 이내 (줄바꿈 · 제어문자는 지우고, 욕설 · 비속어는 거절). 빈 문자열 = 소개 없음.
 *   저장: Supabase players.avatar_id · players.bio (server/userStore.js PROFILE_SQL)
 */

import { hasProfanity } from './nicknameRules.js';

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
].map((a) => Object.freeze(a)));
export const AVATAR_IDS = Object.freeze(AVATARS.map((a) => a.id));
export const DEFAULT_AVATAR_ID = 'revolver';
export const BIO_MAX = 24;
export const BIO_TEXT = Object.freeze({
  too_long: `한 줄 소개는 ${BIO_MAX}자까지 쓸 수 있어요.`,
  banned: '사용할 수 없는 단어가 들어 있어요.',
  invalid: '한 줄 소개를 확인해 주세요.',
});

export const isAvatarId = (raw) => typeof raw === 'string' && AVATAR_IDS.includes(raw);
export const cleanAvatarId = (raw) => (isAvatarId(raw) ? raw : DEFAULT_AVATAR_ID);
export const avatarName = (id) => AVATARS.find((a) => a.id === cleanAvatarId(id)).name;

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
