/**
 * ODD ROULETTE - [프로필 꾸미기 · 상점] 창: 아바타 · 프로필 프레임을 고르고(기본 제공 · 업적 해금 · 상점) 한 줄 소개와 함께 저장한다.
 *   [이모티콘] 탭은 대전 중 말풍선 이모티콘 — 눌러서 미리 보고 듣고, 도발 팩(골드 불릿)을 산다 (장착 없이 산 것은 모두 대전에서 쓴다).
 *   [총기 스킨] 탭은 테이블 중앙 리볼버의 모양 · 소리 — [사운드 미리듣기]로 들어 보고, 골드 불릿으로 사고, [저장]하면 장착한다.
 *     장착 칸은 무기고와 같은 지갑 한 칸(equipped.gun)이다. 총 그림 · 소리는 app.js 가 'lastchamber:gun-preview' · 'lastchamber:gun-sound' 로 받아 처리한다.
 *   [킬 연출] 탭은 결정타 순간의 연출(equipped.finisher) — [미리보기]로 인게임과 같은 1.3초 화면 · 소리를 보고, 같은 방법으로 사고 장착한다 (app.js 'lastchamber:finisher-preview').
 *
 *   window 'lastchamber:edit-profile' 로 연다. 손님이면 로그인 화면을 부른다 (프로필은 계정에 저장된다).
 *   갖지 않은 것을 누르면 미리보기만 하고, 상점 아이템은 아래 버튼을 두 번 눌러 산다 (첫 번째는 확인). 소유 · 가격 · 잔액은 서버가 다시 검증한다.
 *   저장에 성공하면 myCard.js 가 'lastchamber:look-changed' 를 내 로비 카드 · 타이틀 · 순위표가 바로 바뀐다.
 *   판이 시작되면('pvp:start') 닫는다.
 */

import { userSession } from './session.js';
import { updateProfile } from './accountApi.js';
import { myLook } from './myCard.js';
import { myStanding } from './myStanding.js';
import { shopState, refreshShop, buyItem, SHOP_CHANGED } from './shopClient.js';
import { sharedWallet, WALLET_CHANGED } from './walletClient.js';
import { avatarNode, paintAvatar } from './avatarArt.js';
import { PlayerProfile, CATALOG, DEFAULT_ID, KIND, getItem } from './storeData.js';
import { finisherThumb } from './finisherFx.js';
import { GOLD_SKINS, findGoldSkin } from '../engine/goldSkins.js';
import { emoteNode } from './emoteArt.js';
import { EMOTES, findEmote, findEmotePack, ownsEmote } from '../engine/emotes.js';
import { AVATARS, FRAMES, DEFAULT_FRAME_ID, BIO_MAX, BIO_TEXT, checkBio, findCosmetic, goalProgress, isForSale, ownsCosmetic } from '../engine/profileRules.js';

const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
const CURRENCY = Object.freeze({ shells: { name: '탄피', icon: 'i-brass' }, gold: { name: '골드 불릿', icon: 'i-gold' } });
const SECTIONS = Object.freeze([ // 파는 것이 맨 위 — 아래에 두면 스크롤해야 보여서 못 찾는다
  ['shop', '상점', '탄피 · 골드 불릿'],
  ['achievement', '업적 해금', '랭킹전 기록 기준'],
  ['owned', '보유 중', '무기고에서 얻은 총'],
  ['free', '기본 제공'],
]);
// 이모티콘은 팩 단위로 판다 — 칸의 가격은 팩 가격
const EMOTE_ITEMS = Object.freeze(EMOTES.map((e) => Object.freeze({ ...e, via: e.pack ? 'gold' : 'free', price: findEmotePack(e.pack)?.price })));
const KINDS = Object.freeze({ avatar: AVATARS, frame: FRAMES, emote: EMOTE_ITEMS });
const TABS = Object.freeze(['avatar', 'frame', 'gun', 'finisher', 'emote']);
const HINT = '고른 모습은 매칭 화면 · 대전 중 · 랭킹에서 상대에게 보여요';
/** 지갑에 장착하는 탭 (탭 이름 = 지갑의 칸): 안내 한 줄 · 카드의 [들어 보기/미리보기] 버튼 · 이름 */
const LOADOUT = Object.freeze({
  [KIND.GUN]: { what: '총기 스킨', hint: '장착한 총은 내 차례에 테이블 중앙에 나와요 — 상대에게도 보이고 들려요', demo: '♪ 사운드 미리듣기' },
  [KIND.FINISHER]: { what: '킬 연출', hint: '상대의 마지막 체력을 실탄으로 날려 이기는 순간, 두 사람 화면에 터져요', demo: '▶ 미리보기' },
});
const isLoadout = (t) => t in LOADOUT;
const icon = (id) => `<svg class="pe-cur is-${id === 'i-gold' ? 'gold' : 'shells'}" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"></use></svg>`;

