/**
 * ODD ROULETTE - 킬 연출의 캔버스 장면 (src/ui/finisherFx.js 가 프레임마다 부른다. 화면 전체를 덮는 색 · 번쩍임은 finishers.css 가 맡는다)
 *   · 움직임은 모두 '시각 t(초)'만으로 계산한다 — 입자마다 처음 자리 · 속도를 정해 두고 t 에서의 자리를 바로 구한다.
 *     프레임이 밀려도 장면이 늦어지거나 어긋나지 않고, 어느 순간이든 그 자리에서 바로 그려 볼 수 있다.
 *   · 빛은 'lighter'(가산) 합성 + 미리 그려 둔 작은 스프라이트로. filter · shadowBlur 는 쓰지 않는다. 프레임마다 그리는 그림은 수백 개 이하.
 *   · 같은 연출은 늘 같은 모양 (난수 씨앗 고정).
 *   const scene = createScene('finisher_gold_rush', { width, height, scale });
 *   scene.frame(ctx, 0.4); // 0 ~ 1.3초
 */
export const SCENE_SECONDS = 1.3;

const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const seg = (t, a, b) => clamp((t - a) / (b - a)); // t 가 a → b 구간을 지나는 동안 0 → 1
const outCubic = (u) => 1 - (1 - u) ** 3;
const outBack = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
const inOut = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const seeded = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const between = (r, lo, hi) => lo + (hi - lo) * r();
const lerpTable = (t, table) => { // [[시각, 값], …] 을 이어 붙인 선
  if (t <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i += 1) {
    if (t <= table[i][0]) return table[i - 1][1] + ((table[i][1] - table[i - 1][1]) * (t - table[i - 1][0])) / (table[i][0] - table[i - 1][0]);
  }
  return table.at(-1)[1];
};

// ───────── 스프라이트 (한 번 그려 두고 계속 쓴다) ─────────
const defaultCanvas = (w, h) => { const c = globalThis.document.createElement('canvas'); c.width = w; c.height = h; return c; };
const caches = new WeakMap();
function cached(make, key, build) {
  let map = caches.get(make);
  if (!map) caches.set(make, (map = new Map()));
  if (!map.has(key)) map.set(key, build());
  return map.get(key);
}
function paint(make, w, h, draw) {
  const canvas = make(w, h);
  draw(canvas.getContext('2d'), w, h);
  return canvas;
}
const glow = (make, rgb) => cached(make, `glow-${rgb}`, () => paint(make, 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${rgb},1)`);
  gr.addColorStop(0.28, `rgba(${rgb},.5)`);
  gr.addColorStop(0.65, `rgba(${rgb},.12)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
}));
// 네 갈래 별빛 (45° 돌려 겹치면 여덟 갈래)
const star = (make) => cached(make, 'star', () => paint(make, 128, 128, (g) => {
  g.translate(64, 64);
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, 30);
  halo.addColorStop(0, 'rgba(255,248,220,.85)');
  halo.addColorStop(1, 'rgba(255,230,150,0)');
  g.fillStyle = halo;
  g.fillRect(-64, -64, 128, 128);
  const body = g.createRadialGradient(0, 0, 0, 0, 0, 62);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.35, 'rgba(255,246,206,.95)');
  body.addColorStop(1, 'rgba(255,222,120,0)');
  g.fillStyle = body;
  g.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 ? 5 : 62;
    g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  g.closePath();
  g.fill();
}));

// ───────── 장면 공통: 화면 크기 · 좌표 ─────────
function stage({ width: w, height: h, scale: k = 1 }) {
  const S = Math.min(w, h);
  const D = Math.hypot(w, h);
  const base = (g) => g.setTransform(k, 0, 0, k, 0, 0);
  /** (x, y) 에 회전 · 늘림을 걸어 둔다 — 이어서 그리는 그림은 그 점이 원점 */
  const at = (g, x, y, rot = 0, sx = 1, sy = sx) => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    g.setTransform(c * sx * k, s * sx * k, -s * sy * k, c * sy * k, x * k, y * k);
  };
  const reset = (g) => {
    base(g);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
  };
  const light = (g, sprite, x, y, size, alpha, rot = 0) => { // 가산 합성으로 빛 하나
    if (alpha <= 0.002 || size <= 0) return;
    g.globalAlpha = Math.min(1, alpha);
    at(g, x, y, rot);
    g.drawImage(sprite, -size / 2, -size / 2, size, size);
  };
  return { w, h, k, S, D, base, at, reset, light };
}

