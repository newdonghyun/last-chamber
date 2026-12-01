/**
 * ODD ROULETTE - 순위표에서 누른 유저의 프로필 창: 아바타 + 프레임 · 닉네임 · 순위 · 한 줄 소개 · 승률 · 전적.
 *
 *   openOnTap(row, entry)  순위 한 줄(li)을 누르거나 Enter · Space 로 열 수 있게 만든다
 *   entry = 서버 랭킹의 한 줄 { rank, nickname, avatarId, frameId, bio, wins, losses, streak, maxStreak, mmr, isMe } (공개 정보만 — 유저 ID 는 없다)
 *   글자는 textContent 로만 (닉네임 · 소개는 사용자 입력).
 */
import { avatarNode } from './avatarArt.js';
import { formatWinRate, tierOf } from './storeData.js';
import { topRank } from './myStanding.js';

const make = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');

let open = null; // 지금 떠 있는 창

export function showRanker(entry) {
  open?.close();
  const dialog = make('dialog', 'acct-modal ranker-card');
  dialog.id = 'ranker-card';
  dialog.setAttribute('aria-labelledby', 'rk-name');

  const card = make('div', 'acct-card');
  const close = make('button', 'pe-close rk-close', '✕');
  close.type = 'button';
  close.setAttribute('aria-label', '닫기');

  const face = avatarNode(entry.avatarId, 'is-xl', document, entry.frameId);
  const name = make('h2', 'rk-name', entry.isMe ? `${entry.nickname} (나)` : String(entry.nickname ?? ''));
  name.id = 'rk-name';
  const line = make('p', 'rk-line');
  const rank = make('b', 'rank-no', entry.rank ? `${entry.rank}위` : '배치 전');
  rank.dataset.top = topRank(entry.rank);
  line.append(rank, make('span', '', tierOf(entry.mmr).ko));
  const bio = make('p', 'rk-bio', entry.bio ? `“${entry.bio}”` : '한 줄 소개가 없어요');

  const wins = Number(entry.wins) || 0;
  const losses = Number(entry.losses) || 0;
  const stats = make('dl', 'rk-stats');
  for (const [label, value] of [
    ['승률', wins + losses > 0 ? formatWinRate(wins, losses) : '-'],
    ['전적', `${fmt(wins)}승 ${fmt(losses)}패`],
    ['랭킹 MMR', fmt(entry.mmr)],
    ['연승 · 최고', `${fmt(entry.streak)} · ${fmt(entry.maxStreak)}`],
  ]) {
    const box = make('div', 'rk-stat');
    box.append(make('dt', '', label), make('dd', '', value));
    stats.append(box);
  }

  card.append(close, face, name, line, bio, stats);
  dialog.append(card);
  document.body.append(dialog);
  const done = () => {
    if (dialog.open) dialog.close();
    dialog.remove();
    window.removeEventListener('pvp:start', done);
    if (open?.dialog === dialog) open = null;
  };
  close.addEventListener('click', done);
  dialog.addEventListener('click', (ev) => { if (ev.target === dialog) done(); }); // 바깥 어두운 곳
  dialog.addEventListener('close', done); // Esc
  window.addEventListener('pvp:start', done);
  open = { dialog, close: done };
  dialog.showModal();
}

export function openOnTap(row, entry) {
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-label', `${entry.rank}위 ${entry.nickname} 프로필 보기`);
  row.classList.add('is-tappable');
  row.addEventListener('click', () => showRanker(entry));
  row.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault();
    showRanker(entry);
  });
}
