/**
 * ODD ROULETTE - [프로필 꾸미기] 창: 아바타(10종)와 한 줄 소개를 고르고 바로 저장한다 (서버 POST /api/profile).
 *
 *   window 'lastchamber:edit-profile' 로 연다. 손님이면 로그인 화면을 부른다 (프로필은 계정에 저장된다).
 *   저장에 성공하면 myCard.js 가 'lastchamber:look-changed' 를 내 로비 카드 · 타이틀 · 순위표가 바로 바뀐다.
 *   판이 시작되면('pvp:start') 닫는다.
 */

import { userSession } from './session.js';
import { updateProfile } from './accountApi.js';
import { myLook } from './myCard.js';
import { avatarNode, paintAvatar } from './avatarArt.js';
import { AVATARS, BIO_MAX, BIO_TEXT, checkBio } from '../engine/profileRules.js';

const dialog = document.createElement('dialog');
dialog.className = 'acct-modal profile-editor';
dialog.id = 'profile-editor';
dialog.setAttribute('aria-labelledby', 'pe-title');
dialog.innerHTML = `
  <div class="acct-card">
    <header class="acct-head">
      <div><p class="acct-kicker">ODD ROULETTE</p><h2 class="acct-title" id="pe-title">프로필 꾸미기</h2></div>
      <button class="pe-close" type="button" data-pe="close" aria-label="닫기">&#10005;</button>
    </header>
    <div class="pe-preview">
      <span class="avatar is-lg" data-pe="preview" aria-hidden="true"></span>
      <div><b data-pe="name"></b><p data-pe="preview-bio"></p></div>
    </div>
    <p class="pe-label" id="pe-avatar-label">아바타</p>
    <div class="pe-grid" data-pe="grid" role="radiogroup" aria-labelledby="pe-avatar-label"></div>
    <label class="pe-label" for="pe-bio">한 줄 소개 <small data-pe="count">0/${BIO_MAX}</small></label>
    <input class="login-input pe-bio" id="pe-bio" data-pe="bio" type="text" maxlength="${BIO_MAX}" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="매칭 상대에게 보일 한마디" aria-describedby="pe-msg" />
    <p class="pe-msg" id="pe-msg" data-pe="msg" role="status" aria-live="polite"></p>
    <button class="title-btn title-btn-play pe-save" type="button" data-pe="save"><span class="title-btn-main">저장</span></button>
  </div>`;
document.body.append(dialog);

const part = (name) => dialog.querySelector(`[data-pe="${name}"]`);
const preview = part('preview');
const grid = part('grid');
const bio = part('bio');
const msg = part('msg');
const save = part('save');
const HINT = '고른 모습은 매칭 화면 · 대전 중 · 랭킹에서 상대에게 보여요';

let picked = null;
let busy = false;

const choices = AVATARS.map((avatar) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pe-choice';
  button.setAttribute('role', 'radio');
  button.dataset.avatar = avatar.id;
  const name = document.createElement('small');
  name.textContent = avatar.name;
  const art = avatarNode(avatar.id);
  art.setAttribute('aria-hidden', 'true');
  button.append(art, name);
  return button;
});
grid.append(...choices);

function say(text, tone = '') {
  msg.textContent = text;
  msg.classList.toggle('is-bad', tone === 'bad');
  msg.classList.toggle('is-ok', tone === 'ok');
}

/** 고른 아바타 · 입력 중인 소개를 미리보기에 */
function paint() {
  paintAvatar(preview, picked);
  for (const button of choices) {
    const on = button.dataset.avatar === picked;
    button.setAttribute('aria-checked', String(on));
    button.tabIndex = on ? 0 : -1;
  }
  part('preview-bio').textContent = bio.value.trim() ? `“${bio.value.trim()}”` : '한 줄 소개가 없어요';
  part('count').textContent = `${[...bio.value].length}/${BIO_MAX}`;
  save.disabled = busy;
}

function pick(id, { focus = false } = {}) {
  picked = id;
  say(HINT);
  paint();
  if (focus) choices.find((b) => b.dataset.avatar === id)?.focus();
}

function open() {
  if (!userSession.isLoggedIn) {
    window.dispatchEvent(new CustomEvent('lastchamber:need-login', { detail: { message: '프로필을 꾸미려면 로그인해 주세요 — 아바타 · 한 줄 소개는 계정에 저장돼요' } }));
    return;
  }
  if (dialog.open) return;
  const look = myLook();
  picked = look.avatarId;
  bio.value = look.bio;
  part('name').textContent = userSession.user.nickname;
  say(HINT);
  paint();
  dialog.showModal();
  choices.find((b) => b.dataset.avatar === picked)?.focus({ preventScroll: true });
}

function close() {
  if (dialog.open) dialog.close();
}

async function submit() {
  if (busy) return;
  const checked = checkBio(bio.value);
  if (!checked.ok) {
    say(BIO_TEXT[checked.reason], 'bad');
    bio.focus();
    return;
  }
  busy = true;
  paint();
  say('저장하는 중…');
  const res = await updateProfile({ avatarId: picked, bio: checked.bio });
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
  const choice = ev.target.closest?.('.pe-choice');
  if (choice) { pick(choice.dataset.avatar); return; }
  const act = ev.target.closest?.('[data-pe]')?.dataset.pe;
  if (act === 'close') close();
  else if (act === 'save') submit();
});
grid.addEventListener('keydown', (ev) => { // 화살표로 아바타 고르기 (라디오 묶음)
  const step = { ArrowRight: 1, ArrowDown: 5, ArrowLeft: -1, ArrowUp: -5 }[ev.key];
  if (!step) return;
  ev.preventDefault();
  const at = AVATARS.findIndex((a) => a.id === picked);
  pick(AVATARS[(at + step + AVATARS.length) % AVATARS.length].id, { focus: true });
});
bio.addEventListener('input', () => { say(HINT); paint(); });
bio.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing) return;
  ev.preventDefault();
  submit();
});
window.addEventListener('lastchamber:edit-profile', open);
window.addEventListener('pvp:start', close);
userSession.subscribe((user) => { if (!user) close(); });