// ═════════════════════ 블러드 문 처형 ═════════════════════
// 달이 피처럼 붉게 떠오르고(심장 박동 두 번) → 박쥐 떼가 쏟아져 나오고 → 핏방울이 렌즈에 튀어 흘러내린다
const moonSprite = (make) => cached(make, 'moon', () => paint(make, 384, 384, (g) => {
  const c = 192;
  const R = 186;
  g.save();
  g.beginPath();
  g.arc(c, c, R, 0, TAU);
  g.clip();
  const face = g.createRadialGradient(c * 0.78, c * 0.7, 10, c, c, R * 1.05);
  face.addColorStop(0, '#ff9a82');
  face.addColorStop(0.28, '#ee2a32');
  face.addColorStop(0.7, '#a1000f');
  face.addColorStop(1, '#4d0008');
  g.fillStyle = face;
  g.fillRect(0, 0, 384, 384);
  const r = seeded(5);
  for (let i = 0; i < 11; i += 1) { // 달의 바다(어두운 얼룩)
    const x = c + (r() - 0.5) * R * 1.5;
    const y = c + (r() - 0.5) * R * 1.5;
    const rr = R * between(r, 0.07, 0.2);
    const m = g.createRadialGradient(x, y, 0, x, y, rr);
    m.addColorStop(0, 'rgba(60,0,8,.5)');
    m.addColorStop(0.7, 'rgba(60,0,8,.3)');
    m.addColorStop(1, 'rgba(60,0,8,0)');
    g.fillStyle = m;
    g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  const rim = g.createRadialGradient(c, c, R * 0.6, c, c, R);
  rim.addColorStop(0, 'rgba(20,0,3,0)');
  rim.addColorStop(1, 'rgba(20,0,3,.55)');
  g.fillStyle = rim;
  g.fillRect(0, 0, 384, 384);
  g.restore();
  g.strokeStyle = 'rgba(255,170,150,.4)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(c, c, R - 1, 0, TAU);
  g.stroke();
}));

/** 박쥐 한 마리 (원점 = 몸통, 날개 끝이 ±1, 위쪽이 -y). flap 0 = 날개를 치켜듦 · 1 = 내림 */
function batPath(g, flap) {
  const ty = -0.55 + flap * 1.0;
  g.beginPath();
  for (const s of [1, -1]) {
    g.moveTo(0.05 * s, -0.1);
    g.quadraticCurveTo(0.5 * s, ty - 0.22, s, ty);
    g.quadraticCurveTo(0.86 * s, ty + 0.2, 0.74 * s, ty * 0.5 + 0.22);
    g.quadraticCurveTo(0.66 * s, ty * 0.35 + 0.4, 0.5 * s, ty * 0.3 + 0.3);
    g.quadraticCurveTo(0.4 * s, ty * 0.2 + 0.46, 0.24 * s, 0.26);
    g.quadraticCurveTo(0.12 * s, 0.36, 0.04 * s, 0.3);
    g.closePath();
  }
  g.moveTo(-0.1, -0.3); // 귀 · 머리 · 몸통
  g.lineTo(-0.05, -0.17);
  g.lineTo(0, -0.2);
  g.lineTo(0.05, -0.17);
  g.lineTo(0.1, -0.3);
  g.lineTo(0.13, -0.05);
  g.quadraticCurveTo(0.13, 0.28, 0, 0.5);
  g.quadraticCurveTo(-0.13, 0.28, -0.13, -0.05);
  g.closePath();
}

/** 핏자국 하나의 생김새 (R = 덩어리 반지름) */
function makeSplat(r, R, S) {
  const n = 22;
  const body = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const rad = R * (i % 2 ? between(r, 0.55, 0.78) : between(r, 0.8, 1.15));
    return [Math.cos(a) * rad, Math.sin(a) * rad];
  });
  return {
    R,
    body,
    spikes: Array.from({ length: 10 }, () => ({ a: r() * TAU, len: R * between(r, 1.1, 2.1), w: R * between(r, 0.06, 0.13) })),
    dots: Array.from({ length: 18 }, () => ({ a: r() * TAU, d: R * between(r, 1.15, 2.6), s: R * between(r, 0.03, 0.1) })),
    drips: Array.from({ length: 3 + Math.floor(r() * 3) }, () => ({ x: R * between(r, -0.55, 0.55), len: S * between(r, 0.14, 0.5), w: R * between(r, 0.075, 0.12), delay: between(r, 0.08, 0.3), run: between(r, 0.45, 0.8) })),
  };
}
function blobPath(g, body) {
  const last = body.at(-1);
  g.beginPath();
  g.moveTo((last[0] + body[0][0]) / 2, (last[1] + body[0][1]) / 2);
  body.forEach((p, i) => {
    const q = body[(i + 1) % body.length];
    g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  });
  g.closePath();
}
const BLOOD = '#9b0018';

function bloodMoon(st, make) {
  const { w, h, S, D } = st;
  const moon = moonSprite(make);
  const corona = glow(make, '255,36,46');
  const r = seeded(11);
  const R = Math.min(w * 0.5, h * 0.36);
  const mx = w / 2;
  const my0 = h * 0.64;
  const my1 = h * 0.4;
  const beats = [0.34, 0.62]; // 달이 두근 — 소리의 심장 박동과 맞춘다
  const bats = Array.from({ length: 18 }, () => ({ at: between(r, 0.3, 0.64), ang: r() * TAU, life: between(r, 0.5, 0.78), hz: between(r, 8, 12), ph: r() * TAU, size: between(r, 0.7, 1.3), bend: between(r, -0.5, 0.5) }));
  const hits = [[0.15, 0.3, 0.31, 0.23, 13], [0.28, 0.76, 0.52, 0.27, 29], [0.42, 0.44, 0.78, 0.24, 41], [0.54, 0.86, 0.2, 0.17, 59], [0.6, 0.12, 0.62, 0.18, 71]]
    .map(([at, fx, fy, size, seed]) => ({ at, x: fx * w, y: fy * h, ...makeSplat(seeded(seed), S * size * 0.62, S) }));

  const drawSplat = (g, sp, x, y, tau) => {
    const grow = outBack(clamp(tau / 0.11));
    st.at(g, x, y, 0, grow);
    blobPath(g, sp.body);
    g.fillStyle = BLOOD;
    g.fill();
    g.beginPath();
    for (const s of sp.spikes) {
      const bx = Math.cos(s.a) * sp.R * 0.55;
      const by = Math.sin(s.a) * sp.R * 0.55;
      g.moveTo(bx - Math.sin(s.a) * s.w, by + Math.cos(s.a) * s.w);
      g.lineTo(Math.cos(s.a) * s.len, Math.sin(s.a) * s.len);
      g.lineTo(bx + Math.sin(s.a) * s.w, by - Math.cos(s.a) * s.w);
      g.closePath();
      g.moveTo(Math.cos(s.a) * s.len + s.w * 0.8, Math.sin(s.a) * s.len);
      g.arc(Math.cos(s.a) * s.len, Math.sin(s.a) * s.len, s.w * 0.8, 0, TAU);
    }
    for (const d of sp.dots) {
      g.moveTo(Math.cos(d.a) * d.d + d.s, Math.sin(d.a) * d.d);
      g.arc(Math.cos(d.a) * d.d, Math.sin(d.a) * d.d, d.s, 0, TAU);
    }
    g.fill();
    g.translate(-sp.R * 0.1, -sp.R * 0.12); // 젖은 듯한 안쪽 밝은 결 + 하이라이트
    g.scale(0.72, 0.72);
    blobPath(g, sp.body);
    g.globalAlpha = 0.75;
    g.fillStyle = '#d11a30';
    g.fill();
    g.globalAlpha = 0.3;
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(-sp.R * 0.2, -sp.R * 0.3, sp.R * 0.22, sp.R * 0.09, -0.6, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    st.base(g);
    g.lineCap = 'round';
    for (const d of sp.drips) { // 흘러내리는 줄기 + 끝의 방울
      const run = tau - d.delay;
      if (run <= 0) continue;
      const len = d.len * outCubic(clamp(run / d.run));
      const sx = x + d.x * grow;
      const sy = y + sp.R * 0.45 * grow;
      g.strokeStyle = BLOOD;
      g.lineWidth = d.w * 2 * grow;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx, sy + len);
      g.stroke();
      g.fillStyle = '#bb1128';
      g.beginPath();
      g.arc(sx, sy + len, d.w * 1.15 * grow, 0, TAU);
      g.fill();
    }
  };

  return {
    frame(g, t) {
      st.reset(g);
      const rise = outCubic(seg(t, 0.06, 0.55));
      const pulse = beats.reduce((sum, b) => sum + Math.exp(-(((t - b) / 0.06) ** 2)), 0);
      const scale = (0.78 + 0.22 * rise + 0.07 * seg(t, 0.5, 1.3)) * (1 + 0.04 * pulse);
      const my = my0 + (my1 - my0) * rise;
      const alpha = seg(t, 0.06, 0.2);
      g.globalCompositeOperation = 'lighter';
      st.light(g, corona, mx, my, R * 4.6 * scale, alpha * (0.6 + 0.3 * pulse));
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = alpha;
      st.at(g, mx, my);
      g.drawImage(moon, -R * scale, -R * scale, R * 2 * scale, R * 2 * scale);
      g.fillStyle = '#070004';
      for (const b of bats) { // 달에서 쏟아져 나오며 점점 커진다 (카메라 쪽으로 날아온다)
        const tau = t - b.at;
        if (tau <= 0 || tau >= b.life) continue;
        const u = tau / b.life;
        const dist = R * 0.25 + D * 0.62 * u ** 1.5;
        const x = mx + Math.cos(b.ang) * dist - Math.sin(b.ang) * b.bend * dist * 0.28;
        const y = my + Math.sin(b.ang) * dist + Math.cos(b.ang) * b.bend * dist * 0.28;
        const size = S * (0.05 + 0.2 * u ** 1.7) * b.size;
        g.globalAlpha = Math.min(1, tau / 0.05);
        st.at(g, x, y, b.ang + Math.PI / 2 + b.bend * 0.5, size);
        batPath(g, 0.5 + 0.5 * Math.sin(TAU * b.hz * tau + b.ph));
        g.fill();
      }
      g.globalAlpha = 1;
      for (const hit of hits) {
        const tau = t - hit.at;
        if (tau > 0) drawSplat(g, hit, hit.x, hit.y, tau);
      }
    },
  };
}

