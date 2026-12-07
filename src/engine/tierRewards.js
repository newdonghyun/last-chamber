/**
 * ODD ROULETTE - 티어 승급 보상 (골드 불릿) — 서버(지급)와 화면(안내 문구)이 같이 쓴다. DOM 없음.
 *
 *   랭킹전에서 MMR 이 올라 새 티어에 처음 닿으면 그 티어의 골드 불릿을 한 번 받는다 (src/ui/storeData.js 의 TIERS 와 같은 id).
 *   · 계정마다 티어별로 딱 한 번 — 강등됐다가 다시 올라도 같은 티어의 보상을 또 받지 못한다 (오르내리며 골드를 캐는 것을 막는다).
 *   · 브론즈는 시작 티어라 보상이 없다. 금액은 '소정의' 수준 — 마지막 티어까지 올라도 합계는 스킨 한 벌 값이 안 된다.
 *   · 지급은 서버가 한다: 받을 금액은 지갑(wallet.extra.tierGold)에 먼저 적고, 골드 계좌(players.gold_bullets)에 넣은 뒤에 지운다 (server/wallet.js · userStore.js).
 */
export const TIER_GOLD = Object.freeze({ silver: 10, gold: 20, platinum: 30, master: 50, mafia: 100 });

/** 티어 id → 승급 보상 (없으면 0) */
export const tierGoldOf = (tierId) => TIER_GOLD[tierId] ?? 0;
