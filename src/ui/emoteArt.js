/**
 * ODD ROULETTE - 도발 이모티콘 그림 (64×64 SVG 스티커 · 글자 이모티콘은 배지). 목록은 src/engine/emotes.js, 움직임 · 모양은 emotes.css
 *
 *   emoteNode(id, { big }) → <span class="emote-art"> (big: 말풍선 · 미리보기용 — 글자 이모티콘이 문구까지)
 *   그라데이션은 문서에 한 번만 심고 url(#em-…) 로 같이 쓴다. 그림은 이 파일의 고정 문자열뿐 — 글자는 textContent 로.
 */
import { findEmote } from '../engine/emotes.js';

const stops = (list) => list.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
const radial = (id, list, at = 'cx=".4" cy=".34" r=".72"') => `<radialGradient id="em-${id}" ${at}>${stops(list)}</radialGradient>`;
const linear = (id, list) => `<linearGradient id="em-${id}" x1="0" y1="0" x2="0" y2="1">${stops(list)}</linearGradient>`;
const DEFS = [
  radial('skin', [[0, '#fff0b0'], [0.55, '#ffcb4a'], [1, '#d4801c']]),
  radial('drop', [[0, '#ffffff'], [0.35, '#8fdcff'], [1, '#1c6fd0']]),
  linear('mask', [[0, '#ff5a4a'], [0.5, '#c4101c'], [1, '#5a0308']]),
  linear('gold', [[0, '#fff6c2'], [0.45, '#f2c14e'], [1, '#8a5a10']]),
  radial('bone', [[0, '#ffffff'], [0.55, '#e4d8bd'], [1, '#97886a']]),
  radial('ruby', [[0, '#ffd0c8'], [0.4, '#ff2a2a'], [1, '#6a0008']]),
  linear('brass', [[0, '#ffe9a8'], [0.5, '#c9962e'], [1, '#6e4a0c']]),
].join('');

const face = `<circle cx="32" cy="34" r="25" fill="url(#em-skin)" stroke="#6e3d06" stroke-width="1.600"/><ellipse cx="23" cy="20" rx="9" ry="5" fill="#fff" opacity=".4" transform="rotate(-24 23 20)"/>`;
const drop = (x, y, s, cls) => `<g class="${cls}"><path d="M${x} ${y - s * 1.9}C${x + s * 0.5} ${y - s} ${x + s} ${y - s * 0.4} ${x + s} ${y + s * 0.15}a${s} ${s} 0 0 1-${s * 2} 0C${x - s} ${y - s * 0.4} ${x - s * 0.5} ${y - s} ${x} ${y - s * 1.9}Z" fill="url(#em-drop)" stroke="#0e4a96" stroke-width="1"/><ellipse cx="${x - s * 0.4}" cy="${y - s * 0.2}" rx="${s * 0.22}" ry="${s * 0.42}" fill="#fff" opacity=".9"/></g>`;
const bony = (cls, mirror) => `<g class="${cls}"><g transform="${mirror ? 'matrix(-1 0 0 1 64 0)' : ''}"><path d="M8 52c1-6 5-10 10-12l9-8c2-1.800 4.6.6 3.200 2.800l-5 8 8-6.500c2.2-1.5 4.4 1.2 2.600 3l-7 7.200 6.500-3c2.400-1 3.6 2 1.4 3.200l-8 5.500-6 8c-5 3-11 1-13.700-7.200z" fill="url(#em-bone)" stroke="#4a3c24" stroke-width="1.300" stroke-linejoin="round"/><path d="M13 52l6 7M21 45l3 3M26 41l3 3" stroke="#8a7a58" stroke-width="1" fill="none"/></g></g>`;