// ═════════════════════ 골드 러시 처형 ═════════════════════
// 황금 섬광 폭발 → 황동 실탄 · 탄피 · 반짝임이 분수처럼 솟았다가 쏟아진다
const raysSprite = (make) => cached(make, 'rays', () => paint(make, 512, 512, (g) => {
  g.translate(256, 256);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(255,236,160,.95)');
  gr.addColorStop(0.4, 'rgba(255,200,70,.45)');
  gr.addColorStop(1, 'rgba(255,180,40,0)');
  g.fillStyle = gr;
  for (let i = 0; i < 22; i += 1) {
    const a = (i * TAU) / 22;
    const half = (TAU / 22) * 0.17;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a - half) * 268, Math.sin(a - half) * 268);
    g.lineTo(Math.cos(a + half) * 268, Math.sin(a + half) * 268);
    g.closePath();
    g.fill();
  }
}));
// 탄두가 달린 황동 실탄 (위가 탄두 · 아래가 탄피) — 탄두 색만 다르다
const ROUNDS = [['#c8693a', '#f0a070', '#6a2f12'], ['#c8693a', '#f0a070', '#6a2f12'], ['#d5dbe4', '#ffffff', '#6b7484'], ['#ffd75a', '#fff6c8', '#946508'], ['#8a8f9a', '#d9dee6', '#3a3f4a']];
const roundSprite = (make, [tip, light, deep]) => cached(make, `round-${tip}-${light}`, () => paint(make, 40, 104, (g) => {
  const nose = g.createLinearGradient(0, 0, 40, 0);
  nose.addColorStop(0, deep);
  nose.addColorStop(0.35, light);
  nose.addColorStop(0.6, tip);
  nose.addColorStop(1, deep);
  g.fillStyle = nose;
  g.beginPath();
  g.moveTo(8, 42);
  g.quadraticCurveTo(8, 8, 20, 2);
  g.quadraticCurveTo(32, 8, 32, 42);
  g.closePath();
  g.fill();
  const body = g.createLinearGradient(0, 0, 40, 0);
  body.addColorStop(0, '#7a5208');
  body.addColorStop(0.3, '#fff0a8');
  body.addColorStop(0.55, '#e5ad2c');
  body.addColorStop(1, '#6e4806');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(8, 40);
  g.lineTo(32, 40);
  g.lineTo(36, 94);
  g.lineTo(4, 94);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(40,24,4,.55)'; // 탄두와 탄피가 맞물린 선
  g.fillRect(8, 40, 24, 2.4);
  g.fillStyle = '#c9951f'; // 밑의 테두리
  g.fillRect(1, 94, 38, 8);
  g.fillStyle = 'rgba(255,255,255,.45)';
  g.fillRect(4, 95, 6, 6);
}));

