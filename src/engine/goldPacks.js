/**
 * ODD ROULETTE - 골드 불릿(유료 재화) 충전 패키지 — 서버 결제 모듈(server/payments.js)과 충전소 화면(src/ui/goldShop.js)이 같이 쓴다. DOM 없음.
 *   total = 받는 골드 불릿 (bonus 포함). 판매 가격은 결제(PG)를 연결할 때 정해 여기에 krw 로 넣는다.
 */
export const GOLD_PACKS = Object.freeze([
  { id: 'gold_100', total: 100, bonus: 0 },
  { id: 'gold_330', total: 330, bonus: 30 },
  { id: 'gold_600', total: 600, bonus: 100 },
  { id: 'gold_1200', total: 1200, bonus: 300 },
].map((p) => Object.freeze(p)));
export const getGoldPack = (id) => GOLD_PACKS.find((p) => p.id === id) ?? null;
