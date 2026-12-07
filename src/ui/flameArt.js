/**
 * ODD ROULETTE - 총구 화염 그림 (암시장 상자 결과 카드 · 수집 도감) — DOM 비의존, 마크업 문자열만 만든다.
 *
 *   예전에는 화염도 총 그림(.pv-gun) 끝에 작게 붙여 보여 줬는데, 총구 밖의 화염이 몇 픽셀뿐이라 화염끼리 구별이 안 됐다.
 *   이 그림은 총구에서 터지는 한 방을 크게 보여 준다: 총열 끝 + 바깥 불꽃(edge) · 불꽃(hot) · 속불(color) · 심지(core) 네 겹 + 튀는 불똥 + 화약 연기(smoke).
 *   색은 전부 CSS 변수(--muzzle-core/-color/-hot/-edge · --smoke-color)로 칠한다 → 카드의 style 에 화염 변수를 주면 그 색으로 보인다.
 *   가벼움: 요소 20개 남짓, 필터 · 그라데이션 없음 (움직임은 transform · opacity 만 — src/ui/chest.css 의 .fa-burst).
 */

const MUZZLE = { x: 46, y: 55 }; // 총구 중심 (viewBox 160 x 110)
const n1 = (v) => Math.round(v * 10) / 10;
const rad = (deg) => (deg * Math.PI) / 180;

/**
 * 총구에서 앞(오른쪽)으로 퍼지는 뾰족한 불꽃 모양. 가운데 불꽃이 가장 길고 가장자리로 갈수록 짧다.
 * scale 로 겹마다 크기를 줄여 같은 모양을 안쪽에 포갠다.
 */
export function burstPath(scale = 1, rays = 9, reach = 100) {
  const points = [[MUZZLE.x - 2, MUZZLE.y]];
  const half = 78; // 위아래로 이만큼(도)까지 퍼진다
  const step = (half * 2) / (rays * 2);
  for (let i = 0; i <= rays * 2; i += 1) {
    const angle = -half + step * i;
    const tip = i % 2 === 0; // 짝수 = 불꽃 끝 · 홀수 = 불꽃 사이의 골
    const edge = 1 - Math.abs(angle) / (half * 1.25); // 가운데 1 → 가장자리 0.38
    const r = (tip ? reach * edge : 22 + 8 * edge) * scale;
    points.push([MUZZLE.x + Math.cos(rad(angle)) * r, MUZZLE.y + Math.sin(rad(angle)) * r * 0.72]);
  }
  return `M${points.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}Z`;
}

// 튀는 불똥: [시작 거리, 끝 거리, 각도]
const SPARKS = [[58, 78, -34], [64, 92, -14], [60, 88, 12], [56, 74, 32], [70, 100, 2], [52, 66, -52], [50, 64, 50]];
const sparks = () => SPARKS.map(([from, to, angle]) => {
  const x1 = MUZZLE.x + Math.cos(rad(angle)) * from;
  const y1 = MUZZLE.y + Math.sin(rad(angle)) * from * 0.72;
  const x2 = MUZZLE.x + Math.cos(rad(angle)) * to;
  const y2 = MUZZLE.y + Math.sin(rad(angle)) * to * 0.72;
  return `<path d="M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}"/>`;
}).join('');

/** 화염 그림 한 장 (고정된 마크업 — 사용자 입력 없음). 색은 이 그림을 담은 요소의 --muzzle-* · --smoke-color 에서 온다 */
export function flameArt() {
  return `<svg class="fa" viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`
    + '<g class="fa-smoke"><circle cx="108" cy="30" r="13"/><circle cx="128" cy="22" r="10"/><circle cx="140" cy="40" r="9"/><circle cx="122" cy="84" r="10"/></g>'
    + '<g class="fa-burst">'
    + `<path class="fa-edge" d="${burstPath(1)}"/>`
    + `<path class="fa-hot" d="${burstPath(0.74)}"/>`
    + `<path class="fa-color" d="${burstPath(0.5)}"/>`
    + `<ellipse class="fa-core" cx="${MUZZLE.x + 10}" cy="${MUZZLE.y}" rx="17" ry="11"/>`
    + `<g class="fa-sparks">${sparks()}</g>`
    + '</g>'
    + '<g class="fa-gun"><rect x="-6" y="45" width="46" height="20" rx="3"/><rect class="fa-ring" x="36" y="41" width="9" height="28" rx="2"/><ellipse class="fa-bore" cx="45" cy="55" rx="2.6" ry="7"/></g>'
    + '</svg>';
}