const dialog = document.createElement('dialog');
dialog.className = 'acct-modal profile-editor';
dialog.id = 'profile-editor';
dialog.setAttribute('aria-labelledby', 'pe-title');
dialog.innerHTML = `
  <div class="acct-card">
    <header class="acct-head">
      <div><p class="acct-kicker">ODD ROULETTE</p><h2 class="acct-title" id="pe-title">프로필 꾸미기 · 상점</h2></div>
      <button class="pe-close" type="button" data-pe="close" aria-label="닫기">&#10005;</button>
    </header>
    <div class="pe-preview">
      <span class="avatar is-lg" data-pe="preview" aria-hidden="true"></span>
      <div><b data-pe="name"></b><p data-pe="preview-bio"></p></div>
      <span class="pe-emote" data-pe="emote" aria-hidden="true" hidden></span>
    </div>
    <p class="pe-wallet">
      <span>${icon('i-brass')}<small>탄피</small><b data-pe="shells">0</b></span>
      <span data-pe="gold-wrap">${icon('i-gold')}<small>골드 불릿</small><b data-pe="gold">0</b><button type="button" class="gold-plus" data-pe="charge" aria-label="골드 불릿 충전소">+</button></span>
    </p>
    <div class="pe-tabs" role="tablist" aria-label="꾸미기 종류">
      <button type="button" role="tab" id="pe-tab-avatar" data-tab="avatar" aria-controls="pe-list">아바타</button>
      <button type="button" role="tab" id="pe-tab-frame" data-tab="frame" aria-controls="pe-list">프레임</button>
      <button type="button" role="tab" id="pe-tab-gun" data-tab="gun" aria-controls="pe-list">총기 스킨</button>
      <button type="button" role="tab" id="pe-tab-finisher" data-tab="finisher" aria-controls="pe-list">킬 연출</button>
      <button type="button" role="tab" id="pe-tab-emote" data-tab="emote" aria-controls="pe-list">이모티콘</button>
    </div>
    <div class="pe-list" id="pe-list" role="tabpanel" data-pe="list"></div>
    <label class="pe-label" for="pe-bio">한 줄 소개 <small data-pe="count">0/${BIO_MAX}</small></label>
    <input class="login-input pe-bio" id="pe-bio" data-pe="bio" type="text" maxlength="${BIO_MAX}" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="매칭 상대에게 보일 한마디" aria-describedby="pe-msg" />
    <p class="pe-msg" id="pe-msg" data-pe="msg" role="status" aria-live="polite"></p>
    <button class="title-btn title-btn-play pe-save" type="button" data-pe="save"><span class="title-btn-main" data-pe="save-label">저장</span></button>
  </div>`;
document.body.append(dialog);

const part = (name) => dialog.querySelector(`[data-pe="${name}"]`);
const preview = part('preview');
const list = part('list');
const bio = part('bio');
const msg = part('msg');
const save = part('save');
const wallet = new PlayerProfile(); // 탄피 잔액 표시용 (서버 지갑의 거울과 같은 저장소)

let tab = 'avatar';
let picked = { avatar: null, frame: null, gun: 'steel', finisher: 'default', emote: 'sweat' };
let busy = false;
let armed = null; // 한 번 눌러 확인을 기다리는 구매 아이템 id

