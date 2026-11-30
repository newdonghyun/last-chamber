/**
 * ODD ROULETTE - 프로필 아바타 그림 (64×64 SVG). 아바타 목록 · 이름은 src/engine/profileRules.js
 *
 *   paintAvatar(node, id)   node(<span class="avatar">) 안에 그 아바타를 그린다 (모르는 id 는 기본 아바타)
 *   avatarNode(id, extra)   새 <span class="avatar"> (extra: 'is-sm' | 'is-lg' …)
 *   그라데이션(AVATAR_DEFS)은 문서에 한 번만 심고 url(#av-…) 로 같이 쓴다. 그림은 이 파일의 고정 문자열뿐 — 사용자 입력은 들어가지 않는다.
 */

import { cleanAvatarId, avatarName } from '../engine/profileRules.js';

const stops = (list) => list.map(([offset, color, opacity]) => `<stop offset="${offset}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`).join('');
const radial = (id, list, attrs = 'cx=".5" cy=".32" r=".75"') => `<radialGradient id="av-${id}" ${attrs}>${stops(list)}</radialGradient>`;
const linear = (id, list, attrs = 'x1="0" y1="0" x2="1" y2="1"') => `<linearGradient id="av-${id}" ${attrs}>${stops(list)}</linearGradient>`;

export const AVATAR_DEFS = [
  // 배경 (아바타마다 색이 달라 작게 보여도 구분된다)
  radial('bg-amber', [[0, '#8a5a1e'], [0.55, '#35220e'], [1, '#0d0905']]),
  radial('bg-blood', [[0, '#8e1b20'], [0.55, '#3a0a0d'], [1, '#0e0304']]),
  radial('bg-slate', [[0, '#41556e'], [0.55, '#1b2431'], [1, '#07090d']]),
  radial('bg-plum', [[0, '#5e2f74'], [0.55, '#26132f'], [1, '#0a050d']]),
  radial('bg-night', [[0, '#27406b'], [0.6, '#101a2e'], [1, '#05070d']]),
  radial('bg-felt', [[0, '#1f7a4c'], [0.55, '#0c3523'], [1, '#03100a']]),
  radial('bg-smoke', [[0, '#6b5344'], [0.55, '#2b201a'], [1, '#0b0807']]),
  radial('bg-olive', [[0, '#6d7437'], [0.55, '#2a2f17'], [1, '#0a0c05']]),
  radial('bg-rose', [[0, '#a32b4a'], [0.55, '#45101f'], [1, '#12040a']]),
  radial('bg-teal', [[0, '#1d7077'], [0.55, '#0c2f33'], [1, '#030d0f']]),
  // 재질
  linear('brass', [[0, '#fff0bd'], [0.45, '#c9a35b'], [1, '#5e4416']]),
  linear('brass-tube', [[0, '#5e4416'], [0.3, '#f6dd96'], [0.55, '#c9a35b'], [1, '#4a340f']], 'x1="0" y1="0" x2="1" y2="0"'),
  linear('copper', [[0, '#ffc9a0'], [0.5, '#b9683a'], [1, '#5a2c12']], 'x1="0" y1="0" x2="1" y2="0"'),
  radial('steel', [[0, '#9aa5b6'], [0.45, '#454d5a'], [1, '#121419']], 'cx=".36" cy=".3" r=".8"'),
  radial('bone', [[0, '#fbf5e4'], [0.6, '#d3c7ab'], [1, '#8b7f66']], 'cx=".45" cy=".3" r=".8"'),
  radial('live', [[0, '#ffd8d8'], [0.45, '#ff4d4d'], [1, '#7c0f12']], 'cx=".4" cy=".35" r=".7"'),
  linear('paper', [[0, '#fffaf0'], [1, '#cfc3a5']]),
  linear('porcelain', [[0, '#fdf8f0'], [0.55, '#d9cdbd'], [1, '#8e8173']]),
  linear('feather', [[0, '#3d4150'], [0.5, '#171922'], [1, '#05060a']]),
  radial('moon', [[0, '#fff9e6'], [0.7, '#e8d9a8'], [1, '#b49a5c']]),
  linear('leaf', [[0, '#a8693a'], [0.5, '#6e3d1e'], [1, '#331a0a']], 'x1="0" y1="0" x2="0" y2="1"'),
  radial('ember', [[0, '#fff2b0'], [0.4, '#ff8a2a'], [1, '#c01d0a', 0]], 'cx=".5" cy=".5" r=".5"'),
  linear('rubber', [[0, '#53594a'], [0.5, '#2c3026'], [1, '#12140f']]),
  radial('lens', [[0, '#d8fff1'], [0.35, '#4fae8f'], [1, '#07251d']], 'cx=".35" cy=".3" r=".8"'),
  linear('fur', [[0, '#2f3036'], [0.5, '#15161a'], [1, '#050506']]),
  radial('eye-gold', [[0, '#fff6a8'], [0.5, '#ffc62e'], [1, '#a86a00']], 'cx=".5" cy=".4" r=".6"'),
].join('');

