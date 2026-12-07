/**
 * ODD ROULETTE - 골드 불릿 결제 연동 자리 (POST /api/payments/prepare · /api/payments/verify)
 *
 *   지금은 PG(토스페이먼츠 · 포트원 등)가 연결돼 있지 않다 → 두 요청 모두 PAYMENT_NOT_READY 로 답하고 아무것도 지급하지 않는다.
 *   골드 불릿이 늘어나는 길은 관리자 지급(POST /api/admin/grant-gold)과 랭킹전 티어 승급 보상(server/wallet.js claimTierGold)뿐이다.
 *
 *   PG 를 연결할 때 provider 를 넘긴다:
 *     provider.prepare({ userId, pack })    → { ok: true, orderId, clientData }   주문을 만들고 결제창에 필요한 값 (비밀 키는 보내지 않는다)
 *     provider.verify({ userId, payload })  → { ok, ... }                         PG 서버에 직접 물어 확인한 뒤에만 지급한다
 *   verify 가 지켜야 할 것: ① 주문을 DB 에 두고 order_id 를 unique 로 — 같은 결제로 두 번 지급하지 않기
 *     ② 금액 · 상품을 클라이언트 값이 아니라 저장한 주문과 PG 응답으로 대조 ③ 웹훅 · 환불(회수) 처리.
 */
import { getGoldPack } from '../src/engine/goldPacks.js';

export const PAYMENT_NOT_READY_MESSAGE = '결제 모듈 준비 중입니다';

export function createPayments({ provider = null } = {}) {
  const notReady = () => ({ ok: false, error: 'PAYMENT_NOT_READY', message: PAYMENT_NOT_READY_MESSAGE });
  return {
    ready: Boolean(provider),
    async prepare(userId, payload) {
      const pack = getGoldPack(payload?.packId);
      if (!pack) return { ok: false, error: 'BAD_REQUEST' };
      return provider ? provider.prepare({ userId, pack }) : notReady();
    },
    async verify(userId, payload) {
      return provider ? provider.verify({ userId, payload }) : notReady();
    },
  };
}
