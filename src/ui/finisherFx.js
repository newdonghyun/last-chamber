/**
 * ODD ROULETTE - 킬 연출(피니시 이펙트)의 화면: 결정타 순간 화면 전체에 FINISHER_MS 동안 터졌다가 사라진다. 모양은 finishers.css.
 *   · 누르는 것을 막지 않는다 (pointer-events: none) · 레이아웃에 끼어들지 않는다 (고정 층. popover 를 지원하면 맨 위 층 — 상점 창 위에서도 미리보기)
 *   · filter · backdrop-filter 를 쓰지 않는다 (모바일 WebView 깜빡임 방지) · 화면 번쩍임은 한 번
 *   · 모션 줄이기: 흔들림 · 입자 · 번쩍임 없이 색을 덮었다 걷는다
 *   const finisher = createFinisherPlayer({ reducedMotion });
 *   await finisher.play('finisher_blood_moon', { shake: appElement });
 */
export const FINISHER_MS = 1300;

const LOOKS = Object.freeze({
  default: { slug: 'standard' },
  finisher_blood_moon: { slug: 'blood-moon' },
  finisher_gold_rush: { slug: 'gold-rush' },
  finisher_reaper_scythe: { slug: 'reaper', shakes: true },
});

// 같은 연출은 늘 같은 모양 (난수 씨앗 고정)
const seeded = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const n1 = (v) => Math.round(v * 10) / 10;
const each = (count, make) => Array.from({ length: count }, (_, i) => make(i)).join('');

// ───────── 블러드 문 ─────────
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

// 붉은 달 + 달을 가르는 마른 가지 · 박쥐
const MOON = `<svg class="fn-moon" viewBox="-130 -130 260 260">
  <defs>
    <radialGradient id="fnBmGlow"><stop offset=".55" stop-color="#ff1a2e" stop-opacity=".62"/><stop offset="1" stop-color="#ff1a2e" stop-opacity="0"/></radialGradient>
    <radialGradient id="fnBmFace" cx=".36" cy=".32" r=".78"><stop offset="0" stop-color="#ffa07a"/><stop offset=".3" stop-color="#f0242c"/><stop offset=".76" stop-color="#9a0012"/><stop offset="1" stop-color="#4a0008"/></radialGradient>
  </defs>
  <circle r="129" fill="url(#fnBmGlow)"/>
  <circle r="86" fill="url(#fnBmFace)"/>
  <g fill="#5a0008" opacity=".42"><circle cx="-34" cy="-30" r="17"/><circle cx="22" cy="-48" r="9"/><circle cx="40" cy="6" r="22"/><circle cx="-14" cy="28" r="11"/><circle cx="-52" cy="14" r="7"/><circle cx="12" cy="58" r="13"/><circle cx="-2" cy="-8" r="5"/></g>
  <circle r="86" fill="none" stroke="#ff9a8a" stroke-opacity=".55" stroke-width="1.4"/>
  <g fill="none" stroke="#0b0003" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-96 130C-78 88-64 70-60 36C-58 16-66 2-80-12" stroke-width="11"/>
    <path d="M-62 46C-44 34-30 30-22 10C-18-2-6-8 6-12" stroke-width="5.5"/>
    <path d="M-58 24C-48 6-46-12-52-30L-44-46" stroke-width="4"/>
    <path d="M-80-12L-96-22M-80-12L-84-34M-22 10L-30-8M6-12L16-28M6-12L24-8M-52-30L-66-42M-36 32L-18 40" stroke-width="2.4"/>
    <path d="M104 130C88 100 66 94 62 66C60 52 68 40 80 32" stroke-width="7"/>
    <path d="M64 74L42 62L34 46M80 32L96 26M80 32L82 14" stroke-width="2.8"/>
  </g>
  ${bat(30, -74, 0.9)}${bat(62, -42, 0.6)}${bat(-86, -64, 0.5)}
</svg>`;

