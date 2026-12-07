/**
 * ODD ROULETTE - 킬 연출(피니시 이펙트)의 화면: 결정타 순간 화면 전체에 FINISHER_MS 동안 터졌다가 사라진다.
 *   · 전체 화면을 덮는 색 · 번쩍임은 finishers.css (투명도 · 이동만 — 합성기가 처리), 입자 · 빛 · 핏방울은 캔버스 한 장 (finisherScenes.js)
 *   · 누르는 것을 막지 않는다 (pointer-events: none) · 레이아웃에 끼어들지 않는다 (고정 층. popover 를 지원하면 맨 위 층 — 상점 창 위에서도 미리보기)
 *   · filter · backdrop-filter 를 쓰지 않는다 (모바일 WebView 깜빡임 방지) · 화면 번쩍임은 한 번
 *   · 캔버스는 화면 크기에 맞추되 총 화소를 제한한다 — 큰 화면 · 고해상도 폰에서도 프레임이 밀리지 않게
 *   · 모션 줄이기: 흔들림 · 입자 · 번쩍임 없이 색을 덮었다 걷는다
 *   const finisher = createFinisherPlayer({ reducedMotion });
 *   await finisher.play('finisher_blood_moon', { shake: appElement });
 */
import { createScene, reaperHalves, SCENE_SCALE_CAP } from './finisherScenes.js';

export const FINISHER_MS = 1300;
const MAX_PIXELS = 1_400_000; // 캔버스의 총 화소 상한 (1440×900 = 130만)
const MAX_SCALE = 2;

const LOOKS = Object.freeze({
  default: { slug: 'standard' },
  finisher_blood_moon: { slug: 'blood-moon' },
  finisher_gold_rush: { slug: 'gold-rush' },
  finisher_reaper_scythe: { slug: 'reaper', shakes: true },
  finisher_thunder: { slug: 'thunder', shakes: 'now' }, // 번개가 떨어지는 순간 바로 흔든다
  finisher_white_xmas: { slug: 'white-xmas' },
});

// 같은 연출은 늘 같은 모양 (난수 씨앗 고정)
const seeded = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const n1 = (v) => Math.round(v * 10) / 10;
const each = (count, make) => Array.from({ length: count }, (_, i) => make(i)).join('');

// ───────── 상점 칸의 정지 그림에 쓰는 조각 ─────────
/** 핏자국 하나: 일그러진 덩어리 + 튄 방울 + 뻗친 줄기 + 흘러내림 */
function splat(seed) {
  const r = seeded(seed);
  const points = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    const d = i % 2 ? 24 + r() * 9 : 33 + r() * 24;
    return [n1(Math.cos(a) * d), n1(Math.sin(a) * d)];
  });
  const mid = (a, b) => `${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`;
  const body = `M${mid(points.at(-1), points[0])}${points.map((p, i) => `Q${p[0]} ${p[1]} ${mid(p, points[(i + 1) % points.length])}`).join('')}Z`;
  const dots = each(14, () => {
    const a = r() * Math.PI * 2;
    const d = 56 + r() * 38;
    return `<circle cx="${n1(Math.cos(a) * d)}" cy="${n1(Math.sin(a) * d)}" r="${n1(1.4 + r() * 4.6)}"/>`;
  });
  const rays = each(6, () => {
    const a = r() * Math.PI * 2;
    const to = 58 + r() * 34;
    const x = n1(Math.cos(a) * to);
    const y = n1(Math.sin(a) * to);
    return `<path d="M${n1(Math.cos(a) * 24)} ${n1(Math.sin(a) * 24)}L${x} ${y}" stroke="currentColor" stroke-width="${n1(2 + r() * 3.5)}" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="${n1(3 + r() * 3)}"/>`;
  });
  const drips = each(3, (i) => {
    const x = n1(-24 + i * 22 + r() * 8);
    const len = n1(52 + r() * 44);
    return `<path d="M${x - 3} 14L${x - 2} ${len}Q${x} ${len + 9} ${x + 4} ${len}L${x + 5} 14Z"/>`;
  });
  return `<g fill="currentColor"><path d="${body}"/>${dots}${rays}${drips}</g>`;
}