function goldRush(st, make) {
  const { w, h, S, D } = st;
  const rays = raysSprite(make);
  const flare = glow(make, '255,205,80');
  const sparkle = star(make);
  const sprites = ROUNDS.map((c) => roundSprite(make, c));
  const r = seeded(23);
  const cx = w / 2;
  const cy = h * 0.5;
  const hu = h * 0.9; // 세로 속도의 단위
  const g0 = hu * 3.4; // 중력
  const dia = clamp(S * 0.09, 26, 56);
  const items = Array.from({ length: 62 }, (_, i) => {
    const casing = i % 3 === 2;
    return {
      casing,
      sprite: casing ? null : sprites[Math.floor(r() * sprites.length)],
      at: i < 22 ? between(r, 0.02, 0.08) : between(r, 0.05, 0.36), // 처음에 한꺼번에 터지고, 이어서 솟는다
      vx: (r() - 0.5) * w * 1.15,
      vy: -hu * between(r, 0.55, 1.45),
      size: dia * between(r, 0.8, 1.3),
      ph: r() * TAU,
      hz: between(r, 1.5, 3.3),
      spin: (r() - 0.5) * 9,
      rot: r() * TAU,
      glint: r() < 0.4 ? between(r, 0.15, 0.85) : -1,
    };
  });
  const twinkles = Array.from({ length: 30 }, () => ({ x: cx + (r() - 0.5) * w * 0.95, y: cy + (r() - 0.5) * h * 0.8, at: between(r, 0.08, 1.05), size: S * between(r, 0.05, 0.14), rot: r() * 1.2 }));

  return {
    frame(g, t) {
      st.reset(g);
      g.globalCompositeOperation = 'lighter';
      const fade = 1 - seg(t, 0.92, 1.28);
      st.light(g, rays, cx, cy, D * 1.12, 0.46 * seg(t, 0.02, 0.12) * fade, t * 0.3); // 천천히 도는 빛줄기
      st.light(g, flare, cx, cy, S * (0.5 + 1.6 * outCubic(seg(t, 0, 0.3))), (1 - seg(t, 0, 0.34)) * 1.2 + 0.45 * fade * seg(t, 0.1, 0.3)); // 폭발의 중심 빛
      const burst = 1 - seg(t, 0, 0.2); // 여덟 갈래 섬광
      st.light(g, sparkle, cx, cy, S * (0.5 + 1.8 * outCubic(seg(t, 0, 0.2))), burst);
      st.light(g, sparkle, cx, cy, S * (0.4 + 1.4 * outCubic(seg(t, 0, 0.2))), burst * 0.9, Math.PI / 4);
      for (const [from, speed] of [[0.02, 1], [0.12, 0.8]]) { // 퍼지는 충격파
        const u = seg(t, from, from + 0.5);
        if (u <= 0 || u >= 1) continue;
        st.base(g);
        g.globalAlpha = (1 - u) * 0.9 * speed;
        g.strokeStyle = '#ffd75a';
        g.lineWidth = 2 + 11 * (1 - u);
        g.beginPath();
        g.arc(cx, cy, outCubic(u) * D * 0.55 * speed, 0, TAU);
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      for (const it of items) {
        const tau = t - it.at;
        if (tau <= 0) continue;
        const x = cx + it.vx * tau;
        const y = cy + it.vy * tau + 0.5 * g0 * tau * tau;
        if (y > h + it.size) continue;
        const flip = Math.max(0.14, Math.abs(Math.cos(it.ph + TAU * it.hz * tau)));
        const rot = it.rot + it.spin * tau;
        g.globalAlpha = Math.min(1, tau / 0.04) * fade;
        if (it.casing) { // 황금 탄피: 돌면서 떨어지는 작은 원통
          const len = it.size * 1.15;
          st.at(g, x, y, rot);
          g.fillStyle = '#d99b22';
          g.fillRect(-len * 0.17, -len / 2, len * 0.34, len);
          g.fillStyle = '#ffe48a';
          g.fillRect(-len * 0.17, -len / 2, len * 0.11, len);
          g.fillStyle = '#9c6a10';
          g.fillRect(-len * 0.22, len / 2 - len * 0.14, len * 0.44, len * 0.14);
        } else { // 탄두 달린 실탄: 빙글 돌며 떨어진다
          const len = it.size * 1.9;
          st.at(g, x, y, rot, 1, flip);
          g.drawImage(it.sprite, -len * 0.19, -len / 2, len * 0.385, len);
        }
      }
      g.globalCompositeOperation = 'lighter';
      for (const it of items) { // 뒤집히는 순간의 반짝임
        const u = (t - it.at - it.glint) / 0.2;
        if (it.glint < 0 || u <= 0 || u >= 1) continue;
        const x = cx + it.vx * (t - it.at);
        const y = cy + it.vy * (t - it.at) + 0.5 * g0 * (t - it.at) ** 2;
        st.light(g, sparkle, x, y, it.size * 2.2 * Math.sin(u * Math.PI), fade, it.rot);
      }
      for (const s of twinkles) {
        const u = (t - s.at) / 0.34;
        if (u > 0 && u < 1) st.light(g, sparkle, s.x, s.y, s.size * Math.sin(u * Math.PI), fade, s.rot + u);
      }
    },
  };
}

// ═════════════════════ 사신의 심판 ═════════════════════
// 초승달 베기 → 화면이 갈라져 벌어진다 → 틈으로 영혼이 올라간다 → 쾅 닫힌다
/** 베는 선: 오른쪽 위 → 왼쪽 아래의 초승달 곡선(2차 베지어). 화면 밖에서 시작해 화면 밖에서 끝난다 */
export function reaperCut(w, h) {
  const D = Math.hypot(w, h);
  const A = [w * 1.1, -h * 0.1];
  const B = [-w * 0.1, h * 1.1];
  const nx = h / D; // 선에 수직인 단위 벡터 (오른쪽 아래 쪽)
  const ny = w / D;
  const K = [(A[0] + B[0]) / 2 + nx * D * 0.14, (A[1] + B[1]) / 2 + ny * D * 0.14];
  const at = (s) => {
    const q = 1 - s;
    return [q * q * A[0] + 2 * q * s * K[0] + s * s * B[0], q * q * A[1] + 2 * q * s * K[1] + s * s * B[1]];
  };
  const tangent = (s) => {
    const dx = 2 * (1 - s) * (K[0] - A[0]) + 2 * s * (B[0] - K[0]);
    const dy = 2 * (1 - s) * (K[1] - A[1]) + 2 * s * (B[1] - K[1]);
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  return { w, h, D, nx, ny, at, tangent, gap: D * 0.05 };
}
/** 갈라진 두 쪽의 clip-path (퍼센트) — 곡선을 경계로 위쪽 · 아래쪽 */
export function reaperHalves(w, h, steps = 14) {
  const cut = reaperCut(w, h);
  const pct = ([x, y]) => `${(Math.round((x / w) * 1000) / 10)}% ${(Math.round((y / h) * 1000) / 10)}%`;
  const line = Array.from({ length: steps + 1 }, (_, i) => pct(cut.at(i / steps)));
  return {
    a: `polygon(${[...line, pct([-w * 0.3, h * 1.3]), pct([-w * 0.3, -h * 0.3]), pct([w * 1.3, -h * 0.3])].join(', ')})`,
    b: `polygon(${[...line, pct([-w * 0.3, h * 1.3]), pct([w * 1.3, h * 1.3]), pct([w * 1.3, -h * 0.3])].join(', ')})`,
    nx: Math.round(cut.nx * 1000) / 1000,
    ny: Math.round(cut.ny * 1000) / 1000,
    gap: Math.round(cut.gap),
  };
}
// 두 쪽이 벌어진 정도(틈 = gap × 값) — finishers.css 의 fn-sy-a / fn-sy-b 키프레임과 같다
export const REAPER_GAP = Object.freeze([[0, 0], [0.273, 0], [0.338, 1.24], [0.442, 1], [0.962, 1.12], [1.092, 1], [1.157, 0], [1.3, 0]]);

function ribbon(g, cut, s0, s1, width, scale, n = 20) { // 곡선을 따라 폭이 달라지는 띠
  const left = [];
  const right = [];
  for (let i = 0; i <= n; i += 1) {
    const s = s0 + ((s1 - s0) * i) / n;
    const [x, y] = cut.at(s);
    const [tx, ty] = cut.tangent(s);
    const v = width(s) * scale;
    left.push([x - ty * v, y + tx * v]);
    right.push([x + ty * v, y - tx * v]);
  }
  g.beginPath();
  left.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  for (let i = right.length - 1; i >= 0; i -= 1) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
  g.fill();
}
function strip(g, cut, s1, wide, n = 20) { // 곡선을 법선 방향으로 벌린 틈
  const [nx, ny] = [cut.nx, cut.ny];
  g.beginPath();
  for (let i = 0; i <= n; i += 1) {
    const [x, y] = cut.at((s1 * i) / n);
    if (i) g.lineTo(x - (nx * wide) / 2, y - (ny * wide) / 2);
    else g.moveTo(x - (nx * wide) / 2, y - (ny * wide) / 2);
  }
  for (let i = n; i >= 0; i -= 1) {
    const [x, y] = cut.at((s1 * i) / n);
    g.lineTo(x + (nx * wide) / 2, y + (ny * wide) / 2);
  }
  g.closePath();
  g.fill();
}

function reaper(st, make) {
  const { w, h, S } = st;
  const cut = reaperCut(w, h);
  const soul = glow(make, '176,150,255');
  const white = glow(make, '240,232,255');
  const r = seeded(31);
  const sparks = Array.from({ length: 60 }, () => {
    const u = r();
    const [x, y] = cut.at(u);
    const [tx, ty] = cut.tangent(u);
    const side = r() < 0.5 ? -1 : 1;
    const along = between(r, -0.7, 0.7);
    const dx = cut.nx * side + tx * along;
    const dy = cut.ny * side + ty * along;
    const len = Math.hypot(dx, dy);
    return { x, y, ts: 0.2 + 0.09 * u + r() * 0.02, dx: dx / len, dy: dy / len, v: cut.D * between(r, 0.25, 1.05), life: between(r, 0.3, 0.75), hot: r() < 0.45, width: between(r, 1.4, 2.6) };
  });
  const souls = Array.from({ length: 16 }, () => {
    const [x, y] = cut.at(between(r, 0.12, 0.88));
    return { x, y, ts: between(r, 0.38, 0.85), rise: h * between(r, 0.1, 0.3), sway: S * between(r, 0.015, 0.04), hz: between(r, 3, 6), ph: r() * TAU, life: between(r, 0.5, 0.8), size: S * between(r, 0.04, 0.075) };
  });
  const bladeWidth = (s) => S * 0.075 * Math.sin(Math.PI * s) ** 0.8;

  return {
    frame(g, t) {
      st.reset(g);
      g.globalCompositeOperation = 'lighter';
      const head = inOut(seg(t, 0.2, 0.29)); // 베는 끝이 지나간 길이 (0 ~ 1)
      const gap = lerpTable(t, REAPER_GAP) * cut.gap;
      const close = Math.exp(-(((t - 1.16) / 0.045) ** 2)); // 쾅 닫히는 순간의 번쩍임
      const fade = 1 - seg(t, 1.05, 1.28);
      // 예고: 가느다란 찬 빛이 먼저 그어진다
      const hint = 0.6 * seg(t, 0.1, 0.19) * (1 - seg(t, 0.2, 0.23));
      if (hint > 0.01) {
        st.base(g);
        g.globalAlpha = hint;
        g.strokeStyle = '#e8e0ff';
        g.lineWidth = 1.6;
        g.beginPath();
        for (let i = 0; i <= 24; i += 1) {
          const [x, y] = cut.at(i / 24);
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.stroke();
      }
      if (head > 0) { // 칼날의 궤적: 끝이 두껍고 꼬리로 갈수록 가늘다
        const tail = Math.max(0, head - 0.62);
        const trail = 1 - seg(t, 0.3, 0.52);
        const taper = (s) => bladeWidth(s) * clamp((s - tail) / Math.max(0.0001, head - tail)) ** 0.75;
        if (trail > 0.01) {
          st.base(g);
          for (const [scale, color, a] of [[1.9, 'rgb(120,86,255)', 0.3], [1, 'rgb(205,186,255)', 0.7], [0.36, 'rgb(255,255,255)', 1]]) {
            g.globalAlpha = a * trail;
            g.fillStyle = color;
            ribbon(g, cut, tail, head, taper, scale);
          }
        }
        if (head < 1 || t < 0.4) { // 끝에서 터지는 빛
          const [hx, hy] = cut.at(head);
          st.light(g, white, hx, hy, S * 0.5, 1 - seg(t, 0.3, 0.4));
        }
      }
      // 갈라진 틈에서 새어 나오는 빛
      if (head > 0) {
        const glowLevel = (0.3 + 0.7 * (1 - seg(t, 0.3, 0.95))) * fade + close * 0.9;
        st.base(g);
        for (const [mul, min, color, a] of [[1.6, 0.05, 'rgb(122,88,255)', 0.34], [1, 0.022, 'rgb(205,186,255)', 0.8], [0.4, 0.008, 'rgb(255,255,255)', 1]]) {
          g.globalAlpha = Math.min(1, a * glowLevel);
          g.fillStyle = color;
          strip(g, cut, head, gap * mul + S * min);
        }
      }
      for (const sp of sparks) { // 베는 순간 튀는 파편
        const tau = t - sp.ts;
        if (tau <= 0 || tau >= sp.life) continue;
        const run = (sp.v * (1 - Math.exp(-3 * tau))) / 3;
        const x = sp.x + sp.dx * run;
        const y = sp.y + sp.dy * run;
        const len = 5 + sp.v * 0.045 * Math.exp(-3 * tau);
        st.base(g);
        g.globalAlpha = (1 - tau / sp.life) * fade;
        g.strokeStyle = sp.hot ? '#ffffff' : '#b99cff';
        g.lineWidth = sp.width;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x - sp.dx * len, y - sp.dy * len);
        g.lineTo(x, y);
        g.stroke();
      }
      for (const s of souls) { // 틈으로 올라가는 영혼
        const tau = t - s.ts;
        if (tau <= 0 || tau >= s.life) continue;
        for (let k = 0; k < 3; k += 1) {
          const back = tau - k * 0.035;
          if (back <= 0) continue;
          const u = back / s.life;
          st.light(g, soul, s.x + Math.sin(back * s.hz + s.ph) * s.sway, s.y - s.rise * u, s.size * (1 - k * 0.22) * (0.6 + 0.4 * Math.sin(Math.PI * u)), Math.sin(Math.PI * u) * 0.9 * (1 - k * 0.28) * fade);
        }
        const u = tau / s.life;
        st.light(g, white, s.x + Math.sin(tau * s.hz + s.ph) * s.sway, s.y - s.rise * u, s.size * 0.4, Math.sin(Math.PI * u) * 0.85 * fade);
      }
    },
  };
}

// ═════════════════════ 낙뢰 처형 ═════════════════════
// 하늘이 하얗게 갈라지며 번개가 내리꽂힌다(세 줄기가 잇달아) → 충격파 · 불꽃 · 사방으로 튀는 전류 → 빗줄기 속에 사그라든다
const wrap = (v, m) => ((v % m) + m) % m;
/** 번개 줄기: 시작에서 끝까지 중점을 옆으로 어긋나게 꺾어 간다 (같은 씨앗 → 같은 모양) */
function boltPath(r, [x0, y0], [x1, y1], jag, levels = 6) {
  let pts = [[x0, y0], [x1, y1]];
  let amp = jag;
  for (let level = 0; level < levels; level += 1) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i += 1) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const off = (r() - 0.5) * amp;
      next.push([(ax + bx) / 2 - ((by - ay) / len) * off, (ay + by) / 2 + ((bx - ax) / len) * off], pts[i]);
    }
    pts = next;
    amp *= 0.55;
  }
  return pts;
}
/** 점들 중 앞의 count 개를 한 획으로 이어 그린다 (이미 beginPath 한 경로에 덧붙인다) */
function trace(g, pts, count) {
  const n = Math.max(2, Math.min(pts.length, Math.ceil(count)));
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < n; i += 1) g.lineTo(pts[i][0], pts[i][1]);
}