const SPLATS = [[13, 16, 1.05, 0.12, 7], [88, 31, 0.8, 0.2, 31], [17, 80, 0.9, 0.26, 53], [83, 83, 1.15, 0.16, 97], [67, 9, 0.5, 0.32, 131], [7, 50, 0.42, 0.36, 173]]; // x% · y% · 크기 · 지연(초) · 씨앗

function bloodMoon() {
  const r = seeded(11);
  return `<div class="fn-wash"></div>
${MOON}
<div class="fn-flare"></div>
${SPLATS.map(([x, y, s, d, seed]) => `<svg class="fn-splat" viewBox="-100 -100 200 200" style="left:${x}%;top:${y}%;--s:${s};--d:${d}s">${splat(seed)}</svg>`).join('')}
<div class="fn-drops">${each(18, () => `<i class="fn-drop" style="--x:${n1(r() * 100)}%;--s:${n1(0.55 + r() * 0.9)};--d:${n1(r() * 0.55)}s"></i>`)}</div>
<div class="fn-ink"></div>
<div class="fn-flash"></div>`;
}

// ───────── 골드 러시 ─────────
const GOLD_DEFS = `<svg class="fn-defs" width="0" height="0"><defs>
  <linearGradient id="fnGrBrass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a5208"/><stop offset=".3" stop-color="#fff0a8"/><stop offset=".55" stop-color="#e5ad2c"/><stop offset="1" stop-color="#6e4806"/></linearGradient>
  <radialGradient id="fnGrRay" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="118"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset=".26" stop-color="#ffd24a" stop-opacity=".55"/><stop offset=".62" stop-color="#e89a00" stop-opacity=".16"/><stop offset="1" stop-color="#c07800" stop-opacity="0"/></radialGradient>
  <linearGradient id="fnGrRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset=".38" stop-color="#f2c14e"/><stop offset=".62" stop-color="#9a6a0a"/><stop offset="1" stop-color="#ffe08a"/></linearGradient>
  <radialGradient id="fnGrFace" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fff6c0"/><stop offset=".45" stop-color="#e6ad2a"/><stop offset="1" stop-color="#7c5006"/></radialGradient>
</defs></svg>`;

// 가운데의 황금 카지노 메달
const MEDAL = `<svg viewBox="-60 -60 120 120">
  <circle r="56" fill="url(#fnGrRim)"/>
  <circle r="56" fill="none" stroke="#5a3a04" stroke-width="1.6"/>
  <circle r="47" fill="none" stroke="#fffaf0" stroke-width="12" stroke-dasharray="14 22.9" opacity=".92"/>
  <circle r="39" fill="url(#fnGrFace)" stroke="#5a3a04" stroke-width="2"/>
  <circle r="32" fill="none" stroke="#fff3b8" stroke-width="1.2" stroke-dasharray="1.5 4"/>
  <path d="M0-26L7.4-8.4L26.4-7L12 5.4L16.4 24L0 14L-16.4 24L-12 5.4L-26.4-7L-7.4-8.4Z" fill="url(#fnGrRim)" stroke="#6a4406" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M-42-26A50 50 0 0 1 10-48" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".75"/>
</svg>`;

const CASING = '<svg viewBox="0 0 14 32"><path d="M2 5Q2 2 7 2T12 5V27H2Z" fill="url(#fnGrBrass)"/><ellipse cx="7" cy="4.6" rx="4.2" ry="1.8" fill="#3a2404"/><path d="M1 26H13V30Q7 32.4 1 30Z" fill="url(#fnGrBrass)"/><path d="M2 24H12" stroke="#4a3004" stroke-width="1.2"/><path d="M4.6 8V22" stroke="#fffbe0" stroke-width="1.3" stroke-linecap="round"/></svg>';

const CHIP_COLORS = [['#f2c14e', '#8a5c0a'], ['#d2162a', '#6d0510'], ['#1d1d24', '#000000'], ['#18834f', '#07391f']];
const chip = ([face, deep]) => `<svg viewBox="-17 -17 34 34"><circle r="16" fill="${face}" stroke="#fff3c4" stroke-width="1"/><circle r="12.4" fill="none" stroke="#fffaf0" stroke-width="5" stroke-dasharray="6.5 6.48"/><circle r="8.4" fill="${deep}" stroke="#ffe08a" stroke-width="1.4"/><path d="M0-5L1.5-1.6L5.2-1.4L2.3 1L3.3 4.6L0 2.6L-3.3 4.6L-2.3 1L-5.2-1.4L-1.5-1.6Z" fill="#ffe08a"/></svg>`;

