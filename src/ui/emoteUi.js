/**
 * ODD ROULETTE - 대전 화면의 도발 이모티콘: 버튼 · 고르는 팝오버 · 양쪽 말풍선 · 3초 쿨타임 · AI 연습의 받아치기
 *
 *   createEmoteUi(options) → { sync(visible), reset(), receive(id) }
 *     options: { button, popover, bubbles: { me, foe }, announce(text), unlocked() → 해금 목록, canUse() → 판 진행 중인가,
 *                online() → PvP 인가, send(id) → Promise<{ ok }>, playSound(kind), rng, now }
 *   PvP: 서버가 받아 준 뒤에 내 말풍선을 띄운다 (상대 화면과 어긋나지 않게). AI 연습: 바로 띄우고, AI 가 가끔 맞받아친다.
 *   판 · 쿨타임 · 소유 확인은 여기서도 하지만, PvP 의 소유 · 쿨타임은 서버가 다시 확인한다.
 */
import { EMOTES, EMOTE_SHOW_MS, EMOTE_COOLDOWN_MS, findEmote, ownsEmote } from '../engine/emotes.js';
import { emoteNode } from './emoteArt.js';

export const AI_REPLY_CHANCE = 0.55; // 내 이모티콘에 AI 가 맞받아칠 확률
const AI_REPLY_GAP_MS = 4000; // AI 가 연달아 떠들지 않게
const FOE_MIN_GAP_MS = 1500; // 상대의 말풍선은 이 간격보다 촘촘하게 띄우지 않는다

export function createEmoteUi({
  button, popover, bubbles, announce = () => {}, unlocked = () => [], canUse = () => true, online = () => false,
  send = async () => ({ ok: false }), playSound = () => {}, rng = Math.random, now = () => performance.now(),
}) {
  const doc = button.ownerDocument;
  let readyAt = 0;
  let coolTimer = 0;
  let aiTimer = 0;
  let aiReadyAt = 0;
  let foeAt = -Infinity;
  let generation = 0; // 새 판마다 — 늦게 도착한 응답 · 예약을 버린다
  const timers = { me: 0, foe: 0 };

  function closeList() {
    popover.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }

  function openList() {
    const list = EMOTES.filter((e) => ownsEmote(e.id, unlocked()));
    popover.replaceChildren(...list.map((emote) => {
      const item = doc.createElement('button');
      item.type = 'button';
      item.className = 'emote-item';
      item.setAttribute('role', 'menuitem');
      item.dataset.emote = emote.id;
      item.setAttribute('aria-label', emote.name);
      const label = doc.createElement('small');
      label.textContent = emote.text ?? emote.name;
      item.append(emoteNode(emote.id, { doc }), label);
      return item;
    }));
    popover.style.setProperty('--n', String(list.length));
    popover.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    popover.querySelector('.emote-item')?.focus({ preventScroll: true });
  }

  function hideBubble(side) {
    clearTimeout(timers[side]);
    bubbles[side].hidden = true;
    bubbles[side].replaceChildren();
  }

  function show(side, emote) {
    const bubble = bubbles[side];
    hideBubble(side);
    bubble.style.setProperty('--show-ms', `${EMOTE_SHOW_MS}ms`);
    bubble.append(emoteNode(emote.id, { big: true, doc }));
    void bubble.offsetWidth; // 같은 말풍선을 다시 띄울 때 애니메이션이 처음부터
    bubble.hidden = false;
    timers[side] = setTimeout(() => hideBubble(side), EMOTE_SHOW_MS);
    playSound(emote.sound);
    announce(`${side === 'me' ? '내' : '상대의'} 이모티콘 — ${emote.name}`);
  }

  function startCooldown() {
    readyAt = now() + EMOTE_COOLDOWN_MS;
    button.style.setProperty('--cd-ms', `${EMOTE_COOLDOWN_MS}ms`);
    button.setAttribute('aria-disabled', 'true');
    button.classList.remove('is-cooling');
    void button.offsetWidth;
    button.classList.add('is-cooling');
    clearTimeout(coolTimer);
    coolTimer = setTimeout(() => {
      button.classList.remove('is-cooling');
      button.removeAttribute('aria-disabled');
    }, EMOTE_COOLDOWN_MS);
  }

  function aiReply() {
    if (now() < aiReadyAt || rng() >= AI_REPLY_CHANCE) return;
    aiReadyAt = now() + AI_REPLY_GAP_MS;
    const mine = generation;
    const emote = EMOTES[Math.floor(rng() * EMOTES.length)];
    clearTimeout(aiTimer);
    aiTimer = setTimeout(() => {
      if (mine === generation && canUse() && !online()) show('foe', emote);
    }, 700 + rng() * 800);
  }

  async function use(id) {
    const emote = findEmote(id);
    closeList();
    if (!emote || !canUse() || now() < readyAt || !ownsEmote(id, unlocked())) return;
    startCooldown();
    if (!online()) {
      show('me', emote);
      aiReply();
      return;
    }
    const mine = generation;
    const res = await send(id);
    if (res?.ok && mine === generation && canUse()) show('me', emote);
  }

  button.addEventListener('click', () => {
    if (!popover.hidden) { closeList(); return; }
    if (canUse() && now() >= readyAt) openList();
  });
  popover.addEventListener('click', (ev) => {
    const item = ev.target.closest?.('.emote-item');
    if (item) use(item.dataset.emote);
  });
  doc.addEventListener('pointerdown', (ev) => { // 바깥을 누르면 닫는다
    if (!popover.hidden && !popover.contains(ev.target) && !button.contains(ev.target)) closeList();
  });
  doc.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || popover.hidden) return;
    closeList();
    button.focus({ preventScroll: true });
  });

  return {
    /** 판이 진행 중일 때만 버튼을 보인다 */
    sync(visible) {
      button.hidden = !visible;
      if (!visible) closeList();
    },
    /** 새 판: 쿨타임 · 말풍선 · 예약한 받아치기를 지운다 */
    reset() {
      generation += 1;
      clearTimeout(coolTimer);
      clearTimeout(aiTimer);
      readyAt = 0;
      aiReadyAt = 0;
      foeAt = -Infinity;
      button.classList.remove('is-cooling');
      button.removeAttribute('aria-disabled');
      closeList();
      hideBubble('me');
      hideBubble('foe');
    },
    /** PvP 상대가 보낸 이모티콘 */
    receive(id) {
      const emote = findEmote(id);
      if (!emote || !online() || !canUse() || now() - foeAt < FOE_MIN_GAP_MS) return;
      foeAt = now();
      show('foe', emote);
    },
  };
}
