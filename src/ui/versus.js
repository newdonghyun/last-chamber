/**
 * ODD ROULETTE - 매칭 성사(VS) 연출: 상대 프로필 카드(위) vs 내 프로필 카드(아래)를 마주 보게 VERSUS_MS 동안 보여 준다.
 *
 *   showVersus({ me, foe }) → Promise (연출이 끝나면)   me · foe = { nickname, avatarId, bio, wins, losses }
 *   모달 <dialog> 라 아래 화면은 눌리지 않고, 다른 팝업(출석 등)도 끼어들지 않는다. 글자는 textContent 로만.
 */

import { avatarNode } from './avatarArt.js';
import { formatWinRate } from './storeData.js';

export const VERSUS_MS = 1500;

/** '3승 1패 · 승률 75.0%' | '첫 랭킹전' */
export const versusRecord = (wins, losses) => (wins + losses > 0 ? `${wins}승 ${losses}패 · 승률 ${formatWinRate(wins, losses)}` : '랭킹전 기록 없음');

function card(doc, side, who) {
  const node = doc.createElement('div');
  node.className = `vs-card is-${side}`;
  const text = doc.createElement('div');
  text.className = 'vs-text';
  const line = (tag, cls, value) => {
    const el = doc.createElement(tag);
    el.className = cls;
    el.textContent = value;
    return el;
  };
  text.append(
    line('small', 'vs-side', side === 'me' ? 'YOU' : 'OPPONENT'),
    line('b', 'vs-name', who.nickname),
    line('p', 'vs-bio', who.bio ? `“${who.bio}”` : ''),
    line('p', 'vs-record', versusRecord(who.wins, who.losses)),
  );
  node.append(avatarNode(who.avatarId, 'is-xl', doc, who.frameId), text);
  return node;
}

let open = null; // 지금 떠 있는 연출 — 겹쳐 부르면 앞의 것을 걷는다

export function showVersus({ me, foe }, { ms = VERSUS_MS, doc = document } = {}) {
  open?.();
  return new Promise((resolve) => {
    const dialog = doc.createElement('dialog');
    dialog.className = 'vs-screen';
    dialog.id = 'vs-screen';
    dialog.setAttribute('aria-label', `매칭 성사: ${me.nickname} 대 ${foe.nickname}`);
    const kicker = doc.createElement('p');
    kicker.className = 'vs-kicker';
    kicker.textContent = 'MATCH FOUND';
    const mark = doc.createElement('p');
    mark.className = 'vs-mark';
    mark.textContent = 'VS';
    dialog.append(kicker, card(doc, 'foe', foe), mark, card(doc, 'me', me));
    dialog.addEventListener('cancel', (ev) => ev.preventDefault()); // Esc 로 넘기지 않는다 (잠깐이면 끝난다)
    doc.body.append(dialog);
    try {
      dialog.showModal();
    } catch {
      dialog.setAttribute('open', '');
    }
    const done = () => {
      clearTimeout(timer);
      if (open === done) open = null;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve();
    };
    const timer = setTimeout(done, ms);
    open = done;
  });
}
