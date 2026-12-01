/**
 * ODD ROULETTE - 치장 상점의 거울 (골드 불릿 잔액 · 해금 목록). 원본은 서버(Supabase players) — 이 기기에는 저장하지 않는다.
 *
 *   shopState()        지금 계정의 { ready, gold, unlocked, stats } | null(손님 · 아직 안 물어봄). ready: false = 서버가 상점을 준비하지 못했다
 *   refreshShop()      서버에서 다시 받는다 → 서버 응답
 *   buyItem(itemId)    구매 → 서버 응답 (가격 · 화폐는 서버가 정한다). res.result = { ok } | { ok: false, reason }
 *   값이 바뀌면 document 에 'lastchamber:shop-changed'
 */
import { userSession } from './session.js';
import { shopCall } from './accountApi.js';
import { sharedWallet } from './walletClient.js';

export const SHOP_CHANGED = 'lastchamber:shop-changed';

let state = null; // { owner, ready, gold, unlocked, stats }
let pending = null; // { owner, promise } — 겹친 새로고침은 한 번만

export const shopState = () => (userSession.userId && state?.owner === userSession.userId ? state : null);

const emit = () => globalThis.document?.dispatchEvent(new CustomEvent(SHOP_CHANGED));

function take(owner, res) {
  if (userSession.userId !== owner) return; // 묻는 사이 다른 계정으로 바뀌었으면 버린다
  if (res.ok) {
    state = { owner, ready: true, gold: res.gold, unlocked: res.unlocked, stats: res.stats };
    sharedWallet().receive(res);
  } else if (res.error === 'SHOP_SETUP_REQUIRED') {
    state = { owner, ready: false, gold: 0, unlocked: [], stats: null };
  } else {
    return; // 잠깐의 연결 실패 → 마지막으로 받은 값 유지
  }
  emit();
}

export function refreshShop() {
  const owner = userSession.userId;
  if (!owner) {
    state = null;
    emit();
    return Promise.resolve({ ok: false, error: 'NOT_LOGGED_IN' });
  }
  if (pending?.owner === owner) return pending.promise;
  const promise = shopCall('get').then((res) => {
    take(owner, res);
    return res;
  }).finally(() => {
    if (pending?.promise === promise) pending = null;
  });
  pending = { owner, promise };
  return promise;
}

export async function buyItem(itemId) {
  const owner = userSession.userId;
  const res = await shopCall('buy', { itemId });
  take(owner, res);
  return res;
}
