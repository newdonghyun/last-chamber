/**
 * ODD ROULETTE - 프로필 아바타 그림 (64×64 SVG). 아바타 · 프레임 목록은 src/engine/profileRules.js, 프레임 모양은 profile.css
 *
 *   paintAvatar(node, id, frameId?)            node(<span class="avatar">) 안에 그 아바타를 그린다 (모르는 id 는 기본 아바타). frameId 를 주면 data-frame 도
 *   avatarNode(id, extra, doc, frameId?)       새 <span class="avatar"> (extra: 'is-sm' | 'is-lg' …)
 *   그라데이션(AVATAR_DEFS)은 문서에 한 번만 심고 url(#av-…) 로 같이 쓴다. 그림은 이 파일의 고정 문자열뿐 — 사용자 입력은 들어가지 않는다.
 */

import { cleanAvatarId, cleanFrameId, avatarName } from '../engine/profileRules.js';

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
  // 해금 · 상점 아바타
  radial('bg-gold', [[0, '#a67a1c'], [0.55, '#3d2a06'], [1, '#0f0a01']]),
  radial('bg-void', [[0, '#3b2a63'], [0.55, '#160f2a'], [1, '#04030a']]),
  linear('gold', [[0, '#fff6c2'], [0.45, '#f2c14e'], [1, '#7a5210']]),
  linear('crimson', [[0, '#ff8a8a'], [0.45, '#d92626'], [1, '#5c0a0d']], 'x1="0" y1="0" x2="0" y2="1"'),
  linear('ghost', [[0, '#e9fdff'], [0.5, '#8fd8e8'], [1, '#2b6577']], 'x1="0" y1="0" x2="0" y2="1"'),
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

  // ── 업적 해금 ──
  // 황금 리볼버 (누적 5승)
  gold_revolver: `${bg('gold')}
    <path d="M30 21h28v8H30z" fill="url(#av-gold)" stroke="#4a340f" stroke-width=".8"/>
    <path d="M52 17.500h5V21h-5z" fill="url(#av-gold)"/>
    <path d="M30 29h22v4.500H34z" fill="url(#av-brass-tube)"/>
    <path d="M12 22l6-5 3 3-2 3h13v14H20l-5 15c-.7 2-2.2 3-4.200 3H7.500c-2 0-3-1.700-2.4-3.600L11 36z" fill="url(#av-gold)" stroke="#4a340f" stroke-width="1"/>
    <rect x="17" y="21" width="15" height="14" rx="3.500" fill="url(#av-brass)" stroke="#4a340f" stroke-width="1"/>
    <path d="M18 25.500h13M18 30.500h13" stroke="#4a340f" stroke-width="1"/>
    <path d="M28 36q1 9 9 7 4-1 3-8" fill="none" stroke="url(#av-gold)" stroke-width="2.4"/>
    <path d="M33 36q2 3 0 6" fill="none" stroke="#fff2c0" stroke-width="1.4"/>
    <path d="M47 41l1.6 4.4 4.4 1.6-4.4 1.6L47 53l-1.6-4.4L41 47l4.4-1.600zM14 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#fff9de"/>
    <path d="M32 23h25" stroke="#fff" stroke-opacity=".7" stroke-width="1.200"/>`,

  // 사신의 낫 (누적 15승)
  reaper: `${bg('void')}
    <path d="M47 8L22 62" stroke="url(#av-leaf)" stroke-width="3.600" stroke-linecap="round"/>
    <path d="M48 7C33 1 15 6 6 22c11-8 25-9 37-3z" fill="url(#av-steel)" stroke="#e7edf7" stroke-width=".9"/>
    <path d="M42 12.500C30 9 19 11 11 18" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.100"/>
    <path d="M17 64c0-12 3-17 6-21-2-14 4-24 13-24s17 10 14 25c4 4 8 10 8 20z" fill="url(#av-feather)" stroke="#7a68b8" stroke-opacity=".55" stroke-width=".9"/>
    <path d="M27 37c0-7 4-11 9.500-11S46 30 45.500 37c-.4 6-4 11-9 11s-9.500-5-9.5-11z" fill="#050308"/>
    <ellipse cx="32.500" cy="36" rx="2" ry="1.500" fill="#ff4d4d"/><ellipse cx="40.500" cy="36" rx="2" ry="1.5" fill="#ff4d4d"/>
    <circle cx="27" cy="52" r="3.4" fill="url(#av-bone)"/>`,

  // 블러드 크라운 (승률 60%)
  blood_crown: `${bg('blood')}
    <path d="M10 22l11 10 11-18 11 18 11-10-5 26H15z" fill="url(#av-gold)" stroke="#4a340f" stroke-width="1.200" stroke-linejoin="round"/>
    <circle cx="10" cy="21" r="3.400" fill="url(#av-live)"/><circle cx="32" cy="13" r="3.8" fill="url(#av-live)"/><circle cx="54" cy="21" r="3.4" fill="url(#av-live)"/>
    <path d="M15 42h34v8c0 1.500-1.200 2.500-2.500 2.500h-29c-1.300 0-2.5-1-2.500-2.500z" fill="url(#av-brass)"/>
    <path d="M32 31l5 7-5 7-5-7z" fill="url(#av-crimson)" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/>
    <circle cx="21" cy="47.500" r="2.4" fill="url(#av-live)"/><circle cx="43" cy="47.500" r="2.4" fill="url(#av-live)"/>
    <path d="M19 52.500v4.500a2 2 0 0 0 4 0v-4.500M30 52.500V60a2.200 2.200 0 0 0 4.400 0v-7.500M42 52.500v3a1.800 1.800 0 0 0 3.6 0v-3" fill="url(#av-crimson)"/>`,

  // 광대 가면 (누적 10판)
  joker: `${bg('plum')}
    <path d="M18 32C12 24 6 24 4 30c2-14 14-18 22-9 0-10 4-16 8-18 6 4 8 10 7 18 8-9 18-5 19 9-3-6-9-6-14 2z" fill="url(#av-crimson)" stroke="#2a0408" stroke-width=".9"/>
    <path d="M26 21c0-10 4-16 8-18-2 8 0 16 7 18z" fill="url(#av-gold)"/>
    <circle cx="4.500" cy="31.500" r="3" fill="url(#av-gold)"/><circle cx="34" cy="3.500" r="2.800" fill="url(#av-gold)"/><circle cx="59.500" cy="31.500" r="3" fill="url(#av-gold)"/>
    <path d="M17 33c0-6 6.5-9 15-9s15 3 15 9c0 14-7 25-15 25s-15-11-15-25z" fill="url(#av-porcelain)"/>
    <path d="M24 31l3 5-3 5-3-5zM40 31l3 5-3 5-3-5z" fill="#16091c"/>
    <circle cx="32" cy="42" r="3" fill="url(#av-live)"/>
    <path d="M22 46c4 9 16 9 20 0-6 3.500-14 3.5-20 0z" fill="#8a1216"/>
    <path d="M24 47.500c5 2.5 11 2.5 16 0" fill="none" stroke="#fff" stroke-width="1.200"/>`,

  // ── 상점 ──
  // 황동 탄피 (밑면): 뇌관이 박힌 약실 하나
  poker_chip: `${bg('amber')}
    <circle cx="32" cy="32" r="25" fill="url(#av-brass)" stroke="#2a1a05" stroke-width="1.2"/>
    <circle cx="32" cy="32" r="21" fill="none" stroke="#2a1a05" stroke-opacity=".55" stroke-width="1.4"/>
    <circle cx="32" cy="32" r="17.500" fill="url(#av-brass)" stroke="#fff3c4" stroke-opacity=".7" stroke-width=".8"/>
    <circle cx="32" cy="32" r="9" fill="url(#av-crimson)" stroke="#2a0408" stroke-width="1.2"/>
    <circle cx="32" cy="32" r="3.200" fill="#2a0408" opacity=".55"/>
    <path d="M14 22a21 21 0 0 1 14-9" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.200" stroke-linecap="round"/>
    <g fill="#2a1a05" opacity=".7"><circle cx="32" cy="9.500" r="1.200"/><circle cx="32" cy="54.500" r="1.200"/><circle cx="9.500" cy="32" r="1.200"/><circle cx="54.500" cy="32" r="1.200"/></g>`,

  // 블랙 위도우: 은실 거미줄 위의 윤기 나는 거미
  widow: `${bg('rose')}
    <circle cx="32" cy="36" r="26" fill="url(#av-ember)" opacity=".35"/>
    <g stroke="#ffe3ea" stroke-opacity=".45" stroke-width=".6" fill="none">
      <path d="M32 0v64M0 32h64M9 9l46 46M55 9L9 55M32 32L50 0M32 32L14 0M32 32L64 50M32 32L0 14"/>
      <path d="M32 22q3.500 2 7 3 1 3.500 3 7-2 3.500-3 7-3.500 1-7 3-3.500-2-7-3-1-3.500-3-7 2-3.500 3-7 3.500-1 7-3zM32 13q7 4 13.500 5.500 2 7 5.5 13.500-3.500 7-5.500 13.500Q39 47.500 32 51q-7-3.500-13.5-5.500-2-6.500-5.500-13.500 3.5-6.500 5.500-13.5Q25 17 32 13zM32 3q10.500 5.500 20 9 3.500 10 9 20-5.500 10-9 20-10 3.500-20 9-10-5.500-20-9-3.500-10-9-20 5.500-10 9-20Q22 8.500 32 3z"/>
    </g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M27 30L16 23 12 10M26 35L12 31 4 22M26 40L13 45 9 57M29 44L22 54 24 63M37 30l11-7 4-13M38 35l14-4 8-9M38 40l13 5 4 12M35 44l7 10-2 9" stroke="#050204" stroke-width="3.600"/>
      <path d="M26.500 29.500L16.500 22.500 12.500 11M25.500 34.500L12 30.500 5 22.500M37.500 29.500l10-7 4-11.500M38.500 34.500L52 30.500l7-8" stroke="#ff8aa0" stroke-width=".8" stroke-opacity=".75"/>
    </g>
    <circle cx="32" cy="27.500" r="7" fill="url(#av-fur)" stroke="#ff6b81" stroke-opacity=".6" stroke-width=".7"/>
    <ellipse cx="32" cy="43" rx="12.500" ry="14" fill="url(#av-fur)" stroke="url(#av-brass)" stroke-width="1.100"/>
    <ellipse cx="27" cy="37" rx="3.200" ry="6" transform="rotate(24 27 37)" fill="#fff" opacity=".28"/>
    <path d="M26 35h12l-6 8 6 9H26l6-9z" fill="url(#av-live)" stroke="url(#av-brass)" stroke-width=".9"/>
    <g fill="#ff2a3c"><circle cx="29" cy="26" r="1.700"/><circle cx="35" cy="26" r="1.700"/><circle cx="31" cy="22.500" r=".8"/><circle cx="33" cy="22.500" r=".8"/></g>
    <circle cx="28.600" cy="25.500" r=".5" fill="#fff"/><circle cx="34.600" cy="25.500" r=".5" fill="#fff"/>
    <path d="M29.500 31.500l-1 3.500M34.500 31.500l1 3.5" stroke="#d9c7a0" stroke-width="1.100" stroke-linecap="round"/>`,

  // 팬텀 딜러: 모자 그늘에 눈만 빛나는 유령 딜러와 흩날리는 카드
  phantom: `${bg('slate')}
    <circle cx="32" cy="30" r="27" fill="url(#av-ghost)" opacity=".22"/>
    <path d="M12 64c-1-9 4-13 8-15-5-5-7-11-7-18 0-12 8.500-20 19-20s19 8 19 20c0 7-2 13-7 18 4 2 9 6 8 15-4-5-7 0-10 1s-5-6-10-3-8 5-10 2-6-4-10 0z" fill="url(#av-ghost)" opacity=".92"/>
    <path d="M17 33c0-6 4-9 15-9s15 3 15 9c-1 9-7 17-15 17s-14-8-15-17z" fill="#061217" opacity=".85"/>
    <ellipse cx="25.500" cy="33.500" rx="6" ry="4" fill="url(#av-ghost)" opacity=".5"/><ellipse cx="38.500" cy="33.500" rx="6" ry="4" fill="url(#av-ghost)" opacity=".5"/>
    <path d="M21 33c3-3 8-2.500 9.500 1.500-3.500 2-7.500 1.500-9.500-1.500zM43 33c-3-3-8-2.500-9.500 1.5 3.500 2 7.500 1.5 9.500-1.500z" fill="#d9ffff"/>
    <circle cx="26.500" cy="33.600" r="1.200" fill="#0a5a6a"/><circle cx="37.500" cy="33.600" r="1.2" fill="#0a5a6a"/>
    <path d="M25 43l3 1.5 2-1.500 2 2 2-2 2 1.5 3-1.500" fill="none" stroke="#bffcff" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18 23c-1.500-10 3.5-17 14-17s15.5 7 14 17c-8 2.500-20 2.5-28 0z" fill="#0b0e15"/>
    <path d="M22 9c3-2.500 7-3 10-2.500" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.200" stroke-linecap="round"/>
    <path d="M6 24c9-4.500 43-4.500 52 0 1.200.8.5 2.2-1 2.5-12 2-38 2-50 0-1.500-.3-2.2-1.700-1-2.500z" fill="#05070c"/>
    <path d="M8 25.500c10 2 38 2 48 0" fill="none" stroke="#8fe8f4" stroke-opacity=".7" stroke-width=".7"/>
    <path d="M18.300 19.500c7.500 2.2 19.900 2.2 27.400 0l.3 3.700c-8 2.300-20 2.3-28 0z" fill="url(#av-brass)"/>
    <path d="M32 19.500l2 2.2-2 2.200-2-2.200z" fill="url(#av-live)"/>
    <g transform="rotate(17 50 49)"><rect x="44" y="41" width="12" height="16.500" rx="2" fill="url(#av-paper)" stroke="url(#av-brass)" stroke-width=".8"/><path d="M50 45l3 4.2-3 4.200-3-4.200z" fill="#8a1216"/></g>
    <g transform="rotate(-24 12 47)"><rect x="7" y="40" width="10" height="14" rx="1.700" fill="url(#av-paper)" stroke="url(#av-brass)" stroke-width=".8"/><path d="M12 43.500c1.800 2.2 3.500 3.2 3.500 5a1.800 1.8 0 0 1-3 1.3l.7 1.700h-2.400l.7-1.700a1.800 1.800 0 0 1-3-1.300c0-1.800 1.700-2.8 3.500-5z" fill="#15110d"/></g>`,

  // 황금 해골: 금관을 쓴 순금 해골 · 루비 눈 · 후광
  gold_skull: `${bg('void')}
    <circle cx="32" cy="32" r="29" fill="url(#av-ember)" opacity=".55"/>
    <g stroke="url(#av-gold)" stroke-width="1.300" stroke-linecap="round" opacity=".75"><path d="M32 1v6M13 6l4 5M51 6l-4 5M2 22l7 3M62 22l-7 3M2 45l7-3M62 45l-7-3M12 60l4-5M52 60l-4-5"/></g>
    <path d="M13 32c0-12.500 8-19.500 19-19.5S51 19.500 51 32c0 6.500-2.200 10.500-6.200 13l-.8 8c-.2 3-2 5-5 5H25c-3 0-4.800-2-5-5l-.8-8C15.200 42.500 13 38.500 13 32z" fill="url(#av-gold)" stroke="#3a2404" stroke-width="1.300"/>
    <path d="M17 29c1-8 7-12.500 15-12.5" fill="none" stroke="#fffbe0" stroke-width="2.200" stroke-linecap="round" opacity=".85"/>
    <path d="M16 38c2 3 4 3.500 7 3M48 38c-2 3-4 3.500-7 3M20 45c3 0 4 2 4 4M44 45c-3 0-4 2-4 4" fill="none" stroke="#7a5210" stroke-width="1.100" stroke-linecap="round"/>
    <path d="M17 31c1.500-4 6-5.500 10.500-3.500 3 1.4 3 6 0 9s-8 2.500-10 0c-1.200-1.600-1-3.600-.5-5.500zM47 31c-1.500-4-6-5.500-10.500-3.500-3 1.4-3 6 0 9s8 2.5 10 0c1.2-1.6 1-3.6.5-5.5z" fill="#140a01" stroke="#7a5210" stroke-width="1"/>
    <path d="M22.800 29l3.200 3.8-3.200 3.800-3.200-3.800zM41.200 29l3.200 3.800-3.200 3.800-3.2-3.8z" fill="url(#av-live)" stroke="#fff1c8" stroke-width=".6"/>
    <circle cx="22" cy="31.500" r=".8" fill="#fff"/><circle cx="40.400" cy="31.500" r=".8" fill="#fff"/>
    <path d="M32 37.500l-3.200 6.2 3.2 1 3.200-1z" fill="#2a1a02"/>
    <path d="M23 49.500h18M25.500 47v7.500M29.500 47.500v8M34.5 47.500v8M38.500 47v7.500" stroke="#5e3f0a" stroke-width="1.300" fill="none" stroke-linecap="round"/>
    <path d="M19 19l1-12 6 6.500L32 3l6 10.500L44 7l1 12c-8-3-18-3-26 0z" fill="url(#av-gold)" stroke="#3a2404" stroke-width="1.100" stroke-linejoin="round"/>
    <circle cx="32" cy="14" r="2.600" fill="url(#av-live)" stroke="#fff1c8" stroke-width=".6"/><circle cx="23.500" cy="15.500" r="1.400" fill="url(#av-live)"/><circle cx="40.500" cy="15.500" r="1.400" fill="url(#av-live)"/>
    <circle cx="20" cy="6.500" r="1.500" fill="#fff3c4"/><circle cx="32" cy="3" r="1.700" fill="#fff3c4"/><circle cx="44" cy="6.500" r="1.500" fill="#fff3c4"/>`,
});

