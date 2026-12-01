/**
 * ODD ROULETTE - 골드 불릿 전용 총기 · 테이블 스킨의 id 와 가격 — 서버(구매 검증)와 화면(src/ui/storeData.js 의 모양)이 같이 쓴다. DOM 없음.
 *
 *   산 기록은 아바타 · 프레임처럼 players.unlocked_items 에 남고(차감과 한 번에), 서버가 지갑의 보유 스킨(unlocked_skins)에 넣어 장착할 수 있게 한다.
 *   치장 전용이다 — 총기 · 테이블 스킨은 대전 결과에 영향이 없다.
 */
export const GOLD_SKINS = Object.freeze([
  { id: 'gun_inferno', kind: 'gun', price: 300 },
  { id: 'gun_nebula', kind: 'gun', price: 400 },
  { id: 'gun_dragon', kind: 'gun', price: 500 },
  { id: 'table_lava', kind: 'table', price: 200 },
  { id: 'table_marble', kind: 'table', price: 300 },
].map((s) => Object.freeze({ via: 'gold', ...s })));
export const findGoldSkin = (id) => GOLD_SKINS.find((s) => s.id === id) ?? null;