const stats = () => shopState()?.stats ?? myStanding() ?? {};
const equipped = () => { const look = myLook(); return { avatar: look.avatarId, frame: look.frameId }; };
/** 프레임은 서버 상점이 준비돼야 저장된다 — 업적으로 얻은 것도 그 전에는 장착할 수 없다 */
const shut = (id) => id !== DEFAULT_FRAME_ID && FRAMES.some((f) => f.id === id) && !shopState()?.ready;
/** 지금 장착할 수 있는가 (장착 중인 것은 언제나) */
const owned = (id) => Object.values(equipped()).includes(id) || (!shut(id) && ownsCosmetic(id, { unlocked: shopState()?.unlocked ?? [], stats: stats() }));
const emoteOwned = (id) => ownsEmote(id, shopState()?.unlocked ?? []);

// ── 총기 스킨 · 킬 연출: 장착 · 보유는 지갑(무기고와 같은 곳) ──
const worn = (kind) => wallet.equippedId(kind);
const has = (kind, id) => wallet.owns(kind, id) || (shopState()?.unlocked ?? []).includes(id);
const loadoutItem = (kind, id) => {
  const sold = findGoldSkin(id);
  return { id, name: getItem(kind, id).name, via: sold ? 'gold' : id === DEFAULT_ID[kind] ? 'free' : 'owned', price: sold?.price };
};
/** 파는 것(골드 불릿 — 목록 순서) · 무기고에서 얻어 가진 것 · 기본 */
const loadoutItems = (kind) => {
  const sold = GOLD_SKINS.filter((s) => s.kind === kind).map((s) => s.id);
  return [...sold, ...CATALOG[kind].map((g) => g.id).filter((id) => !sold.includes(id) && has(kind, id))].map((id) => loadoutItem(kind, id));
};
/** 다른 칸에서 미리 써 보던 잠긴 것은 장착한 것으로 되돌린다 */
const resetLoadout = () => { for (const kind of Object.keys(LOADOUT)) if (!has(kind, picked[kind])) picked[kind] = worn(kind); };
/** 고른 것 중 아직 갖지 않은 아이템 | null (한 번에 하나만 미리 써 본다). 이모티콘 탭이면 고른 이모티콘의 팩 */
const wanted = () => {
  if (tab === 'emote') return emoteOwned(picked.emote) ? null : findEmotePack(findEmote(picked.emote).pack);
  if (isLoadout(tab)) return has(tab, picked[tab]) ? null : loadoutItem(tab, picked[tab]);
  return [picked.avatar, picked.frame].filter((id) => !owned(id)).map(findCosmetic)[0] ?? null;
};

function say(text, tone = '') {
  msg.textContent = text;
  msg.classList.toggle('is-bad', tone === 'bad');
  msg.classList.toggle('is-ok', tone === 'ok');
}

/** 아이템 밑의 한 줄: 장착 중 · 보유 · 진행도 · 가격 */
function tagOf(item) {
  if (tab === 'emote') {
    if (item.via === 'free') return ['', ''];
    if (emoteOwned(item.id)) return ['is-owned', '보유'];
    return ['is-price is-gold', `${icon(CURRENCY.gold.icon)}${fmt(item.price)}`];
  }
  if (isLoadout(tab)) {
    if (worn(tab) === item.id) return ['is-on', '장착 중'];
    if (item.via === 'free') return ['', ''];
    return has(tab, item.id) ? ['is-owned', '보유'] : ['is-price is-gold', `${icon(CURRENCY.gold.icon)}${fmt(item.price)}`];
  }
  if (equipped()[tab] === item.id) return ['is-on', '장착 중'];
  if (shut(item.id)) return ['is-locked', '준비 중'];
  if (item.via === 'free') return ['', ''];
  if (owned(item.id)) return ['is-owned', '보유'];
  if (item.via === 'achievement') return ['is-locked', goalProgress(item, stats()).text];
  return [item.via === 'gold' ? 'is-price is-gold' : 'is-price', `${icon(CURRENCY[item.via].icon)}${fmt(item.price)}`];
}