function thunder(st, make) {
  const { w, h, S, D } = st;
  const flare = glow(make, '150,190,255');
  const core = glow(make, '255,255,255');
  const r = seeded(41);
  const cx = w / 2;
  const cy = h * 0.52;
  const strikes = [[0.02, cx + (r() - 0.5) * w * 0.12, -h * 0.05, 0.5], [0.13, w * 0.22, -h * 0.05, 0.36], [0.26, w * 0.78, -h * 0.05, 0.3]].map(([at, x, y, life]) => {
    const main = boltPath(r, [x, y], [cx, cy], S * 0.22);
    const branches = Array.from({ length: 5 }, (_, i) => {
      const idx = Math.floor(main.length * between(r, 0.12 + i * 0.1, 0.22 + i * 0.12));
      const [bx, by] = main[Math.min(idx, main.length - 2)];
      const side = r() < 0.5 ? -1 : 1;
      return { idx, t0: between(r, 0.02, 0.05), pts: boltPath(r, [bx, by], [bx + side * w * between(r, 0.1, 0.26), by + h * between(r, 0.08, 0.24)], S * 0.1, 4) };
    });
    return { at, life, main, branches };
  });
  const rain = Array.from({ length: 70 }, () => ({ x: r() * w * 1.2, y: r() * h * 1.1, v: h * between(r, 1.6, 2.6), len: S * between(r, 0.04, 0.1) }));
  const sparks = Array.from({ length: 38 }, (_, i) => {
    const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.7;
    const speed = S * between(r, 0.6, 1.7);
    return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, at: between(r, 0.04, 0.1), kind: i % 3 };
  });
  const arcs = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * TAU + r() * 0.5;
    const reach = S * between(r, 0.22, 0.5);
    return { at: between(r, 0.07, 0.2), ph: r() * 3, pts: boltPath(r, [cx, cy], [cx + Math.cos(a) * reach, cy + Math.sin(a) * reach * 0.62], S * 0.09, 4) };
  });
  const COLORS = ['#ffffff', '#bcd4ff', '#ffd75a'];

  return {
    frame(g, t) {
      st.reset(g);
      g.globalCompositeOperation = 'lighter';
      g.lineJoin = 'round';
      g.lineCap = 'round';
      const fade = 1 - seg(t, 0.9, 1.28);
      // 빗줄기: 비스듬히 쏟아진다 (한 번에 그린다)
      g.globalAlpha = 0.3 * fade * seg(t, 0, 0.1);
      g.strokeStyle = '#b8ceff';
      g.lineWidth = Math.max(1, S * 0.003);
      g.beginPath();
      for (const d of rain) {
        const x = wrap(d.x - d.v * 0.28 * t, w * 1.2) - w * 0.1;
        const y = wrap(d.y + d.v * t, h * 1.1) - h * 0.05;
        g.moveTo(x, y);
        g.lineTo(x - d.len * 0.28, y + d.len);
      }
      g.stroke();
      // 번개 줄기들: 위에서 아래로 뻗고 → 깜빡이며 사그라든다
      for (const s of strikes) {
        const u = t - s.at;
        if (u < 0 || u > s.life) continue;
        const grow = seg(u, 0, 0.055);
        const power = lerpTable(u, [[0, 1], [0.05, 0.9], [0.09, 1], [0.15, 0.4], [0.2, 0.75], [s.life, 0]]) * fade;
        for (const [width, color, alpha] of [[S * 0.06, '#4f7dff', 0.2], [S * 0.026, '#9fc0ff', 0.55], [S * 0.009, '#ffffff', 1]]) {
          g.strokeStyle = color;
          g.globalAlpha = alpha * power;
          g.lineWidth = width;
          g.beginPath();
          trace(g, s.main, s.main.length * grow);
          g.stroke();
          g.lineWidth = width * 0.42;
          g.beginPath();
          for (const b of s.branches) {
            if (grow * s.main.length < b.idx) continue;
            trace(g, b.pts, b.pts.length * seg(u, b.t0, b.t0 + 0.05));
          }
          g.stroke();
        }
      }
      // 떨어진 자리: 빛 · 충격파
      const hit = seg(t, 0.045, 0.4);
      st.light(g, flare, cx, cy, S * (0.5 + 1.5 * outCubic(hit)), (1 - seg(t, 0.045, 0.62)) * 1.2);
      st.light(g, core, cx, cy, S * (0.3 + 0.4 * hit), (1 - seg(t, 0.045, 0.24)) * 1.1);
      st.base(g);
      for (const from of [0.05, 0.16]) {
        const u = seg(t, from, from + 0.5);
        if (u <= 0 || u >= 1) continue;
        g.globalAlpha = (1 - u) * 0.85;
        g.strokeStyle = '#a9c6ff';
        g.lineWidth = 2 + 9 * (1 - u);
        g.beginPath();
        g.ellipse(cx, cy, outCubic(u) * D * 0.5, outCubic(u) * D * 0.31, 0, 0, TAU);
        g.stroke();
      }
      // 사방으로 튀는 전류 (깜빡깜빡)
      g.strokeStyle = '#e4f0ff';
      g.lineWidth = Math.max(1, S * 0.006);
      g.globalAlpha = 0.9 * fade * (1 - seg(t, 0.55, 0.95));
      g.beginPath();
      for (const a of arcs) {
        const u = t - a.at;
        if (u < 0 || Math.floor(u * 24 + a.ph) % 3 === 0) continue;
        trace(g, a.pts, a.pts.length * seg(u, 0, 0.06));
      }
      g.stroke();
      // 불꽃: 위로 튀어 올랐다 떨어진다
      const gravity = S * 3.2;
      for (const kind of [0, 1, 2]) {
        g.strokeStyle = COLORS[kind];
        g.lineWidth = Math.max(1.4, S * 0.007);
        g.globalAlpha = fade;
        g.beginPath();
        for (const p of sparks) {
          const tau = t - p.at;
          if (p.kind !== kind || tau <= 0 || tau > 0.62) continue;
          const x = cx + p.vx * tau;
          const y = cy + p.vy * tau + 0.5 * gravity * tau * tau;
          g.moveTo(x, y);
          g.lineTo(x - p.vx * 0.022, y - (p.vy + gravity * tau) * 0.022);
        }
        g.stroke();
      }
    },
  };
}