const bat = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0C5-8 13-8 18-3C19-6 22-6 23-3L25-6L27-3C28-6 31-6 32-3C37-8 45-8 50 0C43-3 38 0 36 6C33 1 29 1 27 6L25 9L23 6C21 1 17 1 14 6C12 0 7-3 0 0Z" fill="#0b0003"/>`;

// ───────── 기본 처형 (상점 미리보기에서만 — 게임에서는 원래의 피격 섬광이 그 몫) ─────────
const IMPACT = 'M0-58L10-22L40-44L24-12L60-10L26 4L50 34L14 20L16 56L0 26L-18 54L-14 20L-52 32L-26 2L-58-12L-22-14L-38-46L-10-22Z';
const standard = () => `<div class="fn-flash"></div><svg class="fn-impact" viewBox="-64 -64 128 128"><path d="${IMPACT}" fill="#ffcf5a"/><path d="${IMPACT}" transform="scale(.52)" fill="#fff6dd"/></svg>`;

// 캔버스 연출의 층: 아래부터 [화면 색 · 캔버스 · 번쩍임]
const MARKUP = Object.freeze({
  default: standard,
  finisher_blood_moon: () => '<div class="fn-grade"></div><canvas class="fn-canvas"></canvas><div class="fn-vignette"></div><div class="fn-flash"></div>',
  finisher_gold_rush: () => '<div class="fn-grade"></div><canvas class="fn-canvas"></canvas><div class="fn-sheen"></div><div class="fn-flash"></div>',
  finisher_thunder: () => '<div class="fn-grade"></div><canvas class="fn-canvas"></canvas><div class="fn-flash"></div>',
  finisher_white_xmas: () => '<div class="fn-grade"></div><canvas class="fn-canvas"></canvas><div class="fn-vignette"></div><div class="fn-flash"></div>',
  finisher_reaper_scythe: () => '<div class="fn-half is-a"></div><div class="fn-half is-b"></div><canvas class="fn-canvas"></canvas><div class="fn-flash"></div><div class="fn-black"></div>',
});

/** 연출 하나의 마크업 (고정된 그림 — 사용자 입력 없음) | '' (모르는 id) */
export const finisherMarkup = (id) => MARKUP[id]?.() ?? '';