// 총 그림은 인게임 총 SVG 의 복제라 무겁다 — 한 번 만들어 두고 다시 쓴다
const gunArt = new Map();
function gunNode(id) {
  let box = gunArt.get(id);
  if (box) return box;
  box = document.createElement('span');
  box.className = 'pe-gun-art';
  window.dispatchEvent(new CustomEvent('lastchamber:gun-preview', { detail: { id, box } }));
  if (box.firstChild) gunArt.set(id, box);
  return box;
}

/** 킬 연출의 정지 그림 */
function finisherNode(id) {
  const box = document.createElement('span');
  box.className = 'pe-fn-art';
  box.innerHTML = finisherThumb(id); // 고정된 그림
  return box;
}

/** 총 · 킬 연출 칸 = 고르는 버튼(그림 · 이름 · 가격) + [사운드 미리듣기] 또는 [미리보기] */
function loadoutCard(item) {
  const card = document.createElement('div');
  card.className = 'pe-gun-card';
  const demo = document.createElement('button');
  demo.type = 'button';
  demo.className = 'pe-hear';
  demo.dataset.pe = 'demo';
  demo.dataset.demo = item.id;
  demo.textContent = LOADOUT[tab].demo;
  demo.setAttribute('aria-label', `${item.name} ${LOADOUT[tab].demo.slice(2)}`);
  card.append(choice(item), demo);
  return card;
}

function choice(item) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pe-choice';
  button.setAttribute('role', 'radio');
  button.dataset.item = item.id;
  const art = tab === 'emote' ? emoteNode(item.id) : tab === 'gun' ? gunNode(item.id) : tab === 'finisher' ? finisherNode(item.id) : tab === 'avatar' ? avatarNode(item.id) : avatarNode(picked.avatar, '', document, item.id);
  art.setAttribute('aria-hidden', 'true');
  const name = document.createElement('small');
  name.textContent = item.name;
  const [tone, html] = tagOf(item);
  const tag = document.createElement('em');
  tag.className = `pe-tag ${tone}`;
  tag.innerHTML = html; // 고정 문구 · 숫자 · 아이콘뿐 (사용자 입력 없음)
  const on = picked[tab] === item.id;
  button.setAttribute('aria-checked', String(on));
  button.tabIndex = on ? 0 : -1;
  button.classList.toggle('is-shut', !(tab === 'emote' ? emoteOwned(item.id) : isLoadout(tab) ? has(tab, item.id) : owned(item.id)));
  button.append(art, name, tag);
  return button;
}

function paintList() {
  const items = isLoadout(tab) ? loadoutItems(tab) : KINDS[tab];
  const groups = SECTIONS.map(([key, title, note]) => {
    const inside = items.filter((item) => (key === 'shop' ? isForSale(item) : item.via === key));
    if (!inside.length) return null;
    const head = document.createElement('p');
    head.className = 'pe-section';
    head.textContent = title;
    if (note) head.append(Object.assign(document.createElement('small'), { textContent: key === 'shop' && shopState()?.ready === false ? '준비 중' : key === 'shop' && isLoadout(tab) ? '골드 불릿' : note }));
    const grid = document.createElement('div');
    grid.className = isLoadout(tab) ? 'pe-grid is-guns' : 'pe-grid'; // 두 칸짜리 큰 카드
    grid.append(...inside.map(isLoadout(tab) ? loadoutCard : choice));
    if (tab === 'emote' && key === 'shop') { // 낱개가 아니라 팩으로 판다는 안내
      const pack = findEmotePack(inside[0].pack);
      grid.append(Object.assign(document.createElement('p'), { className: 'pe-pack', textContent: `[도발 팩] ${pack.name} — ${fmt(pack.price)} 골드 불릿으로 ${inside.length}종이 한 번에 열려요` }));
    }
    return [head, grid];
  }).filter(Boolean).flat();
  list.setAttribute('role', 'tabpanel');
  list.setAttribute('aria-labelledby', `pe-tab-${tab}`);
  list.replaceChildren(...groups);
  for (const button of dialog.querySelectorAll('[data-tab]')) {
    const on = button.dataset.tab === tab;
    button.setAttribute('aria-selected', String(on));
    button.tabIndex = on ? 0 : -1;
  }
}