const bg = (name) => `<rect width="64" height="64" fill="url(#av-bg-${name})"/>`;

const ART = Object.freeze({
  // 실탄 한 발이 든 실린더
  revolver: `${bg('amber')}
    <circle cx="32" cy="32" r="24" fill="url(#av-steel)" stroke="url(#av-brass)" stroke-width="2.4"/>
    <g fill="#07080a" stroke="#8d96a5" stroke-width="1">
      <circle cx="32" cy="18.5" r="5.8"/><circle cx="43.7" cy="25.2" r="5.8"/><circle cx="43.7" cy="38.8" r="5.8"/>
      <circle cx="32" cy="45.5" r="5.8"/><circle cx="20.3" cy="38.8" r="5.8"/><circle cx="20.3" cy="25.2" r="5.8"/>
    </g>
    <circle cx="32" cy="18.5" r="4" fill="url(#av-live)"/>
    <circle cx="32" cy="32" r="4.8" fill="url(#av-brass)"/><circle cx="32" cy="32" r="1.7" fill="#1b1409"/>
    <path d="M13.5 23.5A21 21 0 0 1 24 12.5" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>`,

  // 중절모를 쓴 해골 딜러
  skull: `${bg('blood')}
    <path d="M17.5 33c0-9.5 6.3-15 14.5-15s14.500 5.5 14.5 15c0 5-1.8 8.2-5 10.2V50c0 2-1.600 3.200-3.200 3.200H25.700c-1.600 0-3.200-1.200-3.200-3.200v-6.800c-3.200-2-5-5.2-5-10.2z" fill="url(#av-bone)"/>
    <ellipse cx="25.5" cy="34.5" rx="4.4" ry="4.8" fill="#160709"/><ellipse cx="38.5" cy="34.5" rx="4.4" ry="4.8" fill="#160709"/>
    <circle cx="26.2" cy="35" r="1.4" fill="#ff4d4d"/><circle cx="37.8" cy="35" r="1.4" fill="#ff4d4d"/>
    <path d="M32 39.5l-2.4 4.3h4.8z" fill="#160709"/>
    <path d="M26 47.5h12M28.7 45.8v4M32 45.8v4M35.3 45.8v4" stroke="#4a382c" stroke-width="1.1" fill="none"/>
    <path d="M19 24.5c-.9-8.800 3.200-14.500 13-14.500s13.9 5.7 13 14.5c-7.600 1.700-18.400 1.700-26 0z" fill="#17171d"/>
    <path d="M19.2 21c7.600 1.900 18 1.900 25.6 0l.2 3.500c-7.600 1.900-18.400 1.900-26 0z" fill="#8a1216"/>
    <path d="M8.5 25.500c7-3.800 40-3.8 47 0 1 .700.400 2-1.100 2.300-10 1.600-34.800 1.600-44.800 0-1.500-.3-2.100-1.6-1.100-2.300z" fill="#0a0a0e"/>
    <path d="M12 25.6c8-2.600 32-2.6 40 0" fill="none" stroke="#e7b36a" stroke-opacity=".5" stroke-width=".8"/>`,

  // 세워 둔 탄피와 탄두
  casing: `${bg('slate')}
    <g transform="rotate(-17 22 38)" opacity=".8">
      <rect x="16.5" y="21" width="11" height="31" rx="1.500" fill="url(#av-brass-tube)"/>
      <rect x="15" y="50" width="14" height="4.5" rx="1" fill="url(#av-brass-tube)"/>
      <ellipse cx="22" cy="21" rx="5.5" ry="1.8" fill="#241a08"/>
    </g>
    <path d="M31 25c0-9.5 4.500-16.5 7-17.500 2.500 1 7 8 7 17.500z" fill="url(#av-copper)"/>
    <rect x="30.5" y="25" width="15" height="28" rx="1.2" fill="url(#av-brass-tube)"/>
    <rect x="30.5" y="46" width="15" height="2.6" fill="#4a340f"/>
    <rect x="29" y="52.5" width="18" height="5" rx="1.4" fill="url(#av-brass-tube)"/>
    <path d="M30.5 27.5h15" stroke="#4a340f" stroke-width="1"/>
    <path d="M34.5 29v15" stroke="#fff7d8" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>`,

  // 가면무도회의 흰 가면
  mask: `${bg('plum')}
    <path d="M43 24C45 14 51 8 59 5c0 9-5 17-12 21z" fill="#a1234a"/>
    <path d="M44.5 24.5C48 17 53 11 58 6.500" fill="none" stroke="#ffb3c4" stroke-opacity=".7" stroke-width="1"/>
    <path d="M7 28c6.500-7.500 16.500-8.500 25-3.2C40.500 19.5 50.5 20.500 57 28c0 11.500-7 20-14.500 20-5.200 0-7.200-6.500-10.500-6.500S26.700 48 21.5 48C14 48 7 39.500 7 28z" fill="url(#av-porcelain)" stroke="url(#av-brass)" stroke-width="2"/>
    <path d="M15 33c3.200-4.8 10.200-4.800 13.500 0-3.300 4-10.300 4-13.5 0zM35.500 33c3.300-4.8 10.300-4.800 13.500 0-3.200 4-10.200 4-13.5 0z" fill="#120a16"/>
    <path d="M32 26.500l2.600 4.200-2.600 4.2-2.6-4.2z" fill="url(#av-brass)"/>
    <path d="M13 28.5c4.500-4 11-4.500 15.500-1.5M51 28.500c-4.500-4-11-4.500-15.5-1.500M16 40c3 3 7 3.500 10 1M48 40c-3 3-7 3.5-10 1" fill="none" stroke="#b8934c" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M8 30c-3 3-4 9-2 15M56 30c3 3 4 9 2 15" fill="none" stroke="#7a1a38" stroke-width="1.6" stroke-linecap="round"/>`,

  // 달 앞의 까마귀
  raven: `${bg('night')}
    <circle cx="41" cy="23" r="16" fill="url(#av-moon)"/>
    <circle cx="46" cy="18" r="2.6" fill="#b49a5c" opacity=".5"/><circle cx="38" cy="14" r="1.5" fill="#b49a5c" opacity=".45"/>
    <path d="M6 64c1-19 8-32 19-37.5 8-4 16.500-2 20 4.500L61 38l-14 3.2c0 3-1.2 5.300-3.4 7C47 53.500 48.500 58 48.5 64z" fill="url(#av-feather)"/>
    <path d="M45 32.500L61 38l-14 3.200c-2.300-2.2-3-5.7-2-8.7z" fill="#2a2d38"/>
    <path d="M46 36.800L59 38" stroke="#6d7385" stroke-width=".9"/>
    <circle cx="37" cy="34" r="3" fill="#0a0b10" stroke="#8b93a8" stroke-width=".8"/>
    <circle cx="37.3" cy="33.7" r="1.5" fill="#ff4d4d"/>
    <path d="M14 52c5-1 10-5 12-10M17 60c7-2 13-7 15-14M27 63c5-2 9-6 11-12" fill="none" stroke="#6d7385" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>`,

  // 총알 구멍이 난 스페이드 에이스
  ace: `${bg('felt')}
    <g transform="rotate(-9 32 32)">
      <rect x="15.5" y="7.500" width="33" height="49" rx="4.5" fill="url(#av-paper)" stroke="#6c4f1f" stroke-width="1.2"/>
      <path d="M19 21.500l3.6-10h2l3.600 10h-2.2l-.7-2.2h-3.4l-.7 2.200zm3.5-4h2.2l-1.100-3.500z" fill="#15110d"/>
      <path d="M32 21c4.600 5.600 11.500 8.800 11.500 14.800a6 6 0 0 1-9.700 4.700c.2 3 1.400 5.5 3 7.5h-9.600c1.600-2 2.800-4.500 3-7.500a6 6 0 0 1-9.7-4.7c0-6 6.900-9.2 11.5-14.800z" fill="#15110d"/>
      <circle cx="41.500" cy="16" r="3.4" fill="#0a0806"/>
      <path d="M41.500 12.600l.8-3M45 16l3-.6M43.800 19l2 2.4M38.2 15l-2.800-1.2" stroke="#4b3f30" stroke-width=".8" stroke-linecap="round"/>
      <circle cx="41.500" cy="16" r="4.6" fill="none" stroke="#8a7a60" stroke-width=".7"/>
    </g>`,

  // 연기를 피우는 시가
  cigar: `${bg('smoke')}
    <path d="M47 27c-6-5 5-8 0-14-3-3.600-1-7 2-9M53 30c-3-4 6-6 3-12M40 29c-5-3 1-8-4-12" fill="none" stroke="#eee6da" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
    <g transform="rotate(-19 32 41)">
      <rect x="6" y="35.5" width="43" height="12" rx="6" fill="url(#av-leaf)"/>
      <path d="M12 36.500c3 3 3 7 0 10M27 35.5c4 4 4 8 0 12M36 35.500c4 4 4 8 0 12" fill="none" stroke="#2a1507" stroke-opacity=".6" stroke-width=".9"/>
      <rect x="15" y="35.500" width="9" height="12" fill="url(#av-brass)"/>
      <rect x="18" y="35.5" width="3" height="12" fill="#8a1216"/>
      <rect x="46" y="36" width="9.5" height="11" rx="2.500" fill="#a9a6a0"/>
      <path d="M49 37.500l2 3-2 3.5 2 2" fill="none" stroke="#6c6963" stroke-width=".8"/>
      <rect x="45" y="36" width="2.6" height="11" fill="#ff7a1f"/>
    </g>
    <circle cx="48" cy="35" r="8" fill="url(#av-ember)" opacity=".75"/>`,

  // 방독면
  gasmask: `${bg('olive')}
    <path d="M12.5 30c0-13 8.700-21.500 19.500-21.5S51.500 17 51.500 30c0 8.500-3 14.5-7.500 18.800L39.500 56h-15L20 48.800C15.500 44.500 12.500 38.500 12.500 30z" fill="url(#av-rubber)" stroke="#0b0d08" stroke-width="1.200"/>
    <path d="M32 9v15M14 24l8 3M50 24l-8 3" stroke="#0b0d08" stroke-width="1.6" fill="none"/>
    <circle cx="23.5" cy="30" r="7.6" fill="url(#av-lens)" stroke="url(#av-brass)" stroke-width="2"/>
    <circle cx="40.5" cy="30" r="7.6" fill="url(#av-lens)" stroke="url(#av-brass)" stroke-width="2"/>
    <path d="M19 28c.8-2.5 2.8-4 5.200-4.200M36 28c.8-2.5 2.8-4 5.2-4.2" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.400" stroke-linecap="round"/>
    <path d="M25 38.500h14l2.5 8-5 8h-9l-5-8z" fill="#20231a" stroke="#0b0d08" stroke-width="1"/>
    <circle cx="32" cy="49" r="9" fill="url(#av-steel)" stroke="#0b0d08" stroke-width="1.4"/>
    <path d="M26.5 46h11M25.500 49h13M26.500 52h11" stroke="#14161b" stroke-width="1.5" stroke-linecap="round"/>`,

  // 주사위 두 개
  dice: `${bg('rose')}
    <g transform="rotate(14 43 23)">
      <rect x="32.500" y="12.500" width="21" height="21" rx="4.5" fill="url(#av-live)" stroke="#4d070a" stroke-width="1"/>
      <g fill="#fff2ee"><circle cx="38" cy="18" r="2.1"/><circle cx="43" cy="23" r="2.1"/><circle cx="48" cy="28" r="2.1"/></g>
    </g>
    <g transform="rotate(-13 24 40)">
      <rect x="10" y="26" width="28" height="28" rx="6" fill="url(#av-paper)" stroke="#6b5f48" stroke-width="1.2"/>
      <g fill="#15110d"><circle cx="17" cy="33" r="2.6"/><circle cx="31" cy="33" r="2.6"/><circle cx="24" cy="40" r="2.6"/><circle cx="17" cy="47" r="2.6"/><circle cx="31" cy="47" r="2.6"/></g>
    </g>`,

  // 검은 고양이
  cat: `${bg('teal')}
    <path d="M12.5 23.500L15 7l12 9c3.2-.8 6.800-.8 10 0l12-9 2.5 16.500c2.200 3.500 3.500 7.5 3.500 11.800C55 47.500 44.700 56 32 56S9 47.5 9 35.300c0-4.300 1.300-8.300 3.5-11.800z" fill="url(#av-fur)" stroke="#6fb3ba" stroke-opacity=".45" stroke-width=".9"/>
    <path d="M17 12.500l1.200 9.500 6.600-3.6zM47 12.500l-1.2 9.5-6.600-3.600z" fill="#5c2c3a"/>
    <path d="M16 33c3.400-5.200 10-5.200 13 0-3.4 3.8-9.6 3.8-13 0zM35 33c3-5.2 9.600-5.200 13 0-3.400 3.800-9.6 3.800-13 0z" fill="url(#av-eye-gold)"/>
    <ellipse cx="22.5" cy="32.6" rx="1.2" ry="3.2" fill="#0a0a0a"/><ellipse cx="41.500" cy="32.6" rx="1.2" ry="3.2" fill="#0a0a0a"/>
    <path d="M29.5 40h5L32 43z" fill="#b55a6c"/>
    <path d="M32 43c0 3-2.500 4-4.5 3M32 43c0 3 2.5 4 4.500 3" fill="none" stroke="#8a8d96" stroke-width=".9" stroke-linecap="round"/>
    <path d="M24 42L8 40M24 44.500L9 47M40 42l16-2M40 44.500L55 47" stroke="#cfd4dc" stroke-opacity=".6" stroke-width=".7" stroke-linecap="round"/>
    <path d="M18 51c8 4.500 20 4.5 28 0" fill="none" stroke="#8a1216" stroke-width="3" stroke-linecap="round"/>
    <path d="M30 53.500h4v6.500c0 1.6-4 1.6-4 0z" fill="url(#av-brass-tube)"/>`,
});

export const avatarMarkup = (id) => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ART[cleanAvatarId(id)]}</svg>`;

/** 그라데이션 모음을 문서에 한 번만 (display: none 이면 url(#…) 가 그려지지 않아 크기만 0 으로 — profile.css .av-defs) */
export function ensureAvatarDefs(doc = globalThis.document) {
  if (!doc?.body || doc.querySelector('svg.av-defs')) return;
  doc.body.insertAdjacentHTML('beforeend', `<svg class="av-defs" aria-hidden="true" focusable="false" width="0" height="0"><defs>${AVATAR_DEFS}</defs></svg>`);
}

export function paintAvatar(node, id) {
  if (!node) return node;
  ensureAvatarDefs(node.ownerDocument);
  const next = cleanAvatarId(id);
  if (node.dataset.avatar === next) return node; // 같은 그림이면 다시 그리지 않는다
  node.dataset.avatar = next;
  node.innerHTML = avatarMarkup(next);
  return node;
}

export function avatarNode(id, extra = '', doc = globalThis.document) {
  const node = doc.createElement('span');
  node.className = extra ? `avatar ${extra}` : 'avatar';
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', `${avatarName(id)} 아바타`);
  return paintAvatar(node, id);
}
