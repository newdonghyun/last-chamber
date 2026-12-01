/**
 * ODD ROULETTE - 골드 불릿(유료 재화): 상단 잔액 표시 + [골드 불릿 충전소] 창
 *
 *   타이틀 우상단 #gold-wallet · 대전 로비의 골드 칸을 서버 값(shopClient.js)으로 그린다 — 손님이거나 서버 상점이 준비되지 않았으면 숨긴다.
 *   [+] 또는 window 'lastchamber:gold-charge' 로 충전소를 연다. 결제(PG)가 연결되기 전이라 패키지를 눌러도 '결제 모듈 준비 중입니다' 만 알린다.
 *   골드 불릿은 아바타 · 프레임 구매 전용이다. 이 화면도 서버도 대전 참가비 · 보상 · 탄피와 잇지 않는다.
 */
import { userSession } from './session.js';
import { preparePayment } from './accountApi.js';
import { shopState, refreshShop, SHOP_CHANGED } from './shopClient.js';
import { GOLD_PACKS } from '../engine/goldPacks.js';

const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
const goldIcon = (cls = 'gold-ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-gold"></use></svg>`;

const dialog = document.createElement('dialog');
dialog.className = 'acct-modal gold-modal';
dialog.id = 'gold-modal';
dialog.setAttribute('aria-labelledby', 'gold-title');
dialog.innerHTML = `
  <div class="acct-card">
    <header class="acct-head">
      <div><p class="acct-kicker">BLACK MARKET</p><h2 class="acct-title" id="gold-title">골드 불릿 충전소</h2></div>
      <button class="pe-close" type="button" data-gold="close" aria-label="닫기">&#10005;</button>
    </header>
    <p class="gold-balance">${goldIcon()}<span>보유 골드 불릿</span><b data-gold="balance">0</b></p>
    <ul class="gold-packs">
      ${GOLD_PACKS.map((pack) => `
      <li><button class="gold-pack" type="button" data-pack="${pack.id}">
        ${pack.bonus ? `<em class="gold-bonus">+${fmt(pack.bonus)} 보너스</em>` : ''}
        ${goldIcon('gold-pack-ico')}
        <b>${fmt(pack.total)}</b>
        <small>${pack.bonus ? `${fmt(pack.total - pack.bonus)} + ${fmt(pack.bonus)}` : '기본 구성'}</small>
        <span class="gold-price">가격 준비 중</span>
      </button></li>`).join('')}
    </ul>
    <p class="pe-msg gold-msg" data-gold="msg" role="status" aria-live="polite"></p>
    <p class="gold-note">골드 불릿은 아바타 · 프레임 · 총기 · 테이블 스킨 · 도발 팩 구매에만 써요. 대전 참가비 · 보상에 쓰이지 않고 탄피로 바꿀 수 없어요.</p>
  </div>`;
document.body.append(dialog);
const part = (name) => dialog.querySelector(`[data-gold="${name}"]`);
let busy = false;

function paint() {
  const shop = shopState();
  const show = Boolean(shop?.ready);
  const text = fmt(shop?.gold);
  const hud = document.getElementById('gold-wallet');
  if (hud) {
    hud.hidden = !show;
    hud.setAttribute('aria-label', `보유 골드 불릿 ${text}`);
    document.getElementById('gold-amount').textContent = text;
    hud.parentElement.classList.toggle('has-gold', show); // 좁은 화면에서 한 줄에 들어가게 (shop.css)
  }
  const lobby = document.querySelector('#mp-lobby [data-ui="gold-wrap"]');
  if (lobby) {
    lobby.hidden = !show;
    lobby.querySelector('[data-ui="gold"]').textContent = text;
  }
  part('balance').textContent = text;
}

function say(text) {
  part('msg').textContent = text;
}

function open() {
  if (!userSession.isLoggedIn) {
    window.dispatchEvent(new CustomEvent('lastchamber:need-login', { detail: { message: '골드 불릿은 로그인한 계정에 쌓여요' } }));
    return;
  }
  say('');
  paint();
  if (!dialog.open) dialog.showModal();
  refreshShop();
}

function close() {
  if (dialog.open) dialog.close();
}

async function choose(packId) {
  if (busy) return;
  busy = true;
  say('확인하는 중…');
  const res = await preparePayment(packId);
  busy = false;
  say(res.ok ? '' : res.message);
}

dialog.addEventListener('click', (ev) => {
  if (ev.target === dialog) { close(); return; } // 바깥 어두운 곳
  if (ev.target.closest?.('[data-gold="close"]')) { close(); return; }
  const pack = ev.target.closest?.('[data-pack]');
  if (pack) choose(pack.dataset.pack);
});
document.getElementById('btn-gold-charge')?.addEventListener('click', open);
window.addEventListener('lastchamber:gold-charge', open);
window.addEventListener('pvp:start', close);
document.addEventListener(SHOP_CHANGED, paint);
userSession.subscribe((user) => {
  if (!user) close();
  paint();
  refreshShop();
});
// 관리자 지급처럼 다른 곳에서 바뀐 잔액은 화면으로 돌아올 때 다시 받는다
document.addEventListener('visibilitychange', () => { if (!document.hidden && userSession.isLoggedIn) refreshShop(); });
paint();
if (userSession.isLoggedIn) refreshShop();
