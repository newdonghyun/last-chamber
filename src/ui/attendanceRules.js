/**
 * ODD ROULETTE - 출석 팝업의 판단 규칙 (DOM 없음 — Node 테스트에서도 그대로 돈다)
 *
 * 출석의 원본은 서버다 (server/wallet.js · walletStatus). 여기서는 서버가 알려 준 상태를 화면이 어떻게 읽을지만 정한다.
 */

import { getFlame, getItem, getTaunt } from './storeData.js';

const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');

/** 이번 7일 사이클에서 도장이 찍힌 칸 수 — 7일을 다 받았고 오늘 아직이면 새 사이클(0칸)부터 */
export function claimedDays(att) {
  if (!att) return 0;
  return !att.claimedToday && att.days >= att.rewards.length ? 0 : att.days;
}

/** 보상 아이템 하나의 카탈로그 항목 (총 · 테이블 · 킬 연출 · 화염 · 도발) */
const catalogItem = (item) => (item.kind === 'flame' ? getFlame(item.id) : item.kind === 'taunt' ? getTaunt(item.id) : getItem(item.kind, item.id));

/** 보상 아이템의 색 (그림을 칠한다) — 없으면 빈 배열 */
export const itemChips = (item) => (item ? catalogItem(item)?.chips ?? [] : []);

/** 보상 하나의 이름: '탄피 100' · '실버 실린더' · '탄피 500 + 팬텀 블랙' */
export function rewardName(reward) {
  const parts = [];
  if (reward?.brass) parts.push(`탄피 ${fmt(reward.brass)}`);
  if (reward?.item) parts.push(catalogItem(reward.item)?.name ?? reward.item.id);
  return parts.join(' + ');
}

/** 칸에 적는 이름: 이미 가진 스킨이면 대신 받는 탄피만 ('보유 중' 표시는 칸이 따로 단다) */
export const slotLabel = (reward) => (reward?.owned ? `탄피 ${fmt(reward.brass)}` : rewardName(reward));

/** 이 주의 분위기: 가장 눈에 띄는 보상의 종류 (머리말 색을 정한다) */
export function bookTheme(att) {
  if ((att?.week ?? 1) <= 1) return 'first';
  const kinds = new Set((att?.rewards ?? []).filter((r) => r.item).map((r) => r.item.kind));
  return ['finisher', 'gun', 'table', 'taunt'].find((k) => kinds.has(k)) ?? 'brass';
}

/** 수령 직후의 짧은 안내 — res = wallet.checkIn() 의 성공 결과. 한 출석부를 끝까지 받았다면 완주 안내를 덧붙인다 */
export function claimFeedback(res) {
  const done = res.completed ? ` · ${res.week > 1 ? `${res.week}주차` : '첫 출석부'} 완주! 내일부터 새 보상이 열려요` : '';
  return `${rewardName(res.reward)} 획득!${res.reward.duplicate ? ' (이미 가진 스킨은 탄피로 지급)' : ''}${done}`;
}

/**
 * 팝업 머리말: 몇 주차 · 이번 주 이름 · 안내 한 줄. 첫 출석부(1주차)는 한 번뿐이고, 마친 뒤에는 주마다 보상이 달라지는 정기 출석부가 이어진다.
 * att = 서버가 알려 준 attendance ({ week, title, days, claimedToday, rewards })
 */
export function bookHeading(att) {
  const week = att?.week ?? 1;
  const theme = bookTheme(att);
  const finished = Boolean(att?.claimedToday && att.days >= (att.rewards?.length ?? 7));
  if (finished) return { badge: week > 1 ? `${week}주차 · 완주` : '첫 출석부 · 완주', sub: `7일을 모두 받았어요 · 내일부터 ${week + 1}주차의 새 보상이 열려요`, theme, weekly: week > 1 };
  if (week > 1) {
    const prizes = (att.rewards ?? []).filter((r) => r.item && !r.owned).map((r) => catalogItem(r.item)?.name).filter(Boolean);
    const hasItems = (att.rewards ?? []).some((r) => r.item);
    const sub = prizes.length ? `이번 주 보상 · ${prizes.join(' · ')} — 매주 새 보상이 열려요` : hasItems ? '이번 주 스킨은 이미 가지고 있어서 탄피로 드려요 — 매주 새 보상이 열려요' : '이번 주는 탄피를 가장 많이 드려요 — 매주 새 보상이 열려요';
    return { badge: `${week}주차 · ${att.title ?? '정기 출석부'}`, sub, theme, weekly: true };
  }
  return { badge: '1주차 · 첫 출석부', sub: '매일 출석해 7일 보상을 모두 받으세요 · 이 한정 스킨은 첫 출석부에서만 받을 수 있어요', theme, weekly: false };
}

/** 자동으로 팝업을 띄울 '그날'의 열쇠 — 서버 상태가 없거나 오늘 이미 받았으면 null (띄우지 않는다). 같은 열쇠로는 한 번만 띄운다 */
export function autoOpenKey(userId, state) {
  return state?.attendance && !state.attendance.claimedToday ? `${userId ?? ''}|${state.today}` : null;
}