// ═════════════════════ 화이트 크리스마스 처형 ═════════════════════
// 눈보라가 휘몰아치고 큰 눈 결정이 피어나며 → 장식 구슬 · 금빛 별이 터져 나오고 → 위쪽 줄 전구가 하나씩 켜진다
const ORNAMENTS = [['#e0303a', '#ff9a9a', '#7a0f16'], ['#2ea35a', '#9af0b8', '#0d4a26'], ['#f2c14e', '#fff0b0', '#8a6212'], ['#dfe9f5', '#ffffff', '#7a8aa0'], ['#3a78e0', '#a8c8ff', '#12306e']];
const ornamentSprite = (make, [body, light, deep]) => cached(make, `orn-${body}`, () => paint(make, 72, 88, (g) => {
  g.fillStyle = '#d9b44a'; // 윗 꼭지
  g.fillRect(28, 8, 16, 12);
  g.strokeStyle = '#c9a23a';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(36, 8, 6, Math.PI, TAU);
  g.stroke();
  const ball = g.createRadialGradient(26, 44, 4, 36, 54, 34);
  ball.addColorStop(0, light);
  ball.addColorStop(0.38, body);
  ball.addColorStop(1, deep);
  g.fillStyle = ball;
  g.beginPath();
  g.arc(36, 54, 32, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.34)'; // 가운데 띠
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(36, 54, 32, 10, 0, 0.1, Math.PI - 0.1);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.6)'; // 윗 반사광
  g.lineWidth = 4;
  g.beginPath();
  g.arc(36, 54, 24, Math.PI * 1.08, Math.PI * 1.42);
  g.stroke();
}));
// 눈 결정 (여섯 갈래)
const crystalSprite = (make) => cached(make, 'crystal', () => paint(make, 256, 256, (g) => {
  g.translate(128, 128);
  g.lineCap = 'round';
  g.strokeStyle = '#ffffff';
  for (let i = 0; i < 6; i += 1) {
    g.save();
    g.rotate((i * TAU) / 6);
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -120);
    g.stroke();
    g.lineWidth = 4.5;
    for (const [y, len] of [[-44, 32], [-76, 24], [-102, 13]]) {
      g.beginPath();
      g.moveTo(-len * 0.8, y - len * 0.7);
      g.lineTo(0, y);
      g.lineTo(len * 0.8, y - len * 0.7);
      g.stroke();
    }
    g.restore();
  }
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(0, 0, 10, 0, TAU);
  g.fill();
}));
const gildedStar = (make) => cached(make, 'gilded-star', () => paint(make, 72, 72, (g) => {
  const fill = g.createLinearGradient(8, 8, 64, 64);
  fill.addColorStop(0, '#fff0a8');
  fill.addColorStop(0.5, '#f2c14e');
  fill.addColorStop(1, '#a9760f');
  g.fillStyle = fill;
  g.strokeStyle = '#7a5208';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 ? 15 : 33;
    g.lineTo(36 + Math.cos(a) * rad, 38 + Math.sin(a) * rad);
  }
  g.closePath();
  g.fill();
  g.stroke();
}));