function goldRush() {
  const r = seeded(29);
  const polar = (deg, d) => `${n1(Math.cos((deg * Math.PI) / 180) * d)} ${n1(Math.sin((deg * Math.PI) / 180) * d)}`;
  const rays = each(16, (i) => `<path d="M0 0L${polar(i * 22.5 - 4.5, 150)}L${polar(i * 22.5 + 4.5, 150)}Z" fill="url(#fnGrRay)"/>`)
    + each(16, (i) => `<path d="M0 0L${polar(i * 22.5 + 10, 96)}L${polar(i * 22.5 + 12.4, 96)}Z" fill="url(#fnGrRay)"/>`);
  const particles = each(48, (i) => {
    const casing = i % 5 < 3; // 탄피 3 : 칩 2
    const side = (r() - 0.5) * 2;
    const style = `--x:${n1(side * 42)}vw;--y:${n1(-8 - r() * 34)}vh;--fx:${n1(side * (48 + r() * 12))}vw;--r:${Math.round((r() - 0.5) * 1100)}deg;--s:${n1(0.7 + r() * 0.9)};--d:${(r() * 0.26).toFixed(2)}s`;
    return `<i class="fn-p ${casing ? 'is-casing' : 'is-chip'}" style="${style}">${casing ? CASING : chip(CHIP_COLORS[i % CHIP_COLORS.length])}</i>`;
  });
  const stars = each(14, () => `<i class="fn-star" style="left:${n1(8 + r() * 84)}%;top:${n1(8 + r() * 78)}%;--s:${n1(0.5 + r())};--d:${(0.1 + r() * 0.75).toFixed(2)}s"></i>`);
  return `${GOLD_DEFS}
<div class="fn-wash"></div>
<svg class="fn-rays" viewBox="-150 -150 300 300">${rays}</svg>
<div class="fn-burst"></div>
<div class="fn-ring"></div>
<div class="fn-emblem">${MEDAL}</div>
<div class="fn-particles">${particles}</div>
<div class="fn-stars">${stars}</div>
<div class="fn-flash"></div>`;
}

// ───────── 사신의 심판 ─────────
// 초승달 모양의 참격: 화면 모서리에서 모서리까지 (preserveAspectRatio="none" 이라 어떤 화면이든 대각선)
const CRESCENT = Object.freeze({ glow: 'M104-4C76 40 46 71-4 104C35 61 65 32 104-4Z', core: 'M102-2C73 38 43 68-2 102C39 65 69 35 102-2Z', scar: 'M101-1C70.6 36 40.6 66-1 101C40 65 70 35 101-1Z' });
const slash = (extra = '') => `<svg class="fn-slash${extra}" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${CRESCENT.glow}" fill="#9a6cff" opacity=".55"/><path d="${CRESCENT.core}" fill="#fff"/></svg>`;
const SCAR = `<svg class="fn-slash is-scar" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${CRESCENT.scar}" fill="#d9c8ff"/></svg>`;