/** 아래 버튼: 저장 · 구매(두 번) · 충전 · 잠김 */
function action() {
  const item = wanted();
  if (!item) return { kind: 'save', label: '저장' };
  if (shut(item.id)) return { kind: 'none', label: '상점 준비 중' };
  if (!isForSale(item)) return { kind: 'none', label: `잠김 · ${goalProgress(item, stats()).text}` };
  const shop = shopState();
  if (!shop?.ready) return { kind: 'none', label: '상점 준비 중' };
  const cur = CURRENCY[item.via];
  const have = item.via === 'gold' ? shop.gold : wallet.brass;
  if (have < item.price) {
    return item.via === 'gold' ? { kind: 'charge', label: '골드 불릿 충전하기' } : { kind: 'none', label: `탄피 ${fmt(item.price - have)} 부족` };
  }
  return { kind: 'buy', item, label: `${armed === item.id ? '정말 살까요?' : '구매'} · ${cur.name} ${fmt(item.price)}` };
}

function paint() {
  wallet.reload();
  const shop = shopState();
  paintAvatar(preview, picked.avatar, picked.frame);
  dialog.classList.toggle('is-guns', isLoadout(tab)); // 총 · 킬 연출 탭은 프로필 미리보기 · 소개 칸을 접고 카드에 자리를 준다
  part('preview-bio').textContent = bio.value.trim() ? `“${bio.value.trim()}”` : '한 줄 소개가 없어요';
  part('count').textContent = `${[...bio.value].length}/${BIO_MAX}`;
  const emoteBox = part('emote');
  emoteBox.hidden = tab !== 'emote';
  if (tab === 'emote' && emoteBox.dataset.emote !== picked.emote) {
    emoteBox.dataset.emote = picked.emote;
    emoteBox.replaceChildren(emoteNode(picked.emote, { big: true }));
  }
  part('shells').textContent = fmt(wallet.brass);
  part('gold-wrap').hidden = !shop?.ready;
  part('gold').textContent = fmt(shop?.gold);
  const next = action();
  part('save-label').textContent = busy ? '처리하는 중…' : next.label;
  save.disabled = busy || next.kind === 'none';
  save.dataset.kind = next.kind;
}

/** 목록까지 다시 (탭 · 소유 · 잔액이 바뀌었을 때) — 초점은 고른 칸에 남긴다 */
function render({ focus = false } = {}) {
  const at = list.scrollTop;
  wallet.reload();
  paintList();
  paint();
  list.scrollTop = at;
  if (focus) list.querySelector(`[data-item="${picked[tab]}"]`)?.focus({ preventScroll: false });
}

function pickEmote(id, { focus = false } = {}) {
  picked.emote = id;
  armed = null;
  for (const kind of ['avatar', 'frame']) if (!owned(picked[kind])) picked[kind] = equipped()[kind]; // 다른 탭의 잠긴 미리보기는 걷는다
  resetLoadout();
  window.dispatchEvent(new CustomEvent('lastchamber:emote-preview', { detail: { id } })); // 소리 미리듣기
  const emote = findEmote(id);
  if (emoteOwned(id)) say('대전 중 이모티콘 버튼에서 쓸 수 있어요');
  else {
    const pack = findEmotePack(emote.pack);
    say(`미리보기 — 도발 팩 「${pack.name}」 · 골드 불릿 ${fmt(pack.price)}`);
  }
  render({ focus });
}

function pickLoadout(id, { focus = false } = {}) {
  picked[tab] = id;
  armed = null;
  for (const kind of ['avatar', 'frame']) if (!owned(picked[kind])) picked[kind] = equipped()[kind];
  const item = loadoutItem(tab, id);
  if (!has(tab, id)) say(`미리보기 — ${item.name} · 골드 불릿 ${fmt(item.price)}`);
  else say(id === worn(tab) ? LOADOUT[tab].hint : `[저장]을 누르면 ${item.name}을(를) 장착해요`);
  render({ focus });
}