function whiteXmas(st, make) {
  const { w, h, S } = st;
  const dot = glow(make, '255,255,255');
  const cold = glow(make, '160,205,255');
  const warm = glow(make, '255,214,140');
  const crystal = crystalSprite(make);
  const star5 = gildedStar(make);
  const balls = ORNAMENTS.map((c) => ornamentSprite(make, c));
  const lamps = ['255,80,80', '70,225,130', '255,205,90', '110,170,255'].map((c) => glow(make, c));
  const r = seeded(31);
  const cx = w / 2;
  const cy = h * 0.5;
  const flakes = Array.from({ length: 110 }, () => ({
    x: r() * w * 1.4, y: r() * h * 1.1, v: h * between(r, 0.5, 1.2), drift: w * between(r, 0.7, 1.5),
    size: S * between(r, 0.014, 0.045), ph: r() * TAU, hz: between(r, 2, 5), amp: S * between(r, 0.01, 0.035), big: r() < 0.13, spin: (r() - 0.5) * 3,
  }));
  const gravity = S * 2.5;
  const pieces = Array.from({ length: 18 }, (_, i) => {
    const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.7;
    const speed = S * between(r, 0.7, 1.55);
    return { star: i >= 11, sprite: balls[i % balls.length], at: between(r, 0.04, 0.1), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: S * between(r, 0.07, 0.115), ph: r() * TAU, spin: (r() - 0.5) * 7 };
  });
  const LAMPS = 9;
  const sag = (u) => h * (0.026 + 0.05 * Math.sin(Math.PI * u));

  return {
    frame(g, t) {
      st.reset(g);
      g.globalCompositeOperation = 'lighter';
      const fade = 1 - seg(t, 0.9, 1.28);
      const burst = seg(t, 0.02, 0.4);
      st.light(g, warm, cx, cy, S * (0.5 + 1.4 * outCubic(seg(t, 0, 0.3))), (1 - seg(t, 0, 0.34)) * 1.1); // 터지는 빛
      st.light(g, cold, cx, cy, S * (0.9 + 1.2 * burst), 0.55 * seg(t, 0.02, 0.15) * fade);
      st.light(g, crystal, cx, cy, S * (0.25 + 0.95 * outBack(burst)), 0.95 * seg(t, 0.02, 0.1) * (1 - seg(t, 0.5, 0.95)), t * 0.55); // 피어나는 눈 결정
      const wind = 1 - 0.38 * seg(t, 0.35, 1.3); // 눈보라는 점점 잦아든다
      for (const f of flakes) { // 눈송이: 바람에 쓸려 비스듬히
        const x = wrap(f.x - f.drift * t * wind, w * 1.4) - w * 0.2 + Math.sin(f.ph + f.hz * t) * f.amp;
        const y = wrap(f.y + f.v * t, h * 1.1) - h * 0.05;
        const a = (f.big ? 0.8 : 0.9) * seg(t, 0, 0.08) * fade;
        if (f.big) st.light(g, crystal, x, y, f.size * 3.4, a * 0.7, f.ph + f.spin * t);
        else st.light(g, dot, x, y, f.size * 2.3, a);
      }
      for (let i = 0; i < LAMPS; i += 1) { // 위쪽 줄 전구: 하나씩 켜지며 깜빡인다
        const u = (i + 0.5) / LAMPS;
        const on = seg(t, 0.1 + i * 0.03, 0.17 + i * 0.03);
        st.light(g, lamps[i % lamps.length], w * u, sag(u) + S * 0.02, S * 0.2, on * (0.62 + 0.38 * Math.sin(t * 13 + i * 1.7)) * fade);
      }
      g.globalCompositeOperation = 'source-over';
      st.base(g); // 줄
      g.globalAlpha = 0.7 * seg(t, 0.08, 0.2) * fade;
      g.strokeStyle = '#1a4a30';
      g.lineWidth = Math.max(1.5, S * 0.006);
      g.beginPath();
      g.moveTo(-4, sag(0));
      for (let i = 1; i <= 24; i += 1) g.lineTo((w + 8) * (i / 24) - 4, sag(i / 24));
      g.stroke();
      for (const p of pieces) { // 장식 구슬 · 금빛 별
        const tau = t - p.at;
        if (tau <= 0) continue;
        const x = cx + p.vx * tau;
        const y = cy + p.vy * tau + 0.5 * gravity * tau * tau;
        if (y > h + p.size) continue;
        g.globalAlpha = Math.min(1, tau / 0.04) * fade;
        if (p.star) {
          st.at(g, x, y, p.ph + p.spin * tau);
          g.drawImage(star5, -p.size * 0.5, -p.size * 0.5, p.size, p.size);
        } else {
          st.at(g, x, y, Math.sin(p.ph + tau * 5) * 0.35);
          g.drawImage(p.sprite, -p.size / 2, -p.size * 0.62, p.size, p.size * 1.22);
        }
      }
    },
  };
}

/** 캔버스 해상도 배율의 상한 (장면별) — 화면을 덮는 빛이 많은 골드 러시는 낮게 잡아 그리는 화소를 줄인다 */
export const SCENE_SCALE_CAP = Object.freeze({ finisher_blood_moon: 2, finisher_gold_rush: 1.3, finisher_reaper_scythe: 2, finisher_thunder: 1.5, finisher_white_xmas: 1.5 });

export const SCENES = Object.freeze({ finisher_blood_moon: bloodMoon, finisher_gold_rush: goldRush, finisher_reaper_scythe: reaper, finisher_thunder: thunder, finisher_white_xmas: whiteXmas });

/**
 * 연출 하나의 장면 | null (캔버스 장면이 없는 연출 · 모르는 id).
 * @param {string} id
 * @param {{ width: number, height: number, scale?: number, makeCanvas?: (w: number, h: number) => any }} size
 */
export function createScene(id, { width, height, scale = 1, makeCanvas = defaultCanvas }) {
  const build = SCENES[id];
  return build ? build(stage({ width, height, scale }), makeCanvas) : null;
}