export const avatarMarkup = (id) => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ART[cleanAvatarId(id)]}</svg>`;

/** 그라데이션 모음을 문서에 한 번만 (display: none 이면 url(#…) 가 그려지지 않아 크기만 0 으로 — profile.css .av-defs) */
export function ensureAvatarDefs(doc = globalThis.document) {
  if (!doc?.body || doc.querySelector('svg.av-defs')) return;
  doc.body.insertAdjacentHTML('beforeend', `<svg class="av-defs" aria-hidden="true" focusable="false" width="0" height="0"><defs>${AVATAR_DEFS}</defs></svg>`);
}

export function paintAvatar(node, id, frameId) {
  if (!node) return node;
  ensureAvatarDefs(node.ownerDocument);
  if (frameId !== undefined) node.dataset.frame = cleanFrameId(frameId);
  const next = cleanAvatarId(id);
  if (node.dataset.avatar === next) return node; // 같은 그림이면 다시 그리지 않는다
  node.dataset.avatar = next;
  node.innerHTML = avatarMarkup(next);
  return node;
}

export function avatarNode(id, extra = '', doc = globalThis.document, frameId) {
  const node = doc.createElement('span');
  node.className = extra ? `avatar ${extra}` : 'avatar';
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', `${avatarName(id)} 아바타`);
  return paintAvatar(node, id, frameId);
}