/** 카드의 [사운드 미리듣기] · [미리보기] — 사지 않은 것도 듣고 볼 수 있다 */
function demo(id) {
  const { name } = getItem(tab, id);
  if (tab === 'gun') {
    const detail = { id };
    window.dispatchEvent(new CustomEvent('lastchamber:gun-sound', { detail }));
    if (detail.muted) say('소리가 꺼져 있어요 — 소리를 켜면 들을 수 있어요', 'bad');
    else say(`♪ ${name} — 약실 회전음 → 격발음`);
    return;
  }
  const detail = { id, shake: dialog.querySelector('.acct-card') };
  window.dispatchEvent(new CustomEvent('lastchamber:finisher-preview', { detail }));
  say(detail.muted ? `▶ ${name} — 소리가 꺼져 있어 화면만 보여요` : `▶ ${name} — 결정타 순간에 이렇게 터져요`, detail.muted ? 'bad' : '');
}

function pick(id, { focus = false } = {}) {
  if (tab === 'emote') { pickEmote(id, { focus }); return; }
  if (isLoadout(tab)) { pickLoadout(id, { focus }); return; }
  resetLoadout();
  const other = tab === 'avatar' ? 'frame' : 'avatar';
  picked[tab] = id;
  armed = null;
  const item = findCosmetic(id);
  if (!owned(picked[other])) picked[other] = equipped()[other]; // 미리 써 보기는 하나만 — 다른 칸의 잠긴 미리보기가 저장을 막지 않게
  if (owned(id)) say(HINT);
  else if (shut(id)) say('미리보기 — 프레임은 상점이 준비되면 장착할 수 있어요');
  else if (item.via === 'achievement') say(`미리보기 — 랭킹전 기록으로 열려요 (${goalProgress(item, stats()).text})`);
  else say(`미리보기 — ${item.name} · ${CURRENCY[item.via].name} ${fmt(item.price)}`);
  render({ focus });
}

function showTab(which, { focus = false } = {}) {
  if (isLoadout(tab) && which !== tab) { wallet.reload(); resetLoadout(); }
  if (isLoadout(which)) say(LOADOUT[which].hint);
  else if (isLoadout(tab)) say(HINT);
  tab = which;
  armed = null;
  list.scrollTop = 0;
  render();
  list.scrollTop = 0;
  if (focus) dialog.querySelector(`[data-tab="${which}"]`).focus();
}

function open() {
  if (!userSession.isLoggedIn) {
    window.dispatchEvent(new CustomEvent('lastchamber:need-login', { detail: { message: '프로필을 꾸미려면 로그인해 주세요 — 아바타 · 한 줄 소개는 계정에 저장돼요' } }));
    return;
  }
  if (dialog.open) return;
  wallet.reload();
  picked = { ...equipped(), gun: worn(KIND.GUN), finisher: worn(KIND.FINISHER), emote: 'sweat' };
  armed = null;
  bio.value = myLook().bio;
  part('name').textContent = userSession.user.nickname;
  say(HINT);
  tab = 'avatar';
  render();
  dialog.showModal();
  list.querySelector(`[data-item="${picked.avatar}"]`)?.focus({ preventScroll: true });
  list.scrollTop = 0; // 열 때마다 상점부터
  sharedWallet().sync();
  refreshShop();
}

function close() {
  if (dialog.open) dialog.close();
}

async function purchase(item) {
  busy = true;
  armed = null;
  say('구매하는 중…');
  paint();
  const res = await buyItem(item.id);
  busy = false;
  if (!res.ok) say(res.message, 'bad');
  else if (res.result.ok) say(findEmotePack(item.id) ? `도발 팩 「${item.name}」 구매 완료! 대전 중 이모티콘 버튼에서 써 보세요` : `${item.name} 구매 완료! [저장]을 누르면 장착돼요`, 'ok');
  else say({ owned: '이미 가진 아이템이에요', short: '잔액이 부족해요' }[res.result.reason] ?? '구매하지 못했어요. 잠시 뒤에 다시 시도해 주세요', 'bad');
  render();
}

