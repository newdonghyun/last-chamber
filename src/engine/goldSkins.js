/**
 * ODD ROULETTE - 골드 불릿 전용 총기 · 테이블 스킨 · 킬 연출의 id 와 가격 — 서버(구매 검증)와 화면(src/ui/storeData.js 의 모양)이 같이 쓴다. DOM 없음.
 *
 *   산 기록은 아바타 · 프레임처럼 players.unlocked_items 에 남고(차감과 한 번에), 서버가 지갑의 보유 스킨(unlocked_skins)에 넣어 장착할 수 있게 한다.
 *   치장 전용이다 — 총기 · 테이블 스킨 · 킬 연출은 대전 결과에 영향이 없다.
 */
export const GOLD_SKINS = Object.freeze([
  { id: 'gun_chrome', kind: 'gun', price: 250 },
  { id: 'gun_gold', kind: 'gun', price: 350 },
  { id: 'gun_reaper', kind: 'gun', price: 450 },
  { id: 'gun_inferno', kind: 'gun', price: 300 },
  { id: 'gun_nebula', kind: 'gun', price: 400 },
  { id: 'gun_dragon', kind: 'gun', price: 500 },
  { id: 'table_lava', kind: 'table', price: 200 },
  { id: 'table_marble', kind: 'table', price: 300 },
  { id: 'finisher_blood_moon', kind: 'finisher', price: 400 },
  { id: 'finisher_gold_rush', kind: 'finisher', price: 450 },
  { id: 'finisher_reaper_scythe', kind: 'finisher', price: 500 },
].map((s) => Object.freeze({ via: 'gold', ...s })));
export const findGoldSkin = (id) => GOLD_SKINS.find((s) => s.id === id) ?? null;

/**
 * players.gun_skin_id · 매칭 프로필의 gunSkinId — 지금 장착한 총기 스킨. 'default' 는 기본 총(카탈로그의 'steel').
 * 장착의 원본은 지갑(equipped.gun)이고, 이 값은 그것을 그대로 옮긴 것.
 */
export const DEFAULT_GUN_SKIN_ID = 'default';
export const toGunSkinId = (gun) => (typeof gun === 'string' && gun && gun !== 'steel' ? gun : DEFAULT_GUN_SKIN_ID);
export const fromGunSkinId = (id) => (typeof id === 'string' && id && id !== DEFAULT_GUN_SKIN_ID ? id : 'steel');