const SCYTHE = `<svg class="fn-scythe" viewBox="-100 -100 200 200">
  <defs>
    <linearGradient id="fnSyBlade" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#c8b4ff"/><stop offset=".65" stop-color="#6c4cc0"/><stop offset="1" stop-color="#221646"/></linearGradient>
    <linearGradient id="fnSyWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d0914"/><stop offset=".5" stop-color="#4a3a68"/><stop offset="1" stop-color="#0d0914"/></linearGradient>
  </defs>
  <path d="M30 94C22 60 2 20-18-12C-26-26-30-40-30-58" fill="none" stroke="url(#fnSyWood)" stroke-width="7.5" stroke-linecap="round"/>
  <path d="M27 92C19 60-1 22-21-12C-28-25-33-40-33-56" fill="none" stroke="#a58cd8" stroke-width="1" stroke-linecap="round" opacity=".8"/>
  <path d="M19 55L25 69M-1 18L7 32" stroke="#1c1230" stroke-width="10.5" stroke-linecap="round"/>
  <path d="M-40-66C-8-98 54-94 90-52C96-45 98-36 97-30C74-58 38-68-2-62C-14-60-24-54-32-46C-36-50-40-58-40-66Z" fill="url(#fnSyBlade)" stroke="#f2ecff" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M-30-64C2-86 52-82 84-52" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>
  <path d="M-40-66L-56-70L-42-56Z" fill="#6c4cc0" stroke="#f2ecff" stroke-width=".8"/>
  <circle cx="-31" cy="-57" r="6.4" fill="#1a1030" stroke="#d6c8ff" stroke-width="1.5"/><circle cx="-31" cy="-57" r="2" fill="#d6c8ff"/>
</svg>`;

function reaperScythe() {
  const r = seeded(47);
  const shards = each(22, () => {
    const t = (r() - 0.5) * 1.7; // 대각선 위의 자리 (-1 = 왼쪽 아래, 1 = 오른쪽 위)
    const away = (r() < 0.5 ? -1 : 1) * (3 + r() * 9);
    const style = `left:${n1(50 + t * 50)}%;top:${n1(50 - t * 50)}%;--dx:${n1(away * 0.85)}vmax;--dy:${n1(away * 0.55)}vmax;--a:${Math.round(r() * 180)}deg;--s:${n1(0.5 + r())}`;
    return `<i class="fn-shard" style="${style}"></i>`;
  });
  return `<div class="fn-wash"></div>
${SCYTHE}
${slash()}
${slash(' is-echo')}
<div class="fn-shards">${shards}</div>
<div class="fn-black"></div>
${SCAR}
<div class="fn-flash"></div>`;
}

// ───────── 기본 처형 (상점 미리보기에서만 — 게임에서는 원래의 피격 섬광이 그 몫) ─────────
const IMPACT = 'M0-58L10-22L40-44L24-12L60-10L26 4L50 34L14 20L16 56L0 26L-18 54L-14 20L-52 32L-26 2L-58-12L-22-14L-38-46L-10-22Z';
const standard = () => `<div class="fn-flash"></div><svg class="fn-impact" viewBox="-64 -64 128 128"><path d="${IMPACT}" fill="#ffcf5a"/><path d="${IMPACT}" transform="scale(.52)" fill="#fff6dd"/></svg>`;

const MARKUP = Object.freeze({ default: standard, finisher_blood_moon: bloodMoon, finisher_gold_rush: goldRush, finisher_reaper_scythe: reaperScythe });

/** 연출 하나의 마크업 (고정된 그림 — 사용자 입력 없음) | '' (모르는 id) */
export const finisherMarkup = (id) => MARKUP[id]?.() ?? '';

