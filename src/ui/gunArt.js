/**
 * ODD ROULETTE - 골드 전용 총의 전용 그림 (크롬 실버 · 황금 피스메이커 · 사신의 리볼버 · 흑룡 · 지옥불 · 은하 성운). 색만 바꾼 스킨이 아니라 실루엣부터 따로 그린다.
 *
 *   installGunArt(svg)  인게임 총 SVG 에 그림을 한 번 심는다: 기본 총의 부품에는 class="gun-base" 를 붙이고, 전용 그림(.gun-art-*)을 얹는다.
 *     어느 그림을 보일지는 스킨의 CSS 변수(--art-base · --art-dragon …, display 값)가 정한다 → 상점 미리보기(총 SVG 복제)도 같은 방식.
 *   좌표계는 index.html 의 총과 같다: 총구 (298,129) · 실린더 중심 (141,134) · 손잡이 아래 y≈250. 미리보기에 잘리지 않게 x 56~342 · y 82~256 안에 그린다.
 *   기존 연출을 그대로 받는다: .gun-flutes(실린더 회전) · .muzzle-flash(발사 화염). 그라데이션 id 는 'gv-' 로 시작 (미리보기 복제 때 접미사를 붙인다).
 *   필터 · 블러는 쓰지 않는다 (모바일 WebView) — 빛은 반투명 그라데이션 · 겹친 선으로.
 */

const n1 = (v) => Math.round(v * 10) / 10;
const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
const vertical = (id, list) => `<linearGradient id="gv-${id}" x1="0" y1="0" x2="0" y2="1">${stops(list)}</linearGradient>`;
const diagonal = (id, list) => `<linearGradient id="gv-${id}" x1="0" y1="0" x2="1" y2="1">${stops(list)}</linearGradient>`;
const across = (id, list) => `<linearGradient id="gv-${id}" x1="0" y1="0" x2="1" y2="0">${stops(list)}</linearGradient>`;
const radial = (id, list, at = '') => `<radialGradient id="gv-${id}" ${at}>${stops(list)}</radialGradient>`;