async function submit() {
  if (busy) return;
  const next = action();
  if (next.kind === 'charge') {
    window.dispatchEvent(new CustomEvent('lastchamber:gold-charge'));
    return;
  }
  if (next.kind === 'buy') {
    if (armed !== next.item.id) { // 실수로 재화를 쓰지 않게 한 번 더 묻는다
      armed = next.item.id;
      say('한 번 더 누르면 구매돼요');
      paint();
      return;
    }
    await purchase(next.item);
    return;
  }
  if (next.kind !== 'save') return;
  const checked = checkBio(bio.value);
  if (!checked.ok) {
    say(BIO_TEXT[checked.reason], 'bad');
    bio.focus();
    return;
  }
  busy = true;
  paint();
  say('저장하는 중…');
  wallet.reload();
  for (const [kind, { what }] of Object.entries(LOADOUT)) { // 총기 스킨 · 킬 연출 장착은 지갑에 (서버가 소유를 다시 확인한다)
    if (picked[kind] === worn(kind) || !has(kind, picked[kind])) continue;
    const res = await sharedWallet().equip(kind, picked[kind]);
    if (!res?.ok) {
      busy = false;
      say(res?.reason === 'offline' ? `서버에 닿지 않아 ${what}을 장착하지 못했어요` : `${what}을 장착하지 못했어요. 잠시 뒤에 다시 시도해 주세요`, 'bad');
      render();
      return;
    }
    wallet.reload();
  }
  // 상점이 준비되지 않은 서버에는 프레임을 보내지 않는다
  const res = await updateProfile({ avatarId: picked.avatar, ...(shopState()?.ready ? { frameId: picked.frame } : {}), bio: checked.bio });
  busy = false;
  paint();
  if (!res.ok) {
    say(res.message, 'bad');
    return;
  }
  close();
}

dialog.addEventListener('click', (ev) => {
  if (ev.target === dialog) { close(); return; } // 바깥 어두운 곳
  const item = ev.target.closest?.('.pe-choice');
  if (item) { pick(item.dataset.item, { focus: true }); return; }
  const which = ev.target.closest?.('[data-tab]');
  if (which) { showTab(which.dataset.tab); return; }
  const act = ev.target.closest?.('button[data-pe]')?.dataset.pe; // 버튼 안의 글자 칸(data-pe)을 눌러도 버튼으로
  if (act === 'close') close();
  else if (act === 'demo') demo(ev.target.closest('button[data-pe]').dataset.demo);
  else if (act === 'save') submit();
  else if (act === 'charge') window.dispatchEvent(new CustomEvent('lastchamber:gold-charge'));
});
dialog.addEventListener('keydown', (ev) => { // 화살표로 고르기 (라디오 묶음) · 탭 전환
  if (ev.target.closest?.('[data-tab]')) {
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      showTab(TABS[(TABS.indexOf(tab) + (ev.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length], { focus: true });
    }
    return;
  }
  if (!ev.target.closest?.('.pe-choice')) return;
  const row = isLoadout(tab) ? 2 : 4; // 한 줄의 칸 수
  const step = { ArrowRight: 1, ArrowDown: row, ArrowLeft: -1, ArrowUp: -row }[ev.key];
  if (!step) return;
  ev.preventDefault();
  const ids = [...list.querySelectorAll('.pe-choice')].map((b) => b.dataset.item);
  const at = ids.indexOf(ev.target.closest('.pe-choice').dataset.item);
  pick(ids[(at + step + ids.length) % ids.length], { focus: true });
});
bio.addEventListener('input', () => { say(HINT); paint(); });
bio.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing) return;
  ev.preventDefault();
  if (save.dataset.kind === 'save') submit(); // 소개 칸의 Enter 로는 사지 않는다
});
window.addEventListener('lastchamber:edit-profile', open);
window.addEventListener('pvp:start', close);
document.addEventListener(SHOP_CHANGED, () => { if (dialog.open) render(); });
document.addEventListener(WALLET_CHANGED, () => { if (dialog.open) (isLoadout(tab) ? render() : paint()); });
userSession.subscribe((user) => { if (!user) close(); });