const ART = Object.freeze({
  // 식은땀: 눈치 보는 얼굴 + 흘러내리는 땀
  sweat: `${face}
    <path d="M17 25q6 0 11-5M47 25q-6 0-11-5" fill="none" stroke="#6e3d06" stroke-width="2.400" stroke-linecap="round"/>
    <ellipse cx="23.500" cy="31" rx="5.500" ry="6" fill="#fff" stroke="#6e3d06" stroke-width="1"/><ellipse cx="40.500" cy="31" rx="5.500" ry="6" fill="#fff" stroke="#6e3d06" stroke-width="1"/>
    <circle cx="21.500" cy="32" r="2.600" fill="#2a1a04"/><circle cx="38.500" cy="32" r="2.600" fill="#2a1a04"/><circle cx="20.700" cy="31" r=".8" fill="#fff"/><circle cx="37.700" cy="31" r=".8" fill="#fff"/>
    <path d="M22 47q3-4 6 0t6 0 6 0" fill="none" stroke="#6e3d06" stroke-width="2.400" stroke-linecap="round"/>
    ${drop(52, 24, 5.5, 'em-drip')}${drop(11, 33, 3.2, 'em-drip is-late')}`,
  // 고개 끄덕임: 눈을 감고 여유 있게 끄덕끄덕
  nod: `<path class="em-motion" d="M16 6q16-7 32 0M20 62q12 4 24 0" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>
    <g class="em-nod">${face}
      <path d="M17 31q6-6 12 0M35 31q6-6 12 0" fill="none" stroke="#6e3d06" stroke-width="2.600" stroke-linecap="round"/>
      <path d="M17 23q6-3 11 0M36 22q6-4 11-1" fill="none" stroke="#6e3d06" stroke-width="2" stroke-linecap="round"/>
      <path d="M22 42q10 9 21-3" fill="none" stroke="#6e3d06" stroke-width="2.600" stroke-linecap="round"/><path d="M41 37l4 1" stroke="#6e3d06" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="17" cy="39" rx="4" ry="2.600" fill="#ff7a4a" opacity=".55"/><ellipse cx="48" cy="39" rx="4" ry="2.6" fill="#ff7a4a" opacity=".55"/></g>`,
  // 비웃는 가면: 뿔 달린 붉은 가면
  devil_mask: `<g class="em-shake">
    <path d="M13 22C7 17 6 8 10 2c1 8 6 11 13 13zM51 22c6-5 7-14 3-20-1 8-6 11-13 13z" fill="url(#em-bone)" stroke="#4a3c24" stroke-width="1.200" stroke-linejoin="round"/>
    <path d="M9 21c8-7 15-9 23-9s15 2 23 9c1 20-9 39-23 41C18 60 8 41 9 21z" fill="url(#em-mask)" stroke="#2a0204" stroke-width="1.600"/>
    <path d="M13 22c6-5 12-7 19-7" fill="none" stroke="#ffb0a0" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    <path d="M14 27c6-1 12 2 15 7-5 3-12 1-15-7zM50 27c-6-1-12 2-15 7 5 3 12 1 15-7z" fill="#140102" stroke="url(#em-gold)" stroke-width="1.400"/>
    <circle cx="23" cy="32" r="1.700" fill="#ffd21a"/><circle cx="41" cy="32" r="1.7" fill="#ffd21a"/>
    <path d="M13 41c8 4 12 4 19 3 7 1 11 1 19-3-3 11-10 16-19 16s-16-5-19-16z" fill="#2a0204" stroke="url(#em-gold)" stroke-width="1.600" stroke-linejoin="round"/>
    <path d="M18 43.500l2 5 3-4.200 3 5.200 3-5 3 5.400 3-5.4 3 5 3-5.200 3 4.2 2-5" fill="none" stroke="url(#em-gold)" stroke-width="1.800" stroke-linejoin="round"/>
    <path d="M32 36l-2 5h4z" fill="#5a0308"/></g>`,
  // "실탄일걸?": 뿔 달린 실탄 (배지 그림)
  devil_live: `<path d="M22 20C15 17 12 11 14 4c2 6 6 8 12 10zM42 20c7-3 10-9 8-16-2 6-6 8-12 10z" fill="url(#em-ruby)" stroke="#2a0204" stroke-width="1.200"/>
    <path d="M22 30c0-12 5-20 10-22 5 2 10 10 10 22z" fill="url(#em-ruby)" stroke="#2a0204" stroke-width="1.400"/>
    <path d="M20 30h24v24H20z" fill="url(#em-brass)" stroke="#3a2404" stroke-width="1.400"/><path d="M17 54h30v7H17z" fill="url(#em-brass)" stroke="#3a2404" stroke-width="1.400"/>
    <path d="M26 33v19" stroke="#fff7d0" stroke-width="2.600" stroke-linecap="round" opacity=".8"/>
    <path d="M27 39l5 3M37 39l-5 3M27 47q5-4 10 0" fill="none" stroke="#2a0204" stroke-width="2.200" stroke-linecap="round"/>`,
  // "그냥 당겨": 방아쇠를 당기는 손가락
  devil_pull: `<path d="M4 8h44l12 6v12H40l-3 6H20l-6-6H4z" fill="url(#em-mask)" stroke="#2a0204" stroke-width="1.600" stroke-linejoin="round"/>
    <path d="M8 13h40" stroke="#ffb0a0" stroke-width="2" stroke-linecap="round" opacity=".6"/>
    <path d="M18 30v8c0 13 22 13 22 0v-8" fill="none" stroke="url(#em-gold)" stroke-width="4" stroke-linecap="round"/>
    <path d="M30 28c2 6 1 11-4 15" fill="none" stroke="url(#em-gold)" stroke-width="4.200" stroke-linecap="round"/>
    <g class="em-pull"><path d="M62 52H44c-3 0-5-2-6-5l-6-5c-2.500-2.400.4-6 3.200-4.200l7 4.2c3-2 8-3 12-2h8z" fill="url(#em-skin)" stroke="#6e3d06" stroke-width="1.400" stroke-linejoin="round"/></g>`,
  // 박수 치는 해골: 느린 박수
  devil_clap: `<path d="M17 22c0-11 7-18 15-18s15 7 15 18c0 5-2 8-5 10v6c0 2-1.600 3-3 3H25c-1.400 0-3-1-3-3v-6c-3-2-5-5-5-10z" fill="url(#em-bone)" stroke="#4a3c24" stroke-width="1.500"/>
    <path d="M22 9c3-2.500 6-3.500 10-3.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
    <ellipse cx="25.500" cy="23" rx="4.600" ry="5" fill="#1c1006"/><ellipse cx="38.500" cy="23" rx="4.600" ry="5" fill="#1c1006"/>
    <circle cx="25.500" cy="23.500" r="2" fill="url(#em-ruby)"/><circle cx="38.500" cy="23.500" r="2" fill="url(#em-ruby)"/>
    <path d="M32 28l-2.500 4.500h5z" fill="#2a1a08"/><path d="M25 36h14M28 33.500v6M32 33.500v6M36 33.500v6" stroke="#4a3c24" stroke-width="1.200"/>
    <g class="em-burst" stroke="url(#em-gold)" stroke-width="2.200" stroke-linecap="round"><path d="M32 42v-3M25 44l-3-3M39 44l3-3"/></g>
    ${bony('em-clap-l', false)}${bony('em-clap-r', true)}`,
});

export const emoteMarkup = (id) => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ART[id] ?? ''}</svg>`;
export const EMOTE_DEFS = DEFS;

function ensureDefs(doc) {
  if (!doc?.body || doc.querySelector('svg.em-defs')) return;
  doc.body.insertAdjacentHTML('beforeend', `<svg class="em-defs" aria-hidden="true" focusable="false" width="0" height="0"><defs>${DEFS}</defs></svg>`);
}

export function emoteNode(id, { big = false, doc = globalThis.document } = {}) {
  const emote = findEmote(id);
  ensureDefs(doc);
  const node = doc.createElement('span');
  node.className = `emote-art is-${id}${emote?.text && big ? ' is-badge' : ''}`;
  node.innerHTML = emoteMarkup(id); // 고정 그림뿐
  if (emote?.text && big) {
    const label = doc.createElement('b');
    label.textContent = emote.text;
    node.append(label);
  }
  return node;
}