/** 반짝임 · 불티 · 별처럼 여러 점: [x, y, r, 지연(초)] */
const dots = (list, cls, fill) => list.map(([x, y, r, d = 0]) => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="${fill}" style="animation-delay:${d}s"/>`).join('');
/** 네 갈래 반짝임 */
const sparkle = (x, y, s, fill, delay = 0) => `<path class="fx-twinkle" style="animation-delay:${delay}s" d="M${x} ${y - s}Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y}Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s}Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y}Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z" fill="${fill}"/>`;
/** 금속 위를 지나가는 광택 띠: clip 안에서 기울어진 밝은 띠가 흐른다 */
const sweep = (clip) => `<g clip-path="url(#gv-${clip})"><g transform="skewX(-20)"><rect class="fx-sweep" x="86" y="70" width="30" height="210" fill="url(#gv-sheen)"/></g></g>`;
const screw = (x, y, r, ring, dark) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ring}" stroke="${dark}" stroke-width=".8"/><path d="M${n1(x - r * 0.6)} ${n1(y + r * 0.35)}L${n1(x + r * 0.6)} ${n1(y - r * 0.35)}" stroke="${dark}" stroke-width="1"/>`;

/** 3차 베지에 구간들 → 중심선 위의 점 (x, y · 위쪽 법선 ux, uy · 진행 tx, ty · 전체에서의 위치 t) */
function spine(segments, per = 16) {
  const pts = [];
  segments.forEach(([a, b, c, d], s) => {
    for (let i = s ? 1 : 0; i <= per; i += 1) {
      const t = i / per;
      const m = 1 - t;
      const at = (k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k];
      const dv = (k) => 3 * m * m * (b[k] - a[k]) + 6 * m * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
      const len = Math.hypot(dv(0), dv(1)) || 1;
      const tx = dv(0) / len;
      const ty = dv(1) / len;
      pts.push({ x: at(0), y: at(1), tx, ty, ux: ty, uy: -tx });
    }
  });
  return pts.map((p, i) => ({ ...p, t: i / (pts.length - 1) }));
}
/** 굵기가 변하는 몸통의 외곽선 */
const ribbon = (pts, width, dx = 0, dy = 0) => {
  const side = (sign) => pts.map((p) => `${n1(p.x + p.ux * sign * width(p.t) / 2 + dx)} ${n1(p.y + p.uy * sign * width(p.t) / 2 + dy)}`);
  return `M${side(1).join('L')}L${side(-1).reverse().join('L')}Z`;
};

// ───────── 흑룡: 검붉은 옻칠 총열을 휘감은 황금 용이 총구를 문다 ─────────
function dragon() {
  const body = spine([
    [[146, 165], [166, 180], [182, 156], [193, 130]],
    [[193, 130], [204, 104], [224, 102], [234, 126]],
    [[234, 126], [243, 150], [258, 164], [267, 146]],
    [[267, 146], [274, 132], [268, 116], [283, 112]],
  ]);
  const width = (t) => 2.6 + 11.4 * Math.min(1, t * 1.5);
  const outline = ribbon(body, width);
  // 등지느러미: 뒤로 누운 가시
  const fins = body.filter((p, i) => i > 6 && i < body.length - 4 && i % 4 === 0).map((p) => {
    const w = width(p.t) / 2;
    const bx = p.x + p.ux * w;
    const by = p.y + p.uy * w;
    return `M${n1(bx - p.tx * 3.5)} ${n1(by - p.ty * 3.5)}L${n1(bx + p.ux * 7 - p.tx * 6)} ${n1(by + p.uy * 7 - p.ty * 6)}L${n1(bx + p.tx * 3.5)} ${n1(by + p.ty * 3.5)}Z`;
  }).join('');
  // 배 비늘: 아래쪽 마디
  const belly = body.filter((p, i) => i > 4 && i % 2 === 0).map((p) => {
    const w = width(p.t);
    return `M${n1(p.x - p.ux * w * 0.46)} ${n1(p.y - p.uy * w * 0.46)}L${n1(p.x - p.ux * w * 0.14)} ${n1(p.y - p.uy * w * 0.14)}`;
  }).join('');
  const glint = body.filter((p, i) => i > 8).map((p) => `${n1(p.x + p.ux * width(p.t) * 0.28)} ${n1(p.y + p.uy * width(p.t) * 0.28)}`);

  return `
  <ellipse cx="288" cy="130" rx="46" ry="44" fill="url(#gv-dr-aura)"/>
  <!-- 손잡이: 핏빛 옻칠 + 비늘 + 여의주를 쥔 발톱 -->
  <path d="M100 154L138 165L129 222Q126 246 106 251L80 250Q60 249 63 229L79 182Z" fill="url(#gv-dr-grip)" stroke="url(#gv-dr-gold)" stroke-width="2.2"/>
  <path d="M100 154L138 165L129 222Q126 246 106 251L80 250Q60 249 63 229L79 182Z" fill="url(#gv-dr-scales)"/>
  <path d="M98 160L82 184L68 228Q66 240 74 244" fill="none" stroke="#ffb3a0" stroke-opacity=".35" stroke-width="1.6"/>
  <path d="M63.500 230Q61 249 80 250L106 251Q123 247 128 228L119 233Q115 241 103 242L83 241Q73 240 72 229Z" fill="url(#gv-dr-gold)" stroke="#4a2f05" stroke-width=".8"/>
  <circle class="fx-pulse" cx="99" cy="203" r="17" fill="url(#gv-dr-pearl-glow)"/>
  <circle cx="99" cy="203" r="10.5" fill="url(#gv-dr-jewel)" stroke="#4a2f05" stroke-width=".8"/>
  <ellipse cx="95.500" cy="199" rx="3.4" ry="2.4" fill="#fff" opacity=".85" transform="rotate(-30 95.5 199)"/>
  <g fill="url(#gv-dr-gold)" stroke="#4a2f05" stroke-width=".7" stroke-linejoin="round">
    <path d="M85 194C89 184 104 182 114 190L108 190.500C113 194 115 199 114 205L110 196C103 189 93 189 88 197Z"/>
    <path d="M83 199C80 208 83 217 92 221L89 215C94 219 100 220 106 217L98 215C90 213 85 208 86 198Z"/>
    <path d="M113 206C116 214 110 223 101 225L105 219L99 221C106 215 109 211 108 204Z"/>
  </g>
  <!-- 방아쇠울 · 방아쇠 · 공이치기(용의 꼬리 모양) -->
  <path d="M128 164Q125 201 152 201Q173 200 171 164" fill="none" stroke="#3a2404" stroke-width="8" stroke-linecap="round"/>
  <path d="M128 164Q125 201 152 201Q173 200 171 164" fill="none" stroke="url(#gv-dr-gold)" stroke-width="5.4" stroke-linecap="round"/>
  <path d="M145 165C157 172 156 186 145 193C150 184 149 176 141 170Z" fill="url(#gv-dr-gold)" stroke="#3a2404" stroke-width=".8"/>
  <path d="M112 116L99 99C92 89 79 90 78 99C77 106 86 108 89 102C87 104 83 102 85 99C88 95 93 99 95 104L101 123Z" fill="url(#gv-dr-gold)" stroke="#3a2404" stroke-width="1"/>
  <!-- 프레임: 옻칠 + 금 테 + 당초 무늬 -->
  <path d="M99 112L116 104H172L183 113V150L172 158V168L133 170L122 177H105L98 160Z" fill="url(#gv-dr-lacquer)" stroke="url(#gv-dr-gold)" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M104 115L118 108H170L178 115V147L168 155V164L132 166L121 172H108L103 159Z" fill="none" stroke="#e8b53a" stroke-opacity=".45" stroke-width=".8"/>
  <path d="M104 162C106 153 118 153 118 160C118 166 109 167 109 161C109 158 113 157 114 160M118 160C124 150 134 158 140 164C146 170 156 170 160 163C163 157 171 156 172 162C172 168 165 168 165 163" fill="none" stroke="url(#gv-dr-gold)" stroke-width="1.5" stroke-linecap="round"/>
  ${screw(108, 146, 3, '#e8b53a', '#3a2404')}${screw(172, 142, 2.6, '#e8b53a', '#3a2404')}
  <!-- 총열: 팔각 총열 + 금 레일 -->
  <g class="gun-barrel-front">
    <path d="M176 114H288L297 121V146L287 154H182L176 146Z" fill="url(#gv-dr-lacquer)" stroke="url(#gv-dr-gold)" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M178 108H284L288 115H176Z" fill="url(#gv-dr-gold)" stroke="#3a2404" stroke-width=".8"/>
    <path d="M186 110.500h6v2.800h-6zM200 110.500h6v2.800h-6zM214 110.500h6v2.800h-6zM228 110.500h6v2.800h-6zM242 110.500h6v2.800h-6zM256 110.500h6v2.800h-6z" fill="#1a0a04"/>
    <path d="M180 121H292" stroke="#ffd7c8" stroke-opacity=".22" stroke-width="2.4"/>
    <path d="M182 148.500H286" stroke="url(#gv-dr-gold)" stroke-width="3"/>
    <path d="M184 128q8-7 16 0t16 0t16 0t16 0t16 0t16 0t16 0" fill="none" stroke="#a3141f" stroke-opacity=".8" stroke-width="2"/>
  </g>
  <!-- 용의 몸통: 그림자 → 금빛 → 비늘 → 배 마디 → 등지느러미 -->
  <path d="${ribbon(body, width, 2.5, 4)}" fill="#000" opacity=".55"/>
  <path d="${fins}" fill="url(#gv-dr-fin)" stroke="#4a1204" stroke-width=".8" stroke-linejoin="round"/>
  <path d="${outline}" fill="url(#gv-dr-gold)" stroke="#3a2404" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="${outline}" fill="url(#gv-dr-skin)"/>
  <path d="${belly}" stroke="#fff0b4" stroke-width="1.500" stroke-linecap="round" opacity=".9"/>
  <path d="M${glint.join('L')}" fill="none" stroke="#fffbe2" stroke-width="1" stroke-linecap="round" opacity=".7"/>
  <!-- 앞발 두 개 -->
  <g stroke-linecap="round" fill="none">
    <path d="M203 118C200 128 204 135 209 139M254 156C262 152 266 146 265 138" stroke="#3a2404" stroke-width="6.4"/>
    <path d="M203 118C200 128 204 135 209 139M254 156C262 152 266 146 265 138" stroke="#eab83e" stroke-width="4.4"/>
  </g>
  <path d="M208 136C203 137 199 141 197 148C202 144 206 143 210 142ZM209 138C207 143 207 147 209 153C211 147 213 143 213 139ZM211 136C216 137 219 140 221 147C216 143 213 142 210 142ZM264 141C259 140 255 136 253 129C258 133 262 134 266 135ZM265 139C263 134 263 130 265 124C267 130 269 134 269 138ZM267 141C272 140 275 137 277 130C272 134 269 135 266 135Z" fill="url(#gv-dr-horn)" stroke="#3a2404" stroke-width=".9" stroke-linejoin="round"/>
  <!-- 용의 머리: 갈기 · 뿔 · 벌린 입(총구) -->
  <path d="M278 108C264 100 252 106 242 116C254 112 260 114 266 119C256 118 250 122 246 130C258 123 266 124 274 126ZM280 142C268 146 262 154 262 163C268 154 274 152 282 152Z" fill="url(#gv-dr-mane)"/>
  <path d="M284 105C276 96 264 93 250 96C262 99 270 104 276 113ZM291 103C288 94 279 88 266 87C275 92 279 99 283 108Z" fill="url(#gv-dr-horn)" stroke="#4a2f05" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M276 122H300V139H276Z" fill="#3a0206"/>
  <ellipse class="fx-pulse" cx="296" cy="130" rx="12" ry="11" fill="url(#gv-dr-throat)"/>
  <ellipse cx="297" cy="130" rx="4" ry="6.500" fill="#120002"/>
  <path d="M272 121C273 108 284 101 296 103C305 104 313 109 318 116L314 117C317 119 317 121 314 122L298 121L296 124L276 127Z" fill="url(#gv-dr-gold)" stroke="#3a2404" stroke-width="1.400" stroke-linejoin="round"/>
  <path d="M274 134L295 138L297 141L312 140L316 143L309 148C298 157 282 154 274 142Z" fill="url(#gv-dr-gold)" stroke="#3a2404" stroke-width="1.400" stroke-linejoin="round"/>
  <path d="M297 121l2.500 7 2.500-6.800zM304 121.500l2 5.500 2.500-5.200zM310 122l1.500 4 2-4zM298 139l2.500-7 2.500 7.400zM305 140l2-5.500 2.500 5.700zM282 125.500l1.800 4 2.200-4.600z" fill="#fffaf0" stroke="#8a6a30" stroke-width=".4"/>
  <path d="M278 113C283 107 291 106 297 110" fill="none" stroke="#6e4608" stroke-width="2.600" stroke-linecap="round"/>
  <ellipse cx="289" cy="113.500" rx="4.600" ry="3.200" fill="#fff2a8" stroke="#3a2404" stroke-width=".9"/>
  <ellipse class="fx-pulse" cx="289.500" cy="113.500" rx="1.600" ry="3" fill="#e3001b"/>
  <circle cx="311" cy="112" r="1.500" fill="#3a2404"/>
  <path d="M280 119q4-3 8 0M284 148q5 3 10 1M276 117q3-2 6 0" fill="none" stroke="#8a5a10" stroke-width="1"/>
  <g class="fx-bob" fill="none" stroke="url(#gv-dr-gold)" stroke-linecap="round">
    <path d="M314 114C324 111 332 103 330 94C329 88 322 88 323 94" stroke-width="1.800"/>
    <path d="M310 146C322 150 330 160 326 170C323 176 317 173 320 168" stroke-width="1.800"/>
  </g>
  <!-- 실린더: 금 띠 + 용의 눈 보석 -->
  <rect x="118" y="111" width="46" height="46" rx="9" fill="url(#gv-dr-lacquer)" stroke="url(#gv-dr-gold)" stroke-width="2.400"/>
  <g clip-path="url(#gv-cyl-clip)"><rect class="gun-flutes" x="118" y="40" width="46" height="400" fill="url(#gv-dr-flute)"/></g>
  <circle cx="141" cy="134" r="17" fill="#14040a" stroke="url(#gv-dr-gold)" stroke-width="3.400"/>
  <circle cx="141" cy="134" r="13.500" fill="none" stroke="#fff0b0" stroke-width=".8" stroke-dasharray="2 3.2"/>
  <path d="M129 134Q141 122 153 134Q141 146 129 134Z" fill="url(#gv-dr-eye)"/>
  <path class="fx-pulse" d="M141 126Q144.500 134 141 142Q137.500 134 141 126Z" fill="#120002"/>
  <circle cx="136.500" cy="130" r="1.600" fill="#fff" opacity=".9"/>
  ${sweep('dr-clip')}
  <g>${dots([[190, 100, 1.5, 0], [222, 94, 1.1, 0.7], [246, 104, 1.7, 1.3], [128, 98, 1.2, 0.4], [304, 99, 1.4, 1.8], [166, 188, 1.1, 1.1], [58, 214, 1.2, 0.2]], 'fx-rise', '#ffd86a')}</g>
  ${sparkle(236, 116, 6, '#fffbe6', 0.3)}${sparkle(121, 109, 4.500, '#fffbe6', 1.2)}${sparkle(84, 230, 4, '#fffbe6', 2)}
  <!-- 발사: 용의 숨결 -->
  <g class="muzzle-flash">
    <path d="M300 122C316 108 326 120 344 104C336 120 352 120 342 128C356 130 340 136 354 148C336 142 332 156 318 142C312 146 306 142 300 139Z" fill="url(#gv-dr-breath)"/>
    <path d="M300 126C312 120 320 126 332 118C328 128 338 129 328 133C336 138 324 138 330 146C316 138 308 140 300 135Z" fill="#fff6c0"/>
  </g>`;
}

// ───────── 지옥불: 뿔 달린 흑요석 대포 — 갈라진 틈으로 용암이 흐른다 ─────────
function inferno() {
  const CRACK = 'M104 168l9-13-5-11 10-9-4-11 10-9M170 155l-9-6-2-12-9-6M184 118l12 8 12-3M250 150l8-9 14 3 8-7M200 152l6-9-5-8M262 112l-6 9 6 7M86 232l10-15-5-13 13-14-3-15M96 217l15 4 7 12M91 204l-14-3-5-12';
  const FLOW = 'M184 133L200 128L214 136L232 127L250 135L268 128L292 132';
  const flame = (x, y, h, w, delay) => `<g class="fx-flame" style="animation-delay:${delay}s"><path d="M${x - w} ${y}C${x - w - 3} ${y - h * 0.45} ${x + w * 0.2} ${y - h * 0.5} ${x - w * 0.1} ${y - h}C${x + w} ${y - h * 0.65} ${x + w + 4} ${y - h * 0.3} ${x + w} ${y}Z" fill="url(#gv-in-flame)"/><path d="M${x - w * 0.45} ${y}C${x - w * 0.6} ${y - h * 0.3} ${x + w * 0.1} ${y - h * 0.3} ${x} ${y - h * 0.58}C${x + w * 0.55} ${y - h * 0.34} ${x + w * 0.6} ${y - h * 0.18} ${x + w * 0.45} ${y}Z" fill="#ffe58a"/></g>`;

  return `
  <ellipse class="fx-pulse" cx="250" cy="128" rx="92" ry="46" fill="url(#gv-in-aura)"/>
  <ellipse cx="98" cy="212" rx="52" ry="54" fill="url(#gv-in-aura)" opacity=".7"/>
  ${flame(196, 113, 17, 6, 0)}${flame(218, 111, 21, 8, 0.25)}${flame(244, 111, 18, 7, 0.1)}${flame(266, 112, 20, 8, 0.4)}${flame(142, 106, 13, 5, 0.3)}
  <!-- 손잡이: 깨진 흑요석 + 뼈 가시 -->
  <path d="M99 154L137 164L130 197L138 212L126 223L129 243L109 253L93 244L72 253L61 233L71 215L65 206L81 183Z" fill="url(#gv-in-rock)" stroke="#ff5a14" stroke-width="1.200" stroke-linejoin="round"/>
  <path d="M99 154L81 183L65 206L84 200L92 178ZM71 215L61 233L72 253L80 230ZM130 197L138 212L126 223L116 206Z" fill="#fff" opacity=".09"/>
  <path d="M72 253L66 258L70 244ZM109 253L116 258L114 245ZM93 244L92 257L100 247Z" fill="url(#gv-in-bone)" stroke="#3a2412" stroke-width=".6"/>
  <!-- 방아쇠울 · 뿔 방아쇠 · 뿔 공이치기 -->
  <path d="M129 166L127 189L141 203L162 199L173 182L170 165" fill="none" stroke="url(#gv-in-rock)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  <path class="fx-pulse" d="M132 167L131 188L143 199L160 196L169 181L167 167" fill="none" stroke="#ff6a14" stroke-width="1.200" stroke-linejoin="round"/>
  <path d="M146 165C158 173 157 188 144 196C150 185 149 176 141 170Z" fill="url(#gv-in-bone)" stroke="#3a2412" stroke-width=".8"/>
  <path d="M113 117C99 110 93 95 77 87C70 84 70 90 74 92C85 99 86 111 101 124Z" fill="url(#gv-in-bone)" stroke="#3a2412" stroke-width="1"/>
  <path d="M96 105l-5 5M89 97l-4.500 4.500M103 112l-5 5.500" stroke="#6e4a2a" stroke-width="1.200"/>
  <!-- 프레임: 각진 암석 -->
  <path d="M97 112L113 101L131 108L148 95L159 108L177 101L186 115L183 150L170 160L174 171L134 172L121 182L104 176L96 158Z" fill="url(#gv-in-rock)" stroke="#ff5a14" stroke-width="1.200" stroke-linejoin="round"/>
  <path d="M97 112L113 101L118 114ZM148 95L159 108L146 110ZM177 101L186 115L172 114ZM96 158L104 176L112 160Z" fill="#fff" opacity=".13"/>
  <!-- 총열: 갈라진 암석 덩어리 + 용암 수로 -->
  <g class="gun-barrel-front">
    <path d="M176 112L197 104L205 114L226 101L237 114L262 103L271 116L290 108L301 119V144L291 157L269 150L255 160L233 150L213 158L196 150L180 156L176 146Z" fill="url(#gv-in-rock)" stroke="#ff5a14" stroke-width="1.200" stroke-linejoin="round"/>
    <path d="M197 104L205 114L190 116ZM226 101L237 114L220 115ZM262 103L271 116L254 117ZM180 156L196 150L190 142ZM233 150L255 160L246 146Z" fill="#fff" opacity=".13"/>
    <path d="M182 128L200 121L214 129L232 120L250 128L268 120L294 125V139L268 142L250 136L232 146L214 137L200 144L182 139Z" fill="url(#gv-in-lava)" stroke="#2a0800" stroke-width="2.400" stroke-linejoin="round"/>
    <path class="fx-flow" d="${FLOW}" fill="none" stroke="#fff7c8" stroke-width="3.200" stroke-linecap="round"/>
    <path d="M186 124L200 119L214 126L232 117L250 125L268 117L290 121" fill="none" stroke="#ffb040" stroke-width="1" opacity=".8"/>
  </g>
  <path class="fx-pulse" d="${CRACK}" fill="none" stroke="#ff3d00" stroke-width="5.500" stroke-opacity=".55" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${CRACK}" fill="none" stroke="#ff9a1f" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${CRACK}" fill="none" stroke="#ffe9a0" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- 악마의 아가리: 위아래 큰 뿔 + 이빨 + 달아오른 총구 -->
  <path d="M284 112C292 96 310 87 330 90C318 93 312 98 311 107C310 114 306 119 300 121Z" fill="url(#gv-in-bone)" stroke="#3a2412" stroke-width="1.200"/>
  <path d="M284 150C292 168 310 178 330 175C318 171 312 163 311 154C310 147 306 142 300 140Z" fill="url(#gv-in-bone)" stroke="#3a2412" stroke-width="1.200"/>
  <path d="M296 103l9 4M303 95l8 6M313 90l5 8M296 159l9-4M303 167l8-6M313 172l5-8" stroke="#6e4a2a" stroke-width="1.100"/>
  <ellipse cx="300" cy="130" rx="9" ry="19" fill="#1c0602" stroke="url(#gv-in-bone)" stroke-width="2"/>
  <ellipse class="fx-pulse" cx="300" cy="130" rx="7" ry="15" fill="url(#gv-in-core)"/>
  <path d="M295 114l3 8 3-7.500zM304 117l1 8 4-5zM295 146l3-8 3 7.500zM304 143l1-8 4 5z" fill="url(#gv-in-bone)"/>
  <!-- 악마 해골 장식 -->
  <g stroke="#3a2412" stroke-width=".8">
    <path d="M101 160C101 152 107 149 112 149S123 152 123 160C123 164 121 166 119 167V171H105V167C103 166 101 164 101 160Z" fill="url(#gv-in-bone)"/>
    <path d="M103 153C98 150 97 145 99 141C101 147 104 148 107 150ZM121 153C126 150 127 145 125 141C123 147 120 148 117 150Z" fill="url(#gv-in-bone)"/>
  </g>
  <ellipse class="fx-pulse" cx="107.500" cy="159.500" rx="3" ry="2.600" fill="#ff5a00"/><ellipse class="fx-pulse" cx="116.500" cy="159.500" rx="3" ry="2.600" fill="#ff5a00"/>
  <path d="M112 162l-1.600 3h3.200zM108 168v3M112 168v3M116 168v3" stroke="#3a2412" stroke-width=".9" fill="#3a2412"/>
  <!-- 실린더: 가시 드럼 + 녹은 심장 -->
  <path d="M118 120L124 111H138L141 104L144 111H158L164 120V148L158 157H124L118 148Z" fill="url(#gv-in-rock)" stroke="#ff5a14" stroke-width="1.400" stroke-linejoin="round"/>
  <g clip-path="url(#gv-cyl-clip)"><rect class="gun-flutes" x="118" y="40" width="46" height="400" fill="url(#gv-in-flute)"/></g>
  <circle cx="141" cy="134" r="14.500" fill="#1c0602" stroke="url(#gv-in-bone)" stroke-width="2.400"/>
  <circle class="fx-pulse" cx="141" cy="134" r="11.500" fill="url(#gv-in-core)"/>
  <path d="M141 123l-3 8 6 3-5 5 2 6M138 131l-8 2M144 134l8-3M139 139l-6 5" fill="none" stroke="#2a0800" stroke-width="1.500" stroke-linejoin="round"/>
  ${sweep('in-clip')}
  <g>${dots([[190, 96, 2, 0], [212, 90, 1.3, 0.9], [236, 94, 2.4, 1.5], [258, 90, 1.5, 0.4], [280, 96, 1.8, 1.9], [160, 98, 1.4, 0.7], [128, 96, 1.2, 1.7], [316, 114, 1.6, 0.2], [74, 200, 1.5, 1.2], [130, 236, 1.3, 0.5], [322, 150, 1.2, 2.1]], 'fx-rise', '#ffb23c')}</g>
  <!-- 발사: 폭발 -->
  <g class="muzzle-flash">
    <path d="M300 120L316 104L318 119L342 100L332 122L356 124L336 131L354 146L330 141L340 160L318 144L314 158L300 140Z" fill="url(#gv-in-blast)"/>
    <path d="M300 125L314 116L316 126L336 120L322 131L338 138L320 137L324 148L310 138L300 135Z" fill="#fff3b0"/>
    <g fill="#ff8a1f"><circle cx="348" cy="112" r="2.600"/><circle cx="340" cy="152" r="2"/><circle cx="356" cy="136" r="1.600"/></g>
  </g>`;
}

// ───────── 은하 성운: 창 안에 은하가 담긴 미래형 총 — 에너지 고리 · 떠 있는 수정 ─────────
function nebula() {
  const orbit = (rx, ry, tilt, color, moon, dur) => `<g transform="translate(141 134) rotate(${tilt})"><ellipse rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="1.300" opacity=".85"/><g transform="scale(1 ${n1(ry / rx * 100) / 100})"><g class="fx-spin" style="animation-duration:${dur}s"><circle cx="${rx}" cy="0" r="${moon}" fill="#fff"/><circle cx="${rx}" cy="0" r="${moon * 2.2}" fill="url(#gv-nb-halo-c)"/></g></g></g>`;
  const ring = (x, delay) => `<g class="fx-pulse" style="animation-delay:${delay}s"><ellipse cx="${x}" cy="130" rx="6" ry="30" fill="none" stroke="#8ff6ff" stroke-opacity=".28" stroke-width="6"/><ellipse cx="${x}" cy="130" rx="6" ry="30" fill="none" stroke="url(#gv-nb-ring)" stroke-width="2.600"/></g>`;
  const crystal = (x, y, s, delay) => `<g class="fx-bob" style="animation-delay:${delay}s"><path d="M${x} ${y - s * 1.8}L${x + s} ${y}L${x} ${y + s * 1.8}L${x - s} ${y}Z" fill="url(#gv-nb-crystal)" stroke="#fff" stroke-opacity=".7" stroke-width=".7"/><path d="M${x} ${y - s * 1.8}V${y + s * 1.8}" stroke="#fff" stroke-opacity=".5" stroke-width=".6"/></g>`;
  const SPIRAL = 'M238 131c4-5 14-4 15 2s-9 10-19 8-17-9-13-16 17-10 30-7';

  return `
  <ellipse cx="236" cy="128" rx="100" ry="48" fill="url(#gv-nb-halo-m)"/>
  <ellipse cx="108" cy="180" rx="60" ry="76" fill="url(#gv-nb-halo-c)" opacity=".55"/>
  <!-- 손잡이: 매끈한 선체 + 별자리 + 수정 꼭지 -->
  <path d="M100 154L137 164C133 190 131 210 125 232C121 246 108 252 93 250C72 248 61 239 66 224C73 205 79 186 82 177Z" fill="url(#gv-nb-hull)" stroke="url(#gv-nb-edge)" stroke-width="1.800"/>
  <path d="M100 163L127 171C124 192 121 212 115 230C112 238 104 241 94 240C81 239 74 233 77 223C83 208 88 190 91 179Z" fill="url(#gv-nb-void)" stroke="#5fe8ff" stroke-opacity=".55" stroke-width=".8"/>
  <path d="M92 188L108 182L113 199L98 208L104 224L88 229M98 208L84 214" fill="none" stroke="#9ff3ff" stroke-opacity=".7" stroke-width=".8"/>
  ${dots([[92, 188, 1.8, 0], [108, 182, 1.3, 0.5], [113, 199, 2, 1], [98, 208, 1.6, 0.3], [104, 224, 1.4, 0.8], [88, 229, 1.8, 1.4], [84, 214, 1.2, 0.6]], 'fx-twinkle', '#fff')}
  <circle class="fx-pulse" cx="94" cy="249" r="11" fill="url(#gv-nb-halo-c)"/>
  <path d="M94 240L102 248L94 257L86 248Z" fill="url(#gv-nb-crystal)" stroke="#fff" stroke-width=".7"/>
  <!-- 방아쇠울 · 수정 방아쇠 · 수정 공이치기 -->
  <path d="M129 165C124 205 175 206 171 165" fill="none" stroke="url(#gv-nb-hull)" stroke-width="7" stroke-linecap="round"/>
  <path d="M132.500 167C130 198 169 199 167.500 167" fill="none" stroke="#5fe8ff" stroke-width="1.100" opacity=".9"/>
  <path d="M146 166L155 180L147 193L143 178Z" fill="url(#gv-nb-crystal)"/>
  <path d="M112 116L93 94L78 86L84 102L101 124Z" fill="url(#gv-nb-crystal)" stroke="#fff" stroke-opacity=".7" stroke-width=".8"/>
  <path d="M78 86L101 124" stroke="#fff" stroke-opacity=".55" stroke-width=".7"/>
  <!-- 프레임 + 등 지느러미 -->
  <path d="M118 104L146 83L158 92L168 103Z" fill="url(#gv-nb-crystal)" opacity=".92"/>
  <path d="M97 116C103 105 117 100 134 100L170 102C182 104 188 111 188 121L185 150C181 158 173 160 169 169L134 171C126 173 118 178 108 177C99 171 95 161 97 150Z" fill="url(#gv-nb-hull)" stroke="url(#gv-nb-edge)" stroke-width="1.800"/>
  <path d="M104 160C116 150 112 120 128 108M178 112C170 130 176 150 160 164L128 167" fill="none" stroke="#c9b8ff" stroke-opacity=".55" stroke-width="1"/>
  <path class="fx-flow" d="M104 166L122 163L134 160H160" fill="none" stroke="#8ff6ff" stroke-width="2" stroke-linecap="round"/>
  <!-- 총열: 은하가 보이는 창 -->
  <g class="gun-barrel-front">
    <path d="M182 111C212 103 262 104 292 112L302 121V140L292 149C262 158 212 158 182 150Z" fill="url(#gv-nb-hull)" stroke="url(#gv-nb-edge)" stroke-width="1.800"/>
    <path d="M190 118C220 111 262 113 286 120V141C262 148 220 150 190 143Z" fill="url(#gv-nb-void)" stroke="#8ff6ff" stroke-width="1.400"/>
    <g clip-path="url(#gv-nb-window)">
      <ellipse cx="212" cy="128" rx="30" ry="18" fill="url(#gv-nb-halo-m)"/><ellipse cx="268" cy="136" rx="30" ry="17" fill="url(#gv-nb-halo-c)"/>
      <g class="fx-pulse"><path d="${SPIRAL}" fill="none" stroke="#c9a6ff" stroke-width="3.600" stroke-opacity=".55" stroke-linecap="round"/><path d="${SPIRAL}" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round"/></g>
      <circle cx="240" cy="131" r="8" fill="url(#gv-nb-core)"/>
      ${dots([[196, 124, 1.1, 0], [204, 138, 0.8, 0.4], [214, 119, 1.3, 0.9], [224, 142, 0.9, 1.3], [252, 120, 1, 0.2], [262, 141, 1.4, 0.7], [272, 124, 0.9, 1.5], [281, 134, 1.2, 1.1], [258, 130, 0.7, 0.5], [200, 131, 0.7, 1.7]], 'fx-twinkle', '#fff')}
    </g>
    <path d="M192 108C222 102 260 103 288 110" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.400" stroke-linecap="round"/>
    <path class="fx-flow" d="M190 153.500C222 157 258 157 286 151" fill="none" stroke="#ff7ae0" stroke-width="2" stroke-linecap="round"/>
  </g>
  ${ring(188, 0)}${ring(233, 0.35)}${ring(286, 0.7)}
  <!-- 총구: 갈라진 방출기 + 에너지 구 -->
  <path d="M292 112L324 100L316 113L300 121ZM292 149L324 161L316 148L300 140Z" fill="url(#gv-nb-crystal)" stroke="#fff" stroke-opacity=".8" stroke-width=".8" stroke-linejoin="round"/>
  <circle class="fx-pulse" cx="305" cy="130" r="16" fill="url(#gv-nb-halo-c)"/>
  <circle cx="303" cy="130" r="6" fill="url(#gv-nb-core)" stroke="#fff" stroke-width=".8"/>
  ${crystal(328, 116, 3.600, 0)}${crystal(332, 146, 3, 0.8)}${crystal(316, 94, 2.600, 1.4)}${crystal(172, 95, 2.400, 0.5)}
  <!-- 실린더: 행성 핵 + 궤도 -->
  <circle cx="141" cy="134" r="24" fill="url(#gv-nb-hull)" stroke="url(#gv-nb-edge)" stroke-width="2.200"/>
  <g clip-path="url(#gv-cyl-clip)"><rect class="gun-flutes" x="118" y="40" width="46" height="400" fill="url(#gv-nb-flute)"/></g>
  <circle cx="141" cy="134" r="14" fill="url(#gv-nb-void)" stroke="#8ff6ff" stroke-width="1.400"/>
  <circle class="fx-pulse" cx="141" cy="134" r="19" fill="url(#gv-nb-halo-c)"/>
  <circle cx="141" cy="134" r="9" fill="url(#gv-nb-core)"/>
  ${orbit(36, 11, -24, '#e2c8ff', 2.6, 4)}${orbit(31, 9, 34, '#8ff6ff', 1.8, 6)}
  ${sweep('nb-clip')}
  ${sparkle(214, 96, 6, '#fff', 0)}${sparkle(262, 164, 5, '#9ff3ff', 0.7)}${sparkle(70, 190, 5.500, '#ff9ae8', 1.3)}${sparkle(176, 180, 4, '#fff', 0.4)}${sparkle(338, 130, 4.500, '#fff', 1.6)}${sparkle(100, 92, 4, '#9ff3ff', 1)}
  <!-- 발사: 신성 폭발 -->
  <g class="muzzle-flash">
    <path d="M302 130L316 124L312 106L322 122L340 108L330 125L356 128L332 133L348 150L324 138L320 158L313 138Z" fill="url(#gv-nb-nova)"/>
    <ellipse cx="318" cy="130" rx="7" ry="24" fill="none" stroke="#8ff6ff" stroke-width="1.800"/>
    <ellipse cx="332" cy="130" rx="6" ry="18" fill="none" stroke="#ff9ae8" stroke-width="1.200"/>
    <circle cx="308" cy="130" r="9" fill="url(#gv-nb-core)"/>
  </g>`;
}

// ───────── 크롬 실버: 거울처럼 매끈한 백금 바디 · 벤트 리브 · 은빛 섬광 ─────────
function chrome() {
  const slots = Array.from({ length: 8 }, (_, i) => `M${188 + i * 12} 106h6v2.600h-6z`).join('');
  return `
  <ellipse cx="240" cy="130" rx="92" ry="40" fill="url(#gv-ch-aura)"/>
  <!-- 손잡이: 검은 러버 + 크롬 스트랩 + 원형 메달 -->
  <path d="M100 154L135 165Q131 199 124 232Q121 249 104 251L82 250Q64 248 68 231L82 183Z" fill="url(#gv-ch-grip)" stroke="url(#gv-ch-body)" stroke-width="2.600"/>
  <path d="M100 154L135 165Q131 199 124 232Q121 249 104 251L82 250Q64 248 68 231L82 183Z" fill="url(#gv-ch-dots)"/>
  <path d="M96 164L80 232Q80 242 90 244" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2"/>
  <circle cx="102" cy="204" r="9" fill="url(#gv-ch-body)" stroke="#39414d" stroke-width="1"/>
  <circle cx="102" cy="204" r="5" fill="url(#gv-ch-dark)"/><circle cx="102" cy="204" r="1.800" fill="url(#gv-ch-body)"/>
  <!-- 방아쇠울 · 방아쇠 · 공이치기 -->
  <path d="M129 164Q126 200 152 199Q173 198 171 164" fill="none" stroke="#2b333e" stroke-width="8" stroke-linecap="round"/>
  <path d="M129 164Q126 200 152 199Q173 198 171 164" fill="none" stroke="url(#gv-ch-body)" stroke-width="5.400" stroke-linecap="round"/>
  <path d="M146 165Q156 178 146 192Q150 180 141 170Z" fill="url(#gv-ch-body)" stroke="#2b333e" stroke-width=".8"/>
  <path d="M111 115L97 99Q90 94 85 100L87 105Q94 106 101 123Z" fill="url(#gv-ch-body)" stroke="#2b333e" stroke-width="1"/>
  <path d="M88 101l7-1M90 105l7-1.5" stroke="#2b333e" stroke-width="1"/>
  <!-- 프레임 -->
  <path d="M100 112L118 103H170L183 111V150L171 158V167L134 169L124 176H106L99 160Z" fill="url(#gv-ch-body)" stroke="#2b333e" stroke-width="1.400" stroke-linejoin="round"/>
  <path d="M105 115L120 108H168L178 114V147L167 155V163L133 164L122 171H108L104 158Z" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width=".9"/>
  <path d="M108 160C122 150 120 124 112 116M172 116C164 132 170 148 178 148" fill="none" stroke="#4a5564" stroke-width="1"/>
  ${screw(110, 146, 3, '#e8eef6', '#3a424e')}${screw(173, 160, 2.400, '#e8eef6', '#3a424e')}
  <!-- 총열: 통짜 슈라우드 + 벤트 리브 + 각진 총구 -->
  <g class="gun-barrel-front">
    <path d="M178 110H286L299 121V139L288 151H178Z" fill="url(#gv-ch-body)" stroke="#2b333e" stroke-width="1.400" stroke-linejoin="round"/>
    <path d="M180 103H282L287 110H178Z" fill="url(#gv-ch-body)" stroke="#2b333e" stroke-width="1"/>
    <path d="${slots}" fill="#1b2029"/>
    <path d="M188 124H282L290 131L282 138H188Z" fill="url(#gv-ch-dark)" opacity=".75"/>
    <path d="M190 126.500H281" stroke="#cfe6ff" stroke-width="1.200" opacity=".9"/>
    <path d="M182 114H284" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>
    <path d="M182 145H283" stroke="#fff" stroke-opacity=".75" stroke-width="1.200"/>
    <path d="M276 103L281 93H290V103Z" fill="url(#gv-ch-body)" stroke="#2b333e" stroke-width=".9"/>
    <circle cx="285" cy="97" r="1.700" fill="#ff4a4a"/>
    <ellipse cx="298" cy="130" rx="3.400" ry="8.500" fill="#0e1116" stroke="url(#gv-ch-body)" stroke-width="1.600"/>
  </g>
  <!-- 실린더 -->
  <rect x="118" y="111" width="46" height="46" rx="9" fill="url(#gv-ch-body)" stroke="#2b333e" stroke-width="1.600"/>
  <g clip-path="url(#gv-cyl-clip)"><rect class="gun-flutes" x="118" y="40" width="46" height="400" fill="url(#gv-ch-flute)"/></g>
  <rect x="118" y="111" width="46" height="46" rx="9" fill="url(#gv-ch-cylshade)"/>
  <path d="M121 115H161" stroke="#fff" stroke-width="1.600" opacity=".9"/>
  ${sweep('ch-clip')}
  ${sparkle(246, 112, 8, '#ffffff', 0)}${sparkle(128, 109, 6, '#ffffff', 0.9)}${sparkle(292, 140, 5, '#dff0ff', 1.5)}${sparkle(86, 226, 4.500, '#ffffff', 0.5)}
  <!-- 발사: 은빛 섬광 -->
  <g class="muzzle-flash">
    <path d="M300 130L316 122L314 108L324 122L346 112L330 127L356 130L330 134L346 148L324 138L314 152L316 138Z" fill="url(#gv-ch-flash)"/>
    <path d="M300 130L320 126L336 118L326 129L346 130L326 132L336 143L320 134Z" fill="#fff"/>
    <circle cx="308" cy="130" r="8" fill="url(#gv-ch-core)"/>
  </g>`;
}

// ───────── 황금 피스메이커: 긴 총열 · 이젝터 로드 · 흑단 곡선 그립 · 당초 각인 ─────────
function peacemaker() {
  const scroll = (x, y, s) => `M${x} ${y}c${6 * s}-${8 * s} ${16 * s}-${4 * s} ${13 * s} ${2 * s}c-${3 * s} ${5 * s}-${9 * s} ${1 * s}-${6 * s}-${2 * s}M${x} ${y}c-${2 * s} ${6 * s} ${2 * s} ${9 * s} ${6 * s} ${7 * s}`;
  return `
  <ellipse cx="190" cy="136" rx="120" ry="58" fill="url(#gv-pm-aura)"/>
  <!-- 흑단 곡선 그립 + 금 스트랩 + 별 메달 -->
  <path d="M101 150L129 160Q133 187 121 214Q112 239 97 250Q82 257 72 249Q63 240 70 227Q87 206 89 178Q90 160 101 150Z" fill="url(#gv-pm-grip)" stroke="url(#gv-pm-gold)" stroke-width="3.400" stroke-linejoin="round"/>
  <path d="M97 164Q99 190 90 212Q84 226 75 236" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>
  <path d="M101 187l2.600 6.4 6.900.5-5.300 4.4 1.700 6.700-5.900-3.700-5.900 3.700 1.700-6.700-5.300-4.400 6.900-.5z" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width=".7"/>
  <!-- 방아쇠울 · 방아쇠 · 높은 공이치기 -->
  <path d="M128 162Q123 192 146 193Q166 192 166 160" fill="none" stroke="#4a2f05" stroke-width="7.500" stroke-linecap="round"/>
  <path d="M128 162Q123 192 146 193Q166 192 166 160" fill="none" stroke="url(#gv-pm-gold)" stroke-width="5" stroke-linecap="round"/>
  <path d="M144 163Q152 174 143 186Q147 176 139 167Z" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width=".8"/>
  <path d="M110 119L98 93Q93 86 82 88L83 94L92 97L99 122Z" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width="1.100" stroke-linejoin="round"/>
  <path d="M85 89l1 5M89 89l1.500 6M93 90l1.5 6.500" stroke="#4a2f05" stroke-width=".9"/>
  <!-- 총열 + 이젝터 로드 -->
  <g class="gun-barrel-front">
    <rect x="174" y="116" width="126" height="17" rx="4" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width="1.200"/>
    <path d="M178 119.500H296" stroke="#fffbe0" stroke-width="2.200" stroke-linecap="round"/>
    <path d="M176 137H260Q269 137 269 142.500T260 148H176Z" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width="1.100"/>
    <circle cx="263" cy="142.500" r="3.600" fill="#3a2404" stroke="url(#gv-pm-gold)" stroke-width="1.400"/>
    <path d="M180 140H254" stroke="#fffbe0" stroke-opacity=".8" stroke-width="1"/>
    <path d="${scroll(196, 126, 0.9)}${scroll(220, 126, 0.9)}${scroll(244, 126, 0.9)}" fill="none" stroke="#6e4708" stroke-width="1.100" stroke-linecap="round"/>
    <path d="M272 116V133M278 116V133" stroke="#6e4708" stroke-width="1.200"/>
    <path d="M286 116L290 105Q294 103 296 106V116Z" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width=".9"/>
    <ellipse cx="300" cy="124.500" rx="3" ry="7.500" fill="#1b1002" stroke="url(#gv-pm-gold)" stroke-width="1.600"/>
  </g>
  <!-- 프레임 + 장전 덮개 + 당초 각인 -->
  <path d="M99 120Q104 108 120 105H168L178 112V151L168 158H137L130 170H108L99 156Z" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width="1.500" stroke-linejoin="round"/>
  <path d="M104 122Q108 112 121 110H166L173 115V148L166 153H135L128 165H110L104 154Z" fill="none" stroke="#fff3c0" stroke-opacity=".7" stroke-width=".8"/>
  <path d="${scroll(104, 160, 0.8)}${scroll(106, 118, 0.7)}${scroll(118, 164, 0.6)}" fill="none" stroke="#6e4708" stroke-width="1" stroke-linecap="round"/>
  <path d="M164 128a12 12 0 0 1 0 24z" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width="1"/>
  ${screw(108, 147, 3.200, '#f2c14e', '#4a2f05')}${screw(122, 112, 2.400, '#f2c14e', '#4a2f05')}${screw(172, 156, 2.200, '#f2c14e', '#4a2f05')}
  <!-- 실린더 -->
  <rect x="120" y="112" width="44" height="42" rx="8" fill="url(#gv-pm-gold)" stroke="#4a2f05" stroke-width="1.600"/>
  <g clip-path="url(#gv-cyl-clip)"><rect class="gun-flutes" x="118" y="40" width="46" height="400" fill="url(#gv-pm-flute)"/></g>
  <rect x="120" y="112" width="44" height="42" rx="8" fill="url(#gv-pm-cylshade)"/>
  <path d="M123 116H161M123 150H161" stroke="#fff3c0" stroke-width="1.200" opacity=".85"/>
  ${sweep('pm-clip')}
  <g>${dots([[206, 102, 1.3, 0], [252, 104, 1, 0.8], [140, 98, 1.5, 1.4], [312, 108, 1.2, 0.4], [76, 208, 1.1, 1.8]], 'fx-rise', '#ffe28a')}</g>
  ${sparkle(232, 117, 7, '#fffbe6', 0.2)}${sparkle(130, 108, 5, '#fffbe6', 1.1)}${sparkle(90, 236, 4.500, '#fffbe6', 1.7)}
  <!-- 발사: 황금 불꽃 -->
  <g class="muzzle-flash">
    <path d="M302 124C316 108 324 118 340 104C334 118 352 116 340 124C358 126 340 130 354 142C336 138 332 152 320 138C314 144 308 140 302 134Z" fill="url(#gv-pm-flash)"/>
    <path d="M302 126C312 120 318 124 330 118C326 124 340 126 328 129C336 134 322 134 326 142C316 134 310 136 302 132Z" fill="#fff6c8"/>
  </g>`;
}

// ───────── 사신의 리볼버: 무광 흑철 · 핏빛 룬 · 총열 아래의 낫 ─────────
function reaper() {
  const rune = (x, d, delay) => `<g transform="translate(${x} 123)"><g class="fx-pulse" style="animation-delay:${delay}s"><path d="${d}" fill="none" stroke="#ff1f33" stroke-width="3.600" stroke-opacity=".4" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#ff5a66" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
  const glyphs = ['M0 0v12M0 2l6 3.500-6 3.500', 'M0 0l7 12M7 0L0 12M1 6h5', 'M3.500 0v12M0 5l3.500-5 3.500 5', 'M0 12V0l7 6V0', 'M0 0h6L0 12h6M1 6h5', 'M3.500 0l3.500 6-3.500 6L0 6z'];
  const skull = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-9-2c0-6 4-9 9-9s9 3 9 9c0 3-1.500 5-3 6v4h-12v-4c-1.500-1-3-3-3-6z" fill="url(#gv-rp-bone)" stroke="#1a0a0a" stroke-width=".9"/><circle class="fx-pulse" cx="-3.800" cy="-2" r="2.400" fill="#ff1f33"/><circle class="fx-pulse" cx="3.8" cy="-2" r="2.4" fill="#ff1f33"/><path d="M-3 5v3M0 5v3M3 5v3" stroke="#1a0a0a" stroke-width=".9"/></g>`;
  return `
  <ellipse class="fx-pulse" cx="228" cy="150" rx="108" ry="58" fill="url(#gv-rp-aura)"/>
  <!-- 낫: 총열 아래로 휘어 내리는 날 -->
  <path d="M188 147C214 149 252 152 276 168C292 180 299 197 299 218C288 195 268 182 244 178C222 175 200 168 186 156Z" fill="url(#gv-rp-blade)" stroke="#0a0a0d" stroke-width="1.200"/>
  <path class="fx-pulse" d="M299 218C288 195 268 182 244 178C222 175 200 168 186 156" fill="none" stroke="#ff1f33" stroke-width="2" stroke-linecap="round"/>
  <path d="M196 151C222 153 254 158 274 171C285 180 292 191 295 203" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.100" stroke-linecap="round"/>
  <!-- 손잡이: 흑철 + 핏빛 가죽 감기 + 해골 꼭지 -->
  <path d="M99 154L137 165L128 201L133 224Q127 246 108 250L84 248Q66 244 70 228L82 184Z" fill="url(#gv-rp-matte)" stroke="#7a0a14" stroke-width="1.600" stroke-linejoin="round"/>
  <path d="M86 184L126 196M81 198L128 212M77 212L129 226M73 226L120 238" stroke="url(#gv-rp-wrap)" stroke-width="5" stroke-linecap="round"/>
  <path d="M97 162L84 186L73 228" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>
  ${skull(98, 248)}
  <!-- 방아쇠울 · 갈고리 방아쇠 · 갈고리 공이치기 -->
  <path d="M129 165L127 190L142 201L162 198L172 184L170 166" fill="none" stroke="url(#gv-rp-matte)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M142 201L146 214L152 199Z" fill="url(#gv-rp-blade)"/>
  <path d="M146 165C158 174 156 189 143 195C150 185 149 176 141 170Z" fill="url(#gv-rp-blade)" stroke="#0a0a0d" stroke-width=".8"/>
  <path d="M112 116C100 106 94 90 78 86C70 85 68 92 74 96C76 90 82 92 86 98C91 108 94 116 101 124Z" fill="url(#gv-rp-matte)" stroke="#7a0a14" stroke-width="1.200"/>
  <!-- 프레임 -->
  <path d="M97 112L116 100H161L171 107L183 109V150L171 160L169 170H133L121 178H104L97 160Z" fill="url(#gv-rp-matte)" stroke="#7a0a14" stroke-width="1.600" stroke-linejoin="round"/>
  <path d="M103 115L118 106H158L168 112L177 114V147L167 155L165 164H131L119 172H108L103 158Z" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".9"/>
  <path d="M104 160L112 148L108 136L118 130M172 118L164 128L170 140" fill="none" stroke="#c4101f" stroke-width="1.200" stroke-linejoin="round"/>
  <!-- 총열: 각진 무광 + 등의 가시 + 룬 -->
  <g class="gun-barrel-front">
    <path d="M178 108H291L303 118V139L292 148H178Z" fill="url(#gv-rp-matte)" stroke="#7a0a14" stroke-width="1.600" stroke-linejoin="round"/>
    <path d="M186 108L192 98L198 108ZM208 108L214 96L220 108ZM230 108L236 98L242 108ZM252 108L258 96L264 108Z" fill="url(#gv-rp-blade)" stroke="#0a0a0d" stroke-width=".8"/>
    <path d="M182 113H289" stroke="#fff" stroke-opacity=".28" stroke-width="1.600"/>
    <path d="M182 143H288" stroke="#c4101f" stroke-width="1.400"/>
    <path d="M184 120H284V139H184Z" fill="#060608" opacity=".75"/>
    ${glyphs.map((d, i) => rune(190 + i * 16, d, i * 0.22)).join('')}
    <path d="M291 108L306 96L303 118ZM292 148L308 160L303 139Z" fill="url(#gv-rp-blade)" stroke="#0a0a0d" stroke-width=".9"/>
    <ellipse cx="301" cy="129" rx="4" ry="9" fill="#0a0002" stroke="#ff1f33" stroke-width="1.400"/>
  </g>
  <!-- 실린더: 핏빛 약실 -->
  <rect x="118" y="111" width="46" height="46" rx="9" fill="url(#gv-rp-matte)" stroke="#7a0a14" stroke-width="1.800"/>
  <g clip-path="url(#gv-cyl-clip)"><rect class="gun-flutes" x="118" y="40" width="46" height="400" fill="url(#gv-rp-flute)"/></g>
  <circle cx="141" cy="134" r="15" fill="#0a0306" stroke="#c4101f" stroke-width="2"/>
  <circle class="fx-pulse" cx="141" cy="134" r="13" fill="url(#gv-rp-core)"/>
  <!-- 사신의 눈: 세로 동공 -->
  <path d="M128 134Q141 120 154 134Q141 148 128 134Z" fill="#ffb0b6" stroke="#2a0004" stroke-width="1.200" stroke-linejoin="round"/>
  <circle cx="141" cy="134" r="6.400" fill="#d00018"/>
  <ellipse cx="141" cy="134" rx="1.700" ry="6" fill="#0a0002"/>
  <circle cx="138.600" cy="131.600" r="1.200" fill="#fff"/>
  ${sweep('rp-clip')}
  <g class="fx-bob" fill="none" stroke="#c4101f" stroke-opacity=".45" stroke-width="2.200" stroke-linecap="round"><path d="M150 98C140 90 154 88 146 80"/><path d="M270 96C260 90 274 86 266 78"/><path d="M96 98C88 96 94 88 86 86"/></g>
  <g>${dots([[196, 102, 1.6, 0], [226, 98, 1.2, 0.7], [262, 100, 1.8, 1.4], [168, 96, 1.1, 1], [300, 198, 1.4, 0.3], [120, 214, 1.2, 1.7], [318, 118, 1.3, 2]], 'fx-rise', '#ff4252')}</g>
  <!-- 발사: 핏빛 폭발 -->
  <g class="muzzle-flash">
    <path d="M303 129L318 118L316 102L328 118L350 106L334 126L356 132L332 135L348 154L324 140L318 158L314 140Z" fill="url(#gv-rp-flash)"/>
    <path d="M303 129L318 123L334 116L324 128L342 132L324 134L332 146L318 136Z" fill="#ffd6da"/>
    <path d="M320 104q16-4 26 8M322 156q16 6 28-6" fill="none" stroke="#1a0004" stroke-width="3" stroke-linecap="round"/>
  </g>`;
}

const DEFS = [
  across('sheen', [[0, '#fff', 0], [0.5, '#fff', 0.38], [1, '#fff', 0]]),
  // 크롬 실버
  vertical('ch-body', [[0, '#ffffff'], [0.1, '#eef4fb'], [0.24, '#a6b2c1'], [0.38, '#f9fcff'], [0.52, '#727d8d'], [0.62, '#48515e'], [0.74, '#cdd7e4'], [0.88, '#8c97a7'], [1, '#e9eff6']]),
  vertical('ch-dark', [[0, '#6b7686'], [0.5, '#1d222b'], [1, '#4a5361']]),
  diagonal('ch-grip', [[0, '#434852'], [0.5, '#0f1115'], [1, '#2c2f36']]),
  across('ch-cylshade', [[0, '#000', 0.35], [0.28, '#fff', 0.28], [0.55, '#000', 0], [1, '#000', 0.4]]),
  across('ch-flash', [[0, '#ffffff'], [0.35, '#dcefff'], [0.7, '#86b8ff'], [1, '#3a6ac0', 0.1]]),
  radial('ch-core', [[0, '#ffffff'], [0.5, '#cfe6ff', 0.9], [1, '#8ab8ff', 0]]),
  radial('ch-aura', [[0, '#dcecff', 0.24], [1, '#dcecff', 0]]),
  '<pattern id="gv-ch-dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#fff" opacity=".13"/></pattern>',
  '<pattern id="gv-ch-flute" width="46" height="13" patternUnits="userSpaceOnUse"><rect width="46" height="3.600" fill="#2a313c"/><rect y="3.600" width="46" height="1.400" fill="#fff"/></pattern>',
  '<clipPath id="gv-ch-clip"><path d="M100 112L118 103H178L180 103H282L286 110L299 121V139L288 151L171 158V167L135 165Q131 199 124 232Q121 249 104 251L82 250Q64 248 68 231L82 183L99 160Z"/></clipPath>',
  // 황금 피스메이커
  vertical('pm-gold', [[0, '#fff8d0'], [0.16, '#f6cf5c'], [0.42, '#b27d16'], [0.56, '#76500a'], [0.74, '#dca838'], [0.86, '#fff0ae'], [1, '#8a5f10']]),
  diagonal('pm-grip', [[0, '#37373e'], [0.45, '#08080a'], [1, '#222227']]),
  across('pm-cylshade', [[0, '#3a2404', 0.5], [0.3, '#fff3c0', 0.3], [0.6, '#000', 0], [1, '#3a2404', 0.55]]),
  across('pm-flash', [[0, '#fff6c0'], [0.35, '#ffc62e'], [0.75, '#e07a00'], [1, '#8a4000', 0.1]]),
  radial('pm-aura', [[0, '#ffcc4a', 0.26], [1, '#ffcc4a', 0]]),
  '<pattern id="gv-pm-flute" width="46" height="14" patternUnits="userSpaceOnUse"><rect width="46" height="4" fill="#5a3c06"/><rect y="4" width="46" height="1.400" fill="#fff3c0"/></pattern>',
  '<clipPath id="gv-pm-clip"><path d="M99 120Q104 108 120 105H168L174 116H300V133H178V137H260Q269 142 260 148H178V151L168 158H137L130 170L129 160Q133 187 121 214Q112 239 97 250Q82 257 72 249Q63 240 70 227Q87 206 89 178L99 156Z"/></clipPath>',
  // 사신의 리볼버
  vertical('rp-matte', [[0, '#45454d'], [0.14, '#222228'], [0.55, '#0c0c10'], [0.85, '#17171d'], [1, '#050507']]),
  diagonal('rp-blade', [[0, '#e4e6ee'], [0.4, '#6a6e7c'], [1, '#14151b']]),
  diagonal('rp-wrap', [[0, '#a81420'], [0.5, '#4a050b'], [1, '#1c0104']]),
  diagonal('rp-bone', [[0, '#f4ead6'], [0.6, '#b8a888'], [1, '#6a5c42']]),
  across('rp-flash', [[0, '#ffdadd'], [0.3, '#ff2a3c'], [0.7, '#8a0010'], [1, '#2a0004', 0.2]]),
  radial('rp-core', [[0, '#ff6a72'], [0.55, '#8a0812'], [1, '#1a0003']]),
  radial('rp-aura', [[0, '#d00018', 0.34], [0.6, '#5a0010', 0.16], [1, '#5a0010', 0]]),
  '<pattern id="gv-rp-flute" width="46" height="14" patternUnits="userSpaceOnUse"><rect width="46" height="3.600" fill="#020203"/><rect y="3.600" width="46" height="1.200" fill="#c4101f" opacity=".75"/></pattern>',
  '<clipPath id="gv-rp-clip"><path d="M97 112L116 100H161L171 107L183 109L178 108H291L303 118V139L292 148H190C240 154 292 180 299 218C268 182 220 175 186 156L171 160L169 170H133L137 165L128 201L133 224Q127 246 108 250L84 248Q66 244 70 228L82 184L97 160Z"/></clipPath>',
  // 흑룡
  vertical('dr-lacquer', [[0, '#6e2a33'], [0.14, '#2c0b11'], [0.55, '#12040a'], [0.82, '#23080e'], [1, '#050102']]),
  vertical('dr-gold', [[0, '#fff7cc'], [0.22, '#f6d060'], [0.52, '#c2871c'], [0.74, '#7c5009'], [1, '#e9b236']]),
  diagonal('dr-grip', [[0, '#a01d27'], [0.45, '#470a10'], [1, '#150103']]),
  diagonal('dr-fin', [[0, '#ff8a3c'], [0.5, '#c4141e'], [1, '#4a0308']]),
  diagonal('dr-mane', [[0, '#ffcf4a'], [0.5, '#e0301c'], [1, '#5a0306']]),
  diagonal('dr-horn', [[0, '#fffbe8'], [0.55, '#e9cd8a'], [1, '#8a6420']]),
  across('dr-breath', [[0, '#fff2b0'], [0.35, '#ff9a1f'], [0.75, '#e01a0a'], [1, '#7a0000', 0]]),
  radial('dr-jewel', [[0, '#ffe9e4'], [0.22, '#ff6a52'], [0.62, '#c50f1c'], [1, '#360004']], 'cx=".38" cy=".34" r=".72"'),
  radial('dr-pearl-glow', [[0, '#ff5a3c', 0.9], [1, '#ff2000', 0]]),
  radial('dr-throat', [[0, '#fff0a0'], [0.45, '#ff6a00', 0.9], [1, '#a00000', 0]]),
  radial('dr-eye', [[0, '#fff6a0'], [0.5, '#ffa51a'], [1, '#a03000']]),
  radial('dr-aura', [[0, '#ffb21f', 0.34], [0.6, '#c4141e', 0.16], [1, '#c4141e', 0]]),
  '<pattern id="gv-dr-scales" width="11" height="9" patternUnits="userSpaceOnUse"><path d="M0 0q5.500 9 11 0M-5.500 4.5q5.500 9 11 0M5.500 4.5q5.500 9 11 0" fill="none" stroke="#e8b53a" stroke-opacity=".3" stroke-width=".9"/></pattern>',
  '<pattern id="gv-dr-skin" width="5.600" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M0 0q2.800 5 5.600 0M-2.800 2.500q2.800 5 5.6 0M2.800 2.500q2.800 5 5.600 0" fill="none" stroke="#5a3604" stroke-width=".9"/></pattern>',
  '<pattern id="gv-dr-flute" width="46" height="12" patternUnits="userSpaceOnUse"><rect width="46" height="3.4" fill="#050102"/><rect y="3.4" width="46" height="1.2" fill="#f6d060" opacity=".7"/></pattern>',
  '<clipPath id="gv-dr-clip"><path d="M99 112L116 104H172L176 108H284L297 121V146L287 154H182L172 168L133 170L138 165L129 222Q126 246 106 251L80 250Q60 249 63 229L79 182L98 160Z"/></clipPath>',
  // 지옥불
  vertical('in-rock', [[0, '#6b5651'], [0.12, '#332628'], [0.55, '#140e10'], [0.85, '#221412'], [1, '#050303']]),
  diagonal('in-bone', [[0, '#fff3d6'], [0.5, '#cdae80'], [1, '#664a2a']]),
  across('in-lava', [[0, '#a81400'], [0.25, '#ff5a00'], [0.5, '#ffc62e'], [0.72, '#ff6a00'], [1, '#ffd24a']]),
  vertical('in-flame', [[0, '#ff2a00', 0], [0.35, '#ff3d00', 0.85], [1, '#ffb01f']]),
  across('in-blast', [[0, '#fff1a0'], [0.4, '#ff8a10'], [1, '#c01000', 0.2]]),
  radial('in-core', [[0, '#fffbd0'], [0.35, '#ffb81f'], [0.7, '#ff4a00'], [1, '#7a0800']]),
  radial('in-aura', [[0, '#ff6a00', 0.42], [0.6, '#d01800', 0.18], [1, '#d01800', 0]]),
  '<pattern id="gv-in-flute" width="46" height="12" patternUnits="userSpaceOnUse"><rect width="46" height="3.4" fill="#ff5a00" opacity=".75"/><rect y="1" width="46" height="1.2" fill="#ffe08a" opacity=".8"/></pattern>',
  '<clipPath id="gv-in-clip"><path d="M97 112L113 101L131 108L148 95L159 108L177 101L197 104L205 114L226 101L237 114L262 103L271 116L290 108L301 119V144L291 157L269 150L233 150L180 156L170 160L174 171L134 172L138 212L129 243L109 253L72 253L61 233L81 183L96 158Z"/></clipPath>',
  // 은하 성운
  vertical('nb-hull', [[0, '#d8ceff'], [0.09, '#7560c8'], [0.4, '#2a1d62'], [0.72, '#130c36'], [1, '#43309a']]),
  diagonal('nb-edge', [[0, '#ffffff'], [0.3, '#b36bff'], [0.65, '#5fe8ff'], [1, '#ff7ae0']]),
  diagonal('nb-void', [[0, '#05021a'], [0.5, '#22105a'], [1, '#04213e']]),
  diagonal('nb-crystal', [[0, '#ffffff'], [0.35, '#a4f4ff'], [0.7, '#8a6cff'], [1, '#ff8ae4']]),
  vertical('nb-ring', [[0, '#ffffff'], [0.3, '#8ff6ff'], [0.7, '#b36bff'], [1, '#ff7ae0']]),
  across('nb-nova', [[0, '#ffffff'], [0.35, '#9ff3ff'], [0.7, '#b36bff'], [1, '#5a20c0', 0.15]]),
  radial('nb-core', [[0, '#ffffff'], [0.3, '#a4f6ff'], [0.65, '#8a4cff'], [1, '#1a0850']]),
  radial('nb-halo-m', [[0, '#ff5ad8', 0.55], [0.55, '#8a3cff', 0.22], [1, '#8a3cff', 0]]),
  radial('nb-halo-c', [[0, '#8ff6ff', 0.75], [0.5, '#3aa8ff', 0.25], [1, '#3aa8ff', 0]]),
  '<pattern id="gv-nb-flute" width="46" height="14" patternUnits="userSpaceOnUse"><rect width="46" height="2" fill="#8ff6ff" opacity=".55"/><rect y="6" width="46" height="1" fill="#ff7ae0" opacity=".45"/></pattern>',
  '<clipPath id="gv-nb-window"><path d="M190 118C220 111 262 113 286 120V141C262 148 220 150 190 143Z"/></clipPath>',
  '<clipPath id="gv-nb-clip"><path d="M97 116C103 105 117 100 134 100L170 102L182 111C212 103 262 104 292 112L302 121V140L292 149C262 158 212 158 182 150L169 169L134 171L137 164C133 190 131 210 125 232C121 246 108 252 93 250C72 248 61 239 66 224L82 177L97 150Z"/></clipPath>',
].join('');

export const GUN_ART = Object.freeze({ chrome: chrome(), peacemaker: peacemaker(), reaper: reaper(), dragon: dragon(), inferno: inferno(), nebula: nebula() });
export const GUN_ART_DEFS = DEFS;

/** 효과 · 화염 · 연기가 아닌 부품 = 기본 총 */
const OVERLAYS = ['gun-double', 'gun-neon', 'gun-laser', 'muzzle-flash', 'gun-smoke'];

export function installGunArt(svg) {
  const body = svg?.querySelector('.gun-body');
  const defs = svg?.querySelector('defs');
  if (!body || !defs || body.querySelector('.gun-art')) return;
  for (const part of body.children) {
    if (!OVERLAYS.some((cls) => part.classList.contains(cls))) part.classList.add('gun-base');
  }
  defs.insertAdjacentHTML('beforeend', DEFS);
  const art = Object.entries(GUN_ART).map(([id, markup]) => `<g class="gun-art gun-art-${id}" aria-hidden="true">${markup}</g>`).join('');
  const heat = body.querySelector('.gun-double'); // 더블샷의 달아오름은 전용 그림 위에도 보이게 그 앞에
  if (heat) heat.insertAdjacentHTML('beforebegin', art);
  else body.insertAdjacentHTML('beforeend', art);
}