// ───────── 상점 칸의 정지 그림 ─────────
const THUMBS = Object.freeze({
  default: () => `<rect width="160" height="100" fill="#14100f"/><ellipse cx="80" cy="50" rx="76" ry="46" fill="#3a1010" opacity=".7"/><g transform="translate(80 50) scale(.62)"><path d="${IMPACT}" fill="#ffcf5a"/><path d="${IMPACT}" transform="scale(.52)" fill="#fff6dd"/></g>`,
  finisher_blood_moon: () => `<rect width="160" height="100" fill="#170004"/><circle cx="80" cy="48" r="42" fill="#5a0008" opacity=".6"/><circle cx="80" cy="48" r="32" fill="#d3141f"/><circle cx="70" cy="40" r="9" fill="#ff6a52" opacity=".75"/><circle cx="92" cy="54" r="8" fill="#7c000d" opacity=".8"/><circle cx="76" cy="64" r="4.5" fill="#7c000d" opacity=".8"/><path d="M30 100C42 78 50 70 52 52C52 44 46 38 40 34M52 58C62 52 68 50 72 40M50 50L46 34" fill="none" stroke="#0b0003" stroke-width="4" stroke-linecap="round"/><g color="#e0121f" transform="translate(20 20) scale(.17)">${splat(7)}</g><g color="#b50d18" transform="translate(140 74) scale(.2)">${splat(97)}</g>${bat(98, 14, 0.42)}`,
  finisher_gold_rush: () => `<rect width="160" height="100" fill="#1a1202"/>${each(12, (i) => `<path d="M80 50L${n1(80 + Math.cos(((i * 30 - 6) * Math.PI) / 180) * 100)} ${n1(50 + Math.sin(((i * 30 - 6) * Math.PI) / 180) * 100)}L${n1(80 + Math.cos(((i * 30 + 6) * Math.PI) / 180) * 100)} ${n1(50 + Math.sin(((i * 30 + 6) * Math.PI) / 180) * 100)}Z" fill="#ffc83c" opacity=".22"/>`)}<circle cx="80" cy="50" r="30" fill="#ffd75a" opacity=".28"/><g transform="translate(80 50)"><circle r="22" fill="#f2c14e" stroke="#fff3c4" stroke-width="1.4"/><circle r="17" fill="none" stroke="#fffaf0" stroke-width="7" stroke-dasharray="9 8.8"/><circle r="11.5" fill="#8a5c0a" stroke="#ffe08a" stroke-width="2"/></g>${[[30, 30, -30], [128, 24, 40], [44, 76, 65], [122, 72, -50], [18, 60, 15], [146, 52, -15]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-4" y="-10" width="8" height="20" rx="1.6" fill="#e5ad2c" stroke="#fff0a8" stroke-width=".8"/><rect x="-5" y="7" width="10" height="4" fill="#c38c14"/></g>`).join('')}<circle cx="104" cy="12" r="6" fill="#d2162a" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/><circle cx="60" cy="90" r="7" fill="#1d1d24" stroke="#fff" stroke-width="2" stroke-dasharray="3.6 3.6"/>`,
  finisher_reaper_scythe: () => `<rect width="160" height="100" fill="#0a0616"/><path d="M0 100L160 0V14L18 100Z" fill="#9b6eff" opacity=".35"/><path d="M-4 100L164-4L160 8L4 104Z" fill="#d9c8ff"/><path d="M4 97L156 3" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><g transform="translate(64 56) scale(.4)"><path d="M44 96L-38-58" stroke="#6d5a96" stroke-width="9" stroke-linecap="round"/><path d="M-44-62C-20-96 40-100 94-50C58-72 8-72-30-44C-34-48-40-56-44-62Z" fill="#c9b6ff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></g>`,
});

export const finisherThumb = (id) => (THUMBS[id] ? `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${THUMBS[id]()}</svg>` : '');

/**
 * 화면에 올리고 걷는 것. play() 는 연출이 끝나면 이행한다 (다시 부르거나 stop() 하면 앞의 것은 바로 걷고 이행한다).
 * @param {{ doc?: Document, reducedMotion?: () => boolean }} [options]
 */
export function createFinisherPlayer({ doc = globalThis.document, reducedMotion = () => false } = {}) {
  let current = null; // { node, shaken, timer, resolve }

  function stop() {
    if (!current) return;
    const { node, shaken, timer, resolve } = current;
    current = null;
    clearTimeout(timer);
    shaken?.classList.remove('finisher-shake');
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
    node.innerHTML = markup;
    doc.body.append(node);
    try {
      node.showPopover();
    } catch { // popover 를 모르는 브라우저: 열린 창 안에 얹는다 (창 밖의 층은 창에 가려진다)
      node.removeAttribute('popover');
      doc.querySelector('dialog[open]')?.append(node);
    }
    const shaken = !calm && LOOKS[id].shakes ? shake : null;
    if (shaken) {
      shaken.classList.remove('finisher-shake');
      void shaken.offsetWidth; // 같은 흔들림을 다시 시작
      shaken.classList.add('finisher-shake');
    }
    return new Promise((resolve) => { current = { node, shaken, resolve, timer: setTimeout(stop, FINISHER_MS) }; });
  }

  return { play, stop, get playing() { return current !== null; } };
}