// ───────── 상점 칸의 정지 그림 ─────────
const GOLD_RAYS = each(12, (i) => `<path d="M80 50L${n1(80 + Math.cos(((i * 30 - 6) * Math.PI) / 180) * 100)} ${n1(50 + Math.sin(((i * 30 - 6) * Math.PI) / 180) * 100)}L${n1(80 + Math.cos(((i * 30 + 6) * Math.PI) / 180) * 100)} ${n1(50 + Math.sin(((i * 30 + 6) * Math.PI) / 180) * 100)}Z" fill="#ffc83c" opacity=".2"/>`);
const THUMB_ROUNDS = [[104, 24, '#c8693a', 22, 1.15], [52, 30, '#d5dbe4', -25, 1], [124, 62, '#ffd75a', 40, 1.1], [34, 64, '#c8693a', -55, 1], [76, 82, '#8a8f9a', 15, 0.9], [90, 42, '#c8693a', 70, 1.35], [62, 52, '#ffd75a', -10, 1.25], [142, 30, '#d5dbe4', 35, 0.85], [18, 34, '#c8693a', -35, 0.9]]
  .map(([x, y, tip, a, s]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-3.400 -4Q-3.400 -12 0 -13.500Q3.400 -12 3.400 -4Z" fill="${tip}"/><rect x="-3.600" y="-4" width="7.200" height="15" rx="1" fill="#e5ad2c" stroke="#fff0a8" stroke-width=".6"/><rect x="-4.400" y="9" width="8.800" height="2.800" fill="#b3800f"/></g>`).join('');
const THUMB_CASINGS = [[44, 44, -30], [118, 80, 40], [134, 46, 65], [24, 82, -50], [98, 66, 15]]
  .map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-2.6" y="-8" width="5.2" height="16" rx="1.2" fill="#e5ad2c" stroke="#fff0a8" stroke-width=".7"/><rect x="-3.4" y="5.5" width="6.8" height="2.6" fill="#b3800f"/></g>`).join('');

const THUMBS = Object.freeze({
  default: () => `<rect width="160" height="100" fill="#14100f"/><ellipse cx="80" cy="50" rx="76" ry="46" fill="#3a1010" opacity=".7"/><g transform="translate(80 50) scale(.62)"><path d="${IMPACT}" fill="#ffcf5a"/><path d="${IMPACT}" transform="scale(.52)" fill="#fff6dd"/></g>`,
  finisher_blood_moon: () => `<rect width="160" height="100" fill="#170004"/><circle cx="80" cy="54" r="62" fill="#5e000b" opacity=".5"/><circle cx="80" cy="54" r="44" fill="#d3141f"/><circle cx="68" cy="43" r="13" fill="#ff7a62" opacity=".5"/><circle cx="96" cy="60" r="10" fill="#7c000d" opacity=".72"/><circle cx="72" cy="70" r="6" fill="#7c000d" opacity=".72"/><circle cx="92" cy="38" r="4.5" fill="#7c000d" opacity=".7"/>${bat(20, 14, 0.62)}${bat(112, 8, 0.7)}${bat(126, 62, 0.4)}${bat(40, 70, 0.34)}<g color="#cf1020" transform="translate(30 30) scale(.22)">${splat(7)}</g><g color="#b50d18" transform="translate(134 78) scale(.24)">${splat(97)}</g>`,
  finisher_gold_rush: () => `<rect width="160" height="100" fill="#1a1202"/>${GOLD_RAYS}<circle cx="80" cy="50" r="34" fill="#ffd75a" opacity=".24"/><circle cx="80" cy="50" r="14" fill="#fff3c4" opacity=".5"/>${THUMB_CASINGS}${THUMB_ROUNDS}`,
  finisher_reaper_scythe: () => '<rect width="160" height="100" fill="#0a0616"/><path d="M168-6C110 22 50 70-8 108L-8 130L168 130Z" fill="#05030c"/><path d="M168-6C110 22 50 70-8 108" fill="none" stroke="#7a58ff" stroke-width="9" opacity=".4"/><path d="M168-6C110 22 50 70-8 108" fill="none" stroke="#d9c8ff" stroke-width="4"/><path d="M168-6C110 22 50 70-8 108" fill="none" stroke="#fff" stroke-width="1.6"/><g fill="#cdbfff"><circle cx="56" cy="38" r="3.4" opacity=".9"/><circle cx="92" cy="30" r="2.4" opacity=".7"/><circle cx="40" cy="62" r="2.8" opacity=".6"/><circle cx="108" cy="46" r="2" opacity=".6"/></g>',
  finisher_thunder: () => `<rect width="160" height="100" fill="#060b1c"/><ellipse cx="80" cy="30" rx="90" ry="46" fill="#17306a" opacity=".55"/><g stroke="#8fb0ff" stroke-width="1" opacity=".3">${each(16, (i) => `<path d="M${6 + i * 10} ${(i * 13) % 40}l-5 14"/>`)}</g><circle cx="66" cy="90" r="30" fill="#7da5ff" opacity=".4"/><circle cx="66" cy="90" r="12" fill="#fff" opacity=".7"/><g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M88-4L76 20L90 27L72 52L86 58L66 92M72 52L50 62L44 82M76 20L100 32L106 50" stroke="#4f7dff" stroke-width="9" opacity=".32"/><path d="M88-4L76 20L90 27L72 52L86 58L66 92M72 52L50 62L44 82M76 20L100 32L106 50" stroke="#9fc0ff" stroke-width="4.2" opacity=".75"/><path d="M88-4L76 20L90 27L72 52L86 58L66 92M72 52L50 62L44 82M76 20L100 32L106 50" stroke="#fff" stroke-width="1.8"/></g><g stroke="#ffd75a" stroke-width="1.6" stroke-linecap="round"><path d="M66 92l-26-6M66 92l-18-16M66 92l30-8M66 92l22-18"/></g>`,
  finisher_white_xmas: () => `<rect width="160" height="100" fill="#07162f"/><ellipse cx="80" cy="52" rx="86" ry="52" fill="#16406e" opacity=".5"/><g stroke="#fff" stroke-linecap="round" fill="none" opacity=".95">${each(6, (i) => `<g transform="rotate(${i * 60} 80 52)"><path d="M80 52V14" stroke-width="2.6"/><path d="M80 28l-8-7M80 28l8-7M80 40l-6-5M80 40l6-5" stroke-width="2"/></g>`)}</g><circle cx="80" cy="52" r="3.4" fill="#fff"/><g fill="#fff">${[[20, 26, 1.6], [136, 20, 1.8], [30, 74, 1.4], [128, 76, 1.8], [52, 14, 1.2], [108, 88, 1.4], [148, 50, 1.3], [12, 52, 1.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity=".85"/>`).join('')}</g><path d="M-4 6Q80 24 164 6" fill="none" stroke="#1a4a30" stroke-width="1.6"/>${[[14, '#ff5050'], [36, '#46e182'], [58, '#ffcd5a'], [80, '#6eaaff'], [102, '#ff5050'], [124, '#46e182'], [146, '#ffcd5a']].map(([x, c], i) => `<circle cx="${x}" cy="${10 + Math.sin((x / 160) * Math.PI) * 8}" r="7" fill="${c}" opacity=".3"/><circle cx="${x}" cy="${10 + Math.sin((x / 160) * Math.PI) * 8}" r="3" fill="${c}"/>`).join('')}${[[34, 62, '#e0303a'], [126, 60, '#2ea35a'], [112, 36, '#f2c14e'], [48, 36, '#3a78e0']].map(([x, y, c]) => `<rect x="${x - 2.4}" y="${y - 12}" width="4.8" height="4" fill="#d9b44a"/><circle cx="${x}" cy="${y}" r="8" fill="${c}"/><ellipse cx="${x - 2.6}" cy="${y - 3}" rx="2.2" ry="3" fill="#fff" opacity=".55"/>`).join('')}`,
});

export const finisherThumb = (id) => (THUMBS[id] ? `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${THUMBS[id]()}</svg>` : '');

// ───────── 캔버스 장면을 도는 루프 ─────────
const FRAME_SECONDS = FINISHER_MS / 1000;
const factories = new WeakMap();
function canvasFactory(doc) {
  if (!factories.has(doc)) {
    factories.set(doc, (width, height) => {
      const canvas = doc.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      return canvas;
    });
  }
  return factories.get(doc);
}

/** node 안의 캔버스에 장면을 그린다 → 끄는 함수 | null (캔버스 · rAF 를 못 쓰는 환경 — CSS 층만으로 보인다) */
function runScene(node, id, doc) {
  const view = doc.defaultView ?? globalThis;
  const canvas = node.querySelector?.('canvas');
  if (!canvas || typeof canvas.getContext !== 'function' || typeof view.requestAnimationFrame !== 'function') return null;
  const box = node.getBoundingClientRect?.();
  const width = (box?.width || view.innerWidth) || 360;
  const height = (box?.height || view.innerHeight) || 640;
  const scale = Math.min(view.devicePixelRatio || 1, MAX_SCALE, SCENE_SCALE_CAP[id] ?? MAX_SCALE, Math.sqrt(MAX_PIXELS / (width * height)));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const g = canvas.getContext('2d');
  const scene = g && createScene(id, { width, height, scale, makeCanvas: canvasFactory(doc) });
  if (!scene) return null;
  if (id === 'finisher_reaper_scythe') { // 갈라지는 두 쪽의 모양 (곡선을 따라)
    const cut = reaperHalves(width, height);
    node.querySelector('.fn-half.is-a')?.style?.setProperty('clip-path', cut.a);
    node.querySelector('.fn-half.is-b')?.style?.setProperty('clip-path', cut.b);
    for (const [name, value] of [['--nx', cut.nx], ['--ny', cut.ny], ['--gap', `${cut.gap}px`]]) node.style?.setProperty(name, String(value));
  }
  let live = true;
  let raf = 0;
  const t0 = view.performance?.now?.() ?? Date.now();
  const draw = (t) => {
    try {
      scene.frame(g, t);
    } catch (err) { // 그림이 어긋나도 게임은 계속 — 장면만 멈춘다
      live = false;
      console.warn('[ODD ROULETTE] 킬 연출 그리기 실패', err?.message ?? err);
    }
  };
  const step = (now) => {
    if (!live) return;
    const t = Math.max(0, (now - t0) / 1000);
    if (t >= FRAME_SECONDS) return;
    draw(t);
    raf = view.requestAnimationFrame(step);
  };
  draw(0);
  if (live) raf = view.requestAnimationFrame(step);
  return () => {
    live = false;
    view.cancelAnimationFrame?.(raf);
  };
}

/**
 * 화면에 올리고 걷는 것. play() 는 연출이 끝나면 이행한다 (다시 부르거나 stop() 하면 앞의 것은 바로 걷고 이행한다).
 * warm(...ids) 는 한가할 때 그림 재료(스프라이트)를 미리 그려 둔다 — 결정타 순간에 끊기지 않게.
 * @param {{ doc?: Document, reducedMotion?: () => boolean }} [options]
 */
export function createFinisherPlayer({ doc = globalThis.document, reducedMotion = () => false } = {}) {
  let current = null; // { node, shaken, timer, resolve, halt }

  function stop() {
    if (!current) return;
    const { node, shaken, timer, resolve, halt } = current;
    current = null;
    clearTimeout(timer);
    halt?.();
    shaken?.classList.remove('finisher-shake', 'is-now');
    node.remove();
    resolve();
  }

  function play(id, { shake = null } = {}) {
    stop();
    const markup = finisherMarkup(id);
    if (!markup) return Promise.resolve();
    const calm = reducedMotion();
    const node = doc.createElement('div');
    node.className = `finisher is-${LOOKS[id].slug}${calm ? ' is-calm' : ''}`;
    node.setAttribute('aria-hidden', 'true');
    node.setAttribute('popover', 'manual'); // 열려 있는 창(상점 · 결과)보다 위에, 아무것도 막지 않고
    node.innerHTML = calm ? `${markup}<div class="fn-still">${finisherThumb(id)}</div>` : markup; // 모션 줄이기: 색 번짐만으로는 터지지 않은 것처럼 보여서, 정지 그림 한 장을 가운데 띄운다
    doc.body.append(node);
    try {
      node.showPopover();
    } catch { // popover 를 모르는 브라우저: 열린 창 안에 얹는다 (창 밖의 층은 창에 가려진다)
      node.removeAttribute('popover');
      doc.querySelector('dialog[open]')?.append(node);
    }
    const halt = calm ? null : runScene(node, id, doc);
    const shaken = !calm && LOOKS[id].shakes ? shake : null;
    if (shaken) {
      shaken.classList.remove('finisher-shake', 'is-now');
      void shaken.offsetWidth; // 같은 흔들림을 다시 시작
      shaken.classList.add('finisher-shake');
      if (LOOKS[id].shakes === 'now') shaken.classList.add('is-now');
    }
    return new Promise((resolve) => { current = { node, shaken, resolve, halt, timer: setTimeout(stop, FINISHER_MS) }; });
  }

  function warm(...ids) {
    const prepare = () => {
      for (const id of ids) {
        try {
          createScene(id, { width: 360, height: 640, makeCanvas: canvasFactory(doc) });
        } catch { /* 캔버스를 못 쓰는 환경 — 괜찮다 */ }
      }
    };
    const idle = globalThis.requestIdleCallback ?? ((fn) => setTimeout(fn, 300));
    if (typeof doc?.createElement === 'function') idle(prepare);
  }

  return { play, stop, warm, get playing() { return current !== null; } };
}
