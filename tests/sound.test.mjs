// 효과음 설계 검증 (브라우저 없음 · 소리 그래프를 기록하는 가짜 AudioContext): node tests/sound.test.mjs
//   1. 실탄(좁은 방의 대구경 리볼버): ① 0~15ms 2~5kHz 해머 · 뇌관 클릭 ② 0~80ms 400→45Hz 급강하 + 포화 노이즈 폭발 ③ 0~180ms 110→50Hz 저음 펀치
//      ④ 50~650ms 방 울림(ConvolverNode + 어두운 로우패스) — 직접음은 지수 감쇠 · 총성 전용 체인(증폭 → DynamicsCompressor → 소프트클립 → 마스터) · '띠딩' 없음
//      더블샷: 저음 · 폭발 · 잔향 증폭 + 더 낮은 한 겹
//   2. 공포탄: 빈 쇳소리 '찰칵' + 공기 빠지는 소리 (음정 · 저음 · 잔향 · 압축 없음 — 실탄과 극명한 대비) · 화면 조작 클릭은 0.06초
//   3. 피격 · 아이템: 총성 뒤에 '띠딩'으로 들리던 경고음 · 귀울림 · 고배음 없음
//   4. 배경음: 드문 먼 소리까지 전부 돌려 봐도 1kHz 이상 오실레이터 없음 (유리잔 '챙' 제거)
//   5. 실탄 녹음(public/sounds/live-shot.mp3): 실탄에만 · 앞 무음 건너뛰기 · 크기 맞춤 · 마스터로 직접 · 실패하면 합성음
import { readFileSync } from 'node:fs';
import { SoundEngine, LOBBY_MUSIC, COUNTDOWN } from '../src/ui/soundEngine.js';

const T0 = performance.now();
let pass = 0;
const fails = [];
const ok = (cond, name) => { if (cond) pass += 1; else { fails.push(name); console.log(`  ✗ ${name}`); } };
const near = (got, want, tol, name) => ok(Math.abs(got - want) <= tol, `${name} (got ${got}, want ${want}±${tol})`);

// ───────── 소리 그래프를 기록하는 가짜 Web Audio ─────────
class Param {
  constructor(value = 0) { this.value = value; this.events = []; }
  cancelScheduledValues() {}
  setValueAtTime(v, t) { this.value = v; this.events.push(['set', v, t]); }
  linearRampToValueAtTime(v, t) { this.value = v; this.events.push(['lin', v, t]); }
  exponentialRampToValueAtTime(v, t) { this.value = v; this.events.push(['exp', v, t]); }
  setTargetAtTime(v, t) { this.value = v; this.events.push(['target', v, t]); }
}
class Node {
  constructor(ctx, kind) {
    Object.assign(this, { ctx, kind, started: false, to: null, onended: null, type: '' });
    this.gain = new Param(1);
    this.frequency = new Param(440);
    this.Q = new Param(1);
    this.playbackRate = new Param(1);
    for (const name of ['threshold', 'knee', 'ratio', 'attack', 'release']) this[name] = new Param(0); // DynamicsCompressorNode
    this.curve = null; // WaveShaperNode
    this.buffer = null; // BufferSource · ConvolverNode
    this.normalize = true;
    ctx.nodes.push(this);
  }
  connect(to) { this.to = to; return to; }
  disconnect() {}
  start(_when, offset) { this.started = true; this.offset = offset; }
  stop(when) { (this.stops ??= []).push(when ?? 0); }
}
class FakeAudioContext {
  constructor() { Object.assign(this, { state: 'running', currentTime: 0, sampleRate: 48000, destination: {}, nodes: [] }); }
  createGain() { return new Node(this, 'gain'); }
  createOscillator() { return new Node(this, 'osc'); }
  createBufferSource() { return new Node(this, 'source'); }
  createBiquadFilter() { return new Node(this, 'filter'); }
  createWaveShaper() { return new Node(this, 'shaper'); }
  createDynamicsCompressor() { return new Node(this, 'compressor'); }
  createConvolver() { return new Node(this, 'convolver'); }
  createBuffer(_ch, length, rate) { return { duration: length / rate, getChannelData: () => new Float32Array(length) }; }
}

const engine = () => {
  const ctx = new FakeAudioContext();
  return { ctx, sound: new SoundEngine({ context: ctx }) };
};
// 효과음 하나를 재생하고 겹(voice)마다 정리한다: { kind, type, f0, fEnd, glide, filters, peak, end, silentEnd }
function render(play) {
  const { ctx, sound } = engine();
  const before = ctx.nodes.length;
  const returned = play(sound);
  const voices = [];
  for (const src of ctx.nodes.slice(before).filter((n) => (n.kind === 'osc' || n.kind === 'source') && n.started && n.onended)) {
    const filters = [];
    let node = src.to;
    let shaped = false;
    while (node && (node.kind === 'filter' || node.kind === 'shaper')) { if (node.kind === 'filter') filters.push(node); else shaped = true; node = node.to; }
    const route = []; // 엔벌로프 뒤 경로: 노드 종류들 (마지막은 destination)
    for (let n = node?.to; n; n = n.to) route.push(n.kind);
    const out = node?.to ?? null; // 엔벌로프 다음 노드
    const env = node?.gain.events ?? [];
    const exps = env.filter((e) => e[0] === 'exp');
    const fe = src.frequency.events;
    voices.push({
      kind: src.kind,
      type: src.type,
      shaped,
      route,
      out,
      comp: (() => { for (let n = out; n; n = n.to) if (n.kind === 'compressor') return { threshold: n.threshold.value, ratio: n.ratio.value, knee: n.knee.value, attack: n.attack.value }; return null; })(),
      f0: fe[0]?.[1] ?? src.frequency.value,
      fEnd: fe.findLast((e) => e[0] === 'exp')?.[1] ?? null,
      glide: fe.findLast((e) => e[0] === 'exp') ? fe.findLast((e) => e[0] === 'exp')[2] - fe[0][2] : 0,
      filters: filters.map((f) => ({
        type: f.type,
        f0: f.frequency.events[0]?.[1],
        fEnd: f.frequency.events.find((e) => e[0] === 'exp')?.[1] ?? null,
        sweep: f.frequency.events.find((e) => e[0] === 'exp')?.[2] - f.frequency.events[0][2],
      })),
      peak: exps[0]?.[1] ?? 0,
      start: env[0]?.[2] ?? 0,
      end: exps.at(-1)?.[2] ?? 0, // 소리가 −80dB 에 닿는 시각
      endLevel: exps.at(-1)?.[1] ?? 1,
      allExponential: env.length > 0 && env.slice(1).every((e) => e[0] === 'exp'),
    });
  }
  const t0 = Math.min(...voices.map((v) => v.start));
  return { returned, voices, t0, length: Math.max(...voices.map((v) => v.end)) - t0, oscs: voices.filter((v) => v.kind === 'osc'), noises: voices.filter((v) => v.kind === 'source') };
}

// ───────── 1. 실탄 ─────────
const dryRoute = JSON.stringify(['gain', 'compressor', 'shaper', 'gain', null]);
const roomRoute = JSON.stringify(['convolver', 'filter', 'gain', 'gain', 'compressor', 'shaper', 'gain', null]);
const span = (v) => v.end - v.start;
const isRoom = (v) => v.route[0] === 'convolver';
const gunshot = render((s) => s.playGunshot());
{
  const g = gunshot;
  const dry = g.voices.filter((v) => !isRoom(v));
  ok(g.voices.length === 10, `1 네 겹 = 클릭 2 + 폭발 5 + 저음 2 + 방 울림 1 (${g.voices.length}개 소리)`);
  ok(g.returned >= 0.65 && g.returned <= 0.75, `1 잔향까지 0.65초 남짓 — 반환 ${g.returned.toFixed(3)}초`);
  ok(dry.every((v) => v.end - g.t0 <= 0.1801), `1 직접음은 0.18초 안에 끝 (${Math.max(...dry.map((v) => v.end - g.t0)).toFixed(4)}초)`);
  ok(g.voices.every((v) => v.allExponential && v.endLevel <= 0.0001), '1 모든 겹이 지수 감쇠(exponentialRamp)로 무음까지');
  ok(g.oscs.every((v) => ['sine', 'triangle', 'square'].includes(v.type)) && g.oscs.filter((v) => v.type === 'sine').every((v) => v.f0 <= 120), '1 사인파는 저음 펀치에만 (사인 알림음 · 톱니 없음)');

  // ① 해머 · 뇌관 타격 0~15ms
  const click = g.voices.filter((v) => span(v) <= 0.0151);
  ok(click.length === 2, `1 ① 0~15ms 에 끝나는 타격음 두 겹 (${click.length})`);
  ok(click.some((v) => v.kind === 'source' && v.filters.some((f) => f.type === 'highpass' && f.f0 >= 2000) && v.filters.some((f) => f.type === 'lowpass' && f.f0 <= 5000)), '1 ① 2~5kHz 로 깎은 노이즈 클릭');
  ok(click.some((v) => v.kind === 'osc' && v.f0 === 4800 && v.fEnd === 2100 && v.filters[0]?.type === 'bandpass' && v.filters[0].f0 >= 2000), '1 ① 금속 트랜지언트 4.8k → 2.1kHz');
  ok(g.oscs.filter((v) => v.f0 > 1000).every((v) => span(v) <= 0.0151), '1 ① 1kHz 넘는 오실레이터는 15ms 안에만 (고음 띠딩 없음)');

  // ② 화약 폭발 0~80ms
  const drop = g.oscs.find((v) => v.f0 === 400);
  ok(drop && drop.fEnd === 45 && drop.shaped, '1 ② 400Hz → 45Hz 급강하를 WaveShaper 로 포화');
  near(drop?.glide ?? 0, 0.07, 0.0001, '1 ② 급강하 0.07초');
  ok(drop && span(drop) <= 0.0801, '1 ② 폭발 피치 드롭은 0.08초 안');
  const burst = g.noises.find((v) => v.shaped && v.filters.some((f) => f.type === 'lowpass' && f.f0 === 7500));
  ok(burst && span(burst) <= 0.0801 && burst.filters.some((f) => f.type === 'lowpass' && f.fEnd === 1100), '1 ② 포화시킨 노이즈 버스트 0~80ms (7.5k → 1.1kHz)');
  ok(g.noises.filter((v) => v.shaped).length >= 3, '1 ② 노이즈 포화(디스토션) 겹: 버스트 · 중음 크랙 · 몸통');

  // ③ 저음 펀치 0~180ms
  const punch = g.oscs.find((v) => v.type === 'sine');
  ok(punch && punch.f0 === 110 && punch.fEnd === 50 && span(punch) <= 0.1801 && span(punch) >= 0.15, `1 ③ 서브 베이스 110 → 50Hz, 0.18초 (${punch ? span(punch).toFixed(3) : '-'})`);
  ok(g.oscs.some((v) => v.f0 === 165 && v.fEnd === 60 && v.shaped), '1 ③ 작은 스피커용 배음 (포화)');
  ok(punch.peak >= 0.8, `1 ③ 저음 펀치 출력 ${punch.peak} ≥ 0.8`);

  // ④ 방 울림 50~650ms
  const room = g.voices.filter(isRoom);
  ok(room.length === 1 && JSON.stringify(room[0].route) === roomRoute, `1 ④ 폭발음 하나를 방 울림으로 (경로 ${JSON.stringify(room[0]?.route)})`);
  const conv = room[0]?.out;
  near(conv?.buffer?.duration ?? 0, 0.65, 0.001, '1 ④ 임펄스 응답 0.65초');
  ok(conv?.normalize === false && conv.to?.type === 'lowpass' && conv.to.frequency.value <= 1600, '1 ④ 잔향은 어둡게 깎는다 (로우패스 ≤ 1.6kHz)');

  // 총성 전용 체인
  ok(dry.every((v) => JSON.stringify(v.route) === dryRoute), `1 직접음은 증폭 버스 → 컴프레서 → 소프트클립 → 마스터 (경로 ${JSON.stringify(dry[0].route)})`);
  ok(dry.every((v) => v.out.kind === 'gain' && v.out.gain.value > 1), '1 총성 버스는 1 보다 크게 증폭');
  ok(g.voices.every((v) => v.comp && v.comp.ratio >= 4 && v.comp.threshold <= -6 && v.comp.attack <= 0.002), `1 DynamicsCompressor 가 피크를 누른다 (threshold ${g.voices[0].comp?.threshold}dB · ratio ${g.voices[0].comp?.ratio})`);
}
{
  // 소프트클립 곡선: 어떤 입력에도 ±1 을 넘지 않고, 0 은 0, 단조 증가 — 컴프레서가 놓친 피크의 마지막 방어선
  const { ctx } = engine();
  const clip = ctx.nodes.find((n) => n.kind === 'shaper');
  const c = clip?.curve;
  ok(c instanceof Float32Array && c.length >= 256, '1 소프트클립 곡선이 설정돼 있다');
  ok(c && Math.max(...c) <= 1 && Math.min(...c) >= -1, '1 소프트클립 출력은 ±1 을 넘지 않는다');
  ok(c && Math.abs(c[0] + 1) < 1e-6 && Math.abs(c.at(-1) - 1) < 1e-6, '1 소프트클립 양 끝은 ±1 (큰 입력도 ±1 로)');
  ok(c && c.every((v, i) => i === 0 || v >= c[i - 1]), '1 소프트클립은 단조 증가 (소리가 뒤집히지 않는다)');
}


// ───────── 1-1. 더블샷: 저음 · 폭발 · 잔향이 한 단계 더 ─────────
{
  const d = render((s) => s.playGunshot({ double: true }));
  const pick = (r, test) => r.voices.find(test);
  const sub = (r) => pick(r, (v) => v.kind === 'osc' && v.f0 === 110);
  const boom = (r) => pick(r, (v) => v.kind === 'source' && v.filters.some((f) => f.type === 'lowpass' && f.f0 === 7500));
  const send = (r) => pick(r, isRoom);
  ok(d.voices.length === gunshot.voices.length + 1, '1-1 더블샷은 더 낮은 저음 한 겹이 추가');
  ok(d.oscs.some((v) => v.f0 < 80 && v.fEnd <= 40), "1-1 추가 겹: 78 → 36Hz '쿵'");
  ok(sub(d).peak >= sub(gunshot).peak * 1.3 && span(sub(d)) > span(sub(gunshot)) * 1.3, '1-1 저음 펀치가 더 크고 길다');
  ok(boom(d).peak >= boom(gunshot).peak * 1.3, '1-1 폭발 파열음이 더 크다');
  ok(send(d).peak >= send(gunshot).peak * 1.3, '1-1 잔향도 더 크다');
  ok(d.voices.every((v) => v.comp), '1-1 키운 만큼 같은 컴프레서 · 소프트클립을 지난다 (넘치지 않게)');
}

// ───────── 1-2. 화면을 떠나면 방 안에 남은 꼬리도 버린다 ─────────
{
  const { ctx, sound } = engine();
  const rooms = () => ctx.nodes.filter((n) => n.kind === 'convolver').length;
  const before = rooms();
  sound.playGunshot();
  await sound.suspend();
  ok(before === 1 && rooms() === 2, `1-2 suspend 하면 울림 노드를 갈아 끼운다 (${before} → ${rooms()})`);
  await sound.resume();
  await sound.suspend();
  ok(rooms() === 2, '1-2 울린 것이 없으면 다시 만들지 않는다');
}

// ───────── 2. 공포탄 · 화면 클릭 ─────────
{
  const b = render((s) => s.playBlank());
  ok(b.oscs.length === 0, '2 공포탄에는 오실레이터가 없다 (음정 있는 울림 없음)');
  ok(b.noises.length === 3, `2 '찰' · '칵' · 공기 빠지는 '푸슉' (${b.noises.length}겹)`);
  ok(b.length <= 0.14 && b.length >= 0.1 && b.returned < 0.2, `2 짧다 (${b.length.toFixed(3)}초)`);
  ok(b.noises.every((v) => v.filters.every((f) => f.f0 >= 1000)), '2 저음이 없는 가벼운 쇳소리');
  ok(b.voices.every((v) => JSON.stringify(v.route) === JSON.stringify(['gain', null])), '2 증폭 · 압축 · 잔향 없음 (실탄 체인을 타지 않는다)');
  ok(b.returned < gunshot.returned / 3, '2 실탄보다 훨씬 짧다 — 확실히 구분');
  const loudest = (r) => r.voices.reduce((sum, v) => sum + v.peak * (v.out?.gain.value ?? 1), 0);
  ok(loudest(gunshot) > loudest(b) * 4, `2 실탄의 총 출력이 공포탄의 4배 이상 (${loudest(gunshot).toFixed(1)} vs ${loudest(b).toFixed(1)})`);
  ok(b.voices.every((v) => v.allExponential && v.endLevel <= 0.0001), '2 모든 겹이 지수 감쇠로 깔끔하게 끝');

  const c = render((s) => s.playClick());
  ok(c.oscs.length === 0 && c.length <= 0.0615 && c.length >= 0.055, `2 화면 클릭은 음정 없이 0.06초 (${c.length.toFixed(4)})`);
  const band = c.noises[0].filters;
  ok(band.some((f) => f.type === 'highpass' && f.f0 === 800) && band.some((f) => f.type === 'lowpass' && f.f0 === 2500), '2 클릭: 800~2500Hz 로 깎은 노이즈');
  ok(c.voices.every((v) => JSON.stringify(v.route) === JSON.stringify(['gain', null])), '2 클릭은 총성 체인을 타지 않는다');
  const locked = engine();
  locked.sound.setInGame(false);
  ok(locked.sound.playBlank() === 0 && locked.sound.playGunshot({ double: true }) === 0, '2 판 밖에서는 실탄 · 공포탄 소리가 나지 않는다');
}

// ───────── 3. 피격 · 아이템 · 그 밖 ─────────
{
  const d = render((s) => s.playDamage());
  ok(d.oscs.every((v) => v.type === 'sine' && v.f0 <= 200), `3 피격음 오실레이터는 저음 사인뿐 (${d.oscs.map((v) => `${v.type}${v.f0}Hz`).join(',')}) — 경고음 · 귀울림 없음`);
  ok(d.voices.length === 2, `3 피격음은 둔탁한 '퍽' 두 겹 (${d.voices.length}겹)`);
  ok(d.voices.every((v) => v.comp), '3 피격음도 총성 체인을 지난다 — 총성과 겹쳐도 넘치지 않게');
  ok(d.length <= 0.3, `3 피격음이 0.3초 안에 끝 (${d.length.toFixed(3)}초)`);
  ok(d.voices.every((v) => v.allExponential && v.endLevel <= 0.0001), '3 피격음도 지수 감쇠로 뚝 끝');

  const it = render((s) => s.playItem());
  ok(it.oscs.every((v) => v.f0 <= 1300), `3 아이템 소리 오실레이터 최고 ${Math.max(...it.oscs.map((v) => v.f0)).toFixed(0)}Hz ≤ 1300 (고배음 '띠링' 없음)`);
  ok(it.length <= 0.3, `3 아이템 소리가 0.3초 안에 끝 (${it.length.toFixed(3)}초)`);

  const rl = render((s) => s.playReload());
  ok(rl.returned > 0 && rl.oscs.every((v) => v.type !== 'sawtooth'), '3 장전 소리: 톱니파 없음');
  ok(rl.oscs.filter((v) => v.f0 > 1000).every((v) => v.end - v.start <= 0.06), '3 장전 \'철컥\'의 고음 금속 울림은 0.06초 이하 (길게 울리는 \'띠링\' 없음)');
  const hb = render((s) => s.playHeartbeat());
  ok(hb.returned > 0 && hb.oscs.every((v) => v.f0 <= 200), '3 심장박동은 저음뿐');
}

// ───────── 4. 배경음 — 드문 먼 소리를 잔뜩 예약해서 전부 확인 ─────────
{
  const { ctx, sound } = engine();
  const realRandom = Math.random;
  let seed = 7;
  Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // 매번 같은 순서 → 세 종류가 모두 나온다
  try {
    sound.startAmbient({ preschedule: 6000 }); // 9~25초 간격 → 300개 안팎
  } finally {
    Math.random = realRandom;
  }
  sound.stopAmbient({ fade: 0.05 });
  const oscs = ctx.nodes.filter((n) => n.kind === 'osc');
  const freqs = oscs.flatMap((o) => [o.frequency.value, ...o.frequency.events.map((e) => e[1])]);
  ok(oscs.length > 100, `4 배경음 오실레이터 ${oscs.length}개 점검 (먼 소리 수백 개 포함)`);
  ok(Math.max(...freqs) < 1000, `4 배경음 오실레이터 최고 ${Math.max(...freqs).toFixed(0)}Hz < 1000 — 유리잔 '챙' · 차임 없음`);
}

// ───────── 5. 실탄 녹음 ─────────
{
  const file = readFileSync(new URL('../public/sounds/live-shot.mp3', import.meta.url));
  ok(file.length > 10_000 && (file.subarray(0, 3).toString() === 'ID3' || (file[0] === 0xff && (file[1] & 0xe0) === 0xe0)), '5 public/sounds/live-shot.mp3 가 MP3 파일 (' + file.length + 'B)');

  // 가짜 녹음: 0.5초, 앞 0.1초는 무음, 최대 0.5
  const rate = 48000;
  const data = new Float32Array(rate / 2);
  for (let i = rate / 10; i < data.length; i += 1) data[i] = i === rate / 10 ? 0.5 : 0.3 * Math.sin(i);
  const buffer = { duration: 0.5, sampleRate: rate, numberOfChannels: 1, getChannelData: () => data };
  const loaded = async (fetchImpl) => {
    const { ctx, sound } = engine();
    ctx.decodeAudioData = (_bytes, resolve) => { resolve(buffer); };
    const okLoad = await sound.loadShotSample(fetchImpl);
    return { ctx, sound, okLoad };
  };
  const requested = [];
  const fine = async (url) => { requested.push(url); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
  const voicesOf = (ctx, from) => ctx.nodes.slice(from).filter((n) => n.kind === 'source' && n.started);

  const { ctx, sound, okLoad } = await loaded(fine);
  ok(okLoad && sound.shotSampleReady && requested[0].endsWith('/public/sounds/live-shot.mp3'), '5 녹음을 불러온다 (' + (requested[0] ?? '').split('/').slice(-3).join('/') + ')');
  let from = ctx.nodes.length;
  const seconds = sound.playGunshot();
  let voices = voicesOf(ctx, from);
  ok(voices.length === 1 && voices[0].buffer === buffer && ctx.nodes.slice(from).every((n) => !['osc', 'convolver', 'compressor'].includes(n.kind)), '5 실탄 = 녹음 하나 (합성 겹 없음)');
  ok(voices[0].to.kind === 'gain' && voices[0].to.to.kind === 'gain' && voices[0].to.to.to === ctx.destination, '5 크기 맞춤 → 마스터 → 출력 (총성 압축 · 포화를 거치지 않는다)');
  near(voices[0].to.gain.value, 0.85 / 0.5, 0.001, '5 녹음의 최대 크기를 0.85 로 맞춘다');
  near(seconds, 0.5 - (0.1 - 0.003), 0.002, '5 앞의 무음은 건너뛰고 재생 (섬광과 맞게)');
  from = ctx.nodes.length;
  sound.playGunshot({ double: true });
  voices = voicesOf(ctx, from);
  ok(voices[0].playbackRate.value === 0.9 && voices[0].to.gain.value > 0.85 / 0.5 && voices[0].to.gain.value * 0.5 < 1, '5 더블샷: 조금 낮고 크게 (그래도 최대 1 미만)');
  from = ctx.nodes.length;
  ok(sound.playDamage() === 0 && ctx.nodes.length === from, '5 녹음을 쓰면 합성 피격음을 겹치지 않는다 (출력이 넘치지 않게)');
  from = ctx.nodes.length;
  sound.playBlank();
  ok(voicesOf(ctx, from).every((v) => v.buffer !== buffer), '5 공포탄에는 녹음을 쓰지 않는다');
  sound.setInGame(false);
  ok(sound.playGunshot() === 0, '5 판 밖에서는 녹음도 나지 않는다');

  const broken = await loaded(async () => ({ ok: false, status: 404 }));
  from = broken.ctx.nodes.length;
  broken.sound.playGunshot();
  ok(!broken.okLoad && !broken.sound.shotSampleReady && broken.ctx.nodes.slice(from).some((n) => n.kind === 'osc'), '5 불러오기에 실패하면 합성 총성이 대신 난다');
  ok(broken.sound.playDamage() > 0, '5 합성 총성일 때는 피격음도 그대로');
}

// ───────── 6. 로비 BGM ─────────
{
  const ctx = new FakeAudioContext();
  const sound = new SoundEngine({ context: ctx, inGame: false });
  const [master, ambientBus] = ctx.nodes; // #setup 이 처음 만드는 두 GainNode
  const from = ctx.nodes.length;
  sound.setLobbyMusic(true, { preschedule: LOBBY_MUSIC.beat * LOBBY_MUSIC.loopBeats });
  const made = ctx.nodes.slice(from);
  const sources = made.filter((n) => (n.kind === 'osc' || n.kind === 'source') && n.started);
  ok(sound.lobbyMusic === 'synth' && sources.length >= 25, `6 파일이 없으면 합성 루프: 드론 + 한 바퀴 선율 (${sources.length}개 소리)`);
  const out = made[0];
  const reaches = (node, goal) => { for (let n = node; n; n = n.to) if (n === goal) return true; return false; };
  ok(out.to === ambientBus && sources.every((s) => reaches(s, out)) && !sources.some((s) => reaches(s, master)), '6 모두 배경음 버스로 (배경음 음량 · 음소거를 따르고, 효과음 버스와 섞이지 않는다)');
  ok(out.gain.events[0][1] === 0 && out.gain.events[1][0] === 'lin' && out.gain.events[1][1] === 1 && out.gain.events[1][2] === LOBBY_MUSIC.fadeIn, '6 2.5초에 걸쳐 페이드인');
  const freqs = sources.filter((s) => s.kind === 'osc').flatMap((o) => [o.frequency.value, ...o.frequency.events.map((e) => e[1])]);
  ok(Math.max(...freqs) <= 700, `6 낮고 어두운 음만 (최고 ${Math.max(...freqs).toFixed(0)}Hz)`);
  const again = ctx.nodes.length;
  sound.setLobbyMusic(true);
  ok(ctx.nodes.length === again, '6 이미 켜져 있으면 겹쳐 틀지 않는다');

  sound.setInGame(true); // 판 시작
  const end = LOBBY_MUSIC.fadeOut;
  ok(sound.lobbyMusic === null && out.gain.events.at(-1)[1] === 0 && Math.abs(out.gain.events.at(-1)[2] - end) < 1e-9, '6 판이 열리면 0.8초에 걸쳐 페이드아웃');
  ok(sources.every((s) => (s.stops ?? []).some((t) => t <= end + 0.06)), '6 드론 · 예약해 둔 음까지 모두 멈춘다 (잔음 없음)');
  sound.setLobbyMusic(true);
  ok(sound.lobbyMusic === null, '6 판 안에서는 로비 BGM 이 켜지지 않는다');
  sound.setInGame(false);
  sound.setLobbyMusic(true);
  ok(sound.lobbyMusic === 'synth', '6 로비로 돌아오면 다시');
  sound.setMuted(true);
  ok(ambientBus.gain.value === 0, '6 음소거면 로비 BGM 도 무음');
  sound.setLobbyMusic(false);
  ok(sound.lobbyMusic === null, '6 끄기');
}
{
  // lobby-bgm.mp3 가 있으면 그 파일을 반복, 404 면 합성
  const withFile = async (res) => {
    const ctx = new FakeAudioContext();
    const buffer = { duration: 12 };
    ctx.decodeAudioData = (_bytes, resolve) => { resolve(buffer); };
    const sound = new SoundEngine({ context: ctx, inGame: false });
    const asked = [];
    const has = await sound.loadLobbyTrack(async (url) => { asked.push(url); return res; });
    sound.setLobbyMusic(true);
    return { ctx, sound, buffer, has, asked };
  };
  const file = await withFile({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  const loop = file.ctx.nodes.filter((n) => n.kind === 'source' && n.started && n.buffer === file.buffer);
  ok(file.has && file.asked[0].endsWith('/public/sounds/lobby-bgm.mp3') && file.sound.lobbyMusic === 'file', '6 lobby-bgm.mp3 가 있으면 우선 재생');
  ok(loop.length === 1 && loop[0].loop === true && file.ctx.nodes.filter((n) => n.kind === 'osc').length === 0, '6 파일은 한 개를 반복 재생 (합성음은 겹치지 않는다)');
  ok(loop[0].offset === LOBBY_MUSIC.trackStart, '6 처음 켤 때는 조용한 도입부를 건너뛴다');
  file.sound.setInGame(true);
  ok((loop[0].stops ?? []).length === 1, '6 판이 열리면 파일도 멈춘다');
  const none = await withFile({ ok: false, status: 404 });
  ok(!none.has && none.sound.lobbyMusic === 'synth', '6 파일이 없으면(404) 합성 루프');
  none.sound.setLobbyMusic(false);
}

// ───────── 7. 턴 막바지 카운트다운 ─────────
{
  const ctx = new FakeAudioContext();
  const sound = new SoundEngine({ context: ctx });
  const [master, ambientBus] = ctx.nodes;
  ok(sound.setCountdown(12_000) === false && sound.setCountdown(0) === false && sound.setCountdown(null) === false && !sound.countdownPlaying, '7 10초 밖 · 시간 끝 · null 이면 울리지 않는다');
  const from = ctx.nodes.length;
  ok(sound.setCountdown(10_000, { lookahead: 20 }) && sound.countdownPlaying, '7 10초 이하면 시작');
  const made = ctx.nodes.slice(from);
  const out = made[0];
  const sources = made.filter((n) => (n.kind === 'osc' || n.kind === 'source') && n.started);
  const reaches = (node, goal) => { for (let n = node; n; n = n.to) if (n === goal) return true; return false; };
  ok(out.to === ambientBus && sources.every((s) => reaches(s, out)) && !sources.some((s) => reaches(s, master)), '7 배경음 버스로만 (총성 · 효과음 버스와 분리)');
  ok(sources.filter((s) => s.kind === 'osc').every((o) => o.frequency.value <= 200 && o.frequency.events.every((e) => e[1] <= 200)), '7 오실레이터는 심장박동 · 서브베이스의 저음뿐 (초침은 노이즈)');
  const thumps = made.filter((n) => n.kind === 'osc' && n.frequency.events[0]?.[1] === 56).map((n) => n.frequency.events[0][2]);
  const gaps = thumps.slice(1).map((t, i) => t - thumps[i]);
  ok(thumps.length >= 11 && thumps.at(-1) < 10, `7 남은 10초 동안만 예약 (${thumps.length}박, 마지막 ${thumps.at(-1)?.toFixed(2)}초)`);
  ok(gaps.slice(0, 5).every((g) => Math.abs(g - COUNTDOWN.slow) < 0.01), '7 10~5초: 1초에 한 번');
  ok(gaps.slice(5).every((g, i, a) => g < COUNTDOWN.slow && (i === 0 || g <= a[i - 1])) && gaps.at(-1) < 0.65, `7 5초 아래: 점점 빨라진다 (${gaps.slice(5).map((g) => g.toFixed(2)).join(' ')})`);
  const levels = made.filter((n) => n.kind === 'osc' && n.frequency.events[0]?.[1] === 56).map((n) => n.to.gain.events.find((e) => e[0] === 'exp')[1]);
  ok(levels.every((v, i) => i === 0 || v >= levels[i - 1]) && levels.at(-1) > levels[0] * 1.2, `7 점점 커진다 (${levels[0].toFixed(2)} → ${levels.at(-1).toFixed(2)})`);
  const gun = Math.max(...gunshot.voices.map((v) => v.peak));
  ok(levels.at(-1) < gun / 2, '7 가장 큰 박도 합성 총성 최대 겹의 절반 아래 (격발음을 덮지 않는다)');

  sound.stopCountdown();
  ok(!sound.countdownPlaying && out.gain.events.at(-1)[1] === 0 && out.gain.events.at(-1)[2] <= 0.0121, '7 정지: 12ms 만에 무음');
  ok(sources.every((s) => (s.stops ?? []).some((t) => t <= 0.0151)), `7 정지: 예약해 둔 박 · 서브베이스까지 ${sources.length}개 소리를 모두 끊는다 (잔음 없음)`);
  const before = ctx.nodes.length;
  sound.stopCountdown();
  ok(ctx.nodes.length === before, '7 두 번 멈춰도 안전');

  sound.setCountdown(4000);
  sound.setInGame(false);
  ok(!sound.countdownPlaying && sound.setCountdown(4000) === false, '7 판이 끝나면 멈추고, 판 밖에서는 켜지지 않는다');
  sound.setInGame(true);
  sound.setCountdown(4000);
  sound.setMuted(true);
  ok(ambientBus.gain.value === 0, '7 음소거면 카운트다운도 무음');
  sound.stopCountdown();
}
{
  // 갱신이 끊기면 스스로 멈춘다
  const ctx = new FakeAudioContext();
  const sound = new SoundEngine({ context: ctx });
  sound.setCountdown(8000);
  ctx.currentTime = COUNTDOWN.staleSec + 0.1;
  await new Promise((resolve) => setTimeout(resolve, 150));
  ok(!sound.countdownPlaying, '7 0.6초 넘게 갱신이 없으면 스스로 멈춘다');
}

// ───────── 8. 도발 이모티콘의 소리 ─────────
{
  const kinds = ['sweat', 'nod', 'sneer', 'whisper', 'dare', 'slowclap'];
  const made = kinds.map((kind) => render((s) => s.playEmote(kind)));
  ok(made.every((r) => r.voices.length >= 2 && r.length > 0.1 && r.length < 1.6 && r.voices.every((v) => v.allExponential)), `8 이모티콘 소리 6종: 짧게(1.6초 안) 나고 깨끗이 사라진다 (${made.map((r) => r.length.toFixed(2)).join(' ')})`);
  ok(new Set(made.map((r) => JSON.stringify(r.voices.map((v) => [v.kind, Math.round(v.start * 100)])))).size === kinds.length, '8 종류마다 다른 소리');
  const claps = made[5].voices.map((v) => Math.round((v.start - made[5].t0) * 10) / 10);
  ok(claps.some((t) => t >= 0.4) && claps.some((t) => t >= 0.9), '8 느린 박수 세 번');
  ok(render((s) => s.playEmote('nope')).voices.length === 0, '8 모르는 이름은 무음');
}

// ───────── 9. 총기 스킨의 전용 소리 ─────────
{
  const shape = (r) => JSON.stringify(r.voices.map((v) => [v.kind, v.f0 > 0 && v.kind === 'osc' ? Math.round(v.f0) : 0, Math.round((v.start - r.t0) * 100)]));
  const plain = render((s) => s.playGunshot());
  ok(shape(render((s) => s.playGunshot({ skin: 'steel' }))) === shape(plain) && shape(render((s) => s.playGunshot({ skin: 'nope' }))) === shape(plain), '9 기본 총 · 모르는 스킨은 격발음 그대로');
  const everyone = ['gold', 'cyber', 'crimson', 'silver_vampire', 'blood_gold', 'phantom_black', 'gun_chrome', 'gun_gold', 'gun_reaper', 'gun_inferno', 'gun_nebula', 'gun_dragon', 'midnight_viper', 'rose_veil', 'candy_cane'];
  const heard = Object.fromEntries(everyone.map((id) => [id, render((s) => s.playGunshot({ skin: id }))]));
  const bare = ['cyber', 'silver_vampire', 'gun_nebula', 'candy_cane']; // 실탄 녹음을 아예 빼는 총 — 첫 0.1초가 다른 총과 같은 '탕' 이 되지 않게
  ok(everyone.every((id) => heard[id].voices.every((v) => v.allExponential && v.endLevel <= 0.0001)) && everyone.filter((id) => !bare.includes(id)).every((id) => heard[id].voices.length > plain.voices.length), '9 기본 총을 뺀 열다섯 스킨 모두 전용 겹이 얹히고 무음까지 사라진다');
  ok(bare.every((id) => heard[id].voices.length >= 5 && heard[id].voices.every((v) => JSON.stringify(v.route) === JSON.stringify(['gain', 'shaper', 'gain', null]))), `9 녹음 없는 총 ${bare.length}자루: 합성 총성(해머 · 폭발 · 저음 펀치)을 깔지 않고 전용 겹만 리미터를 지나 난다 (${bare.map((id) => heard[id].voices.length).join('·')}겹)`);
  ok(everyone.every((id) => Math.max(...heard[id].voices.map((v) => v.peak)) >= 0.25), '9 어느 총의 전용 겹도 들릴 만한 크기다 (음량 보정)');
  const nearestDouble = (id) => render((s) => s.playGunshot({ skin: id, double: true })).voices.length;
  ok(bare.every((id) => nearestDouble(id) === heard[id].voices.length * 2), '9 더블샷: 녹음이 없는 총도 전용 겹이 한 번 더 겹쳐 터진다 (단발과 다르게 들린다)');
  ok(new Set([...everyone.map((id) => shape(heard[id])), shape(plain)]).size === 16, '9 열여섯 자루의 격발음은 서로 모두 다르다');
  const viper = heard.midnight_viper;
  const rattle = viper.noises.filter((v) => v.end - v.start < 0.05 && v.filters.some((f) => f.type === 'bandpass' && f.f0 >= 5000));
  ok(viper.noises.some((v) => v.filters.some((f) => f.type === 'bandpass' && f.f0 === 4800 && f.fEnd === 8600) && v.end - v.start >= 0.3) && rattle.length >= 12, `9 바이퍼: '쉬익' 숨소리 + 꼬리 떨림 ${rattle.length}번`);
  ok([1760, 1397, 1175, 880].every((f) => heard.rose_veil.oscs.some((v) => v.type === 'sine' && Math.round(v.f0) === f && v.end - v.start >= 0.4)), '9 로즈 베일: 오르골 네 음이 한 계단씩 내려온다');
  const bells = heard.candy_cane.oscs.filter((v) => v.type === 'sine' && v.f0 >= 2700 && v.f0 <= 4300 && v.end - v.start >= 0.15);
  ok(bells.length >= 6 && new Set(bells.map((v) => Math.round(v.f0))).size >= 6, `9 캔디 케인: 높은 썰매 방울 ${bells.length}개가 어긋나게 울린다`);
  const skins = ['gun_chrome', 'gun_gold', 'gun_reaper'];
  const shots = Object.fromEntries(skins.map((id) => [id, render((s) => s.playGunshot({ skin: id }))]));
  const reloads = Object.fromEntries(['steel', ...skins].map((id) => [id, render((s) => s.playReload({ skin: id }))]));
  ok(skins.every((id) => shots[id].voices.length > plain.voices.length && shots[id].voices.every((v) => v.allExponential && v.endLevel <= 0.0001)), '9 전용 겹이 얹히고 모두 무음까지 사라진다');
  const ticks = (r) => Math.max(...r.noises.flatMap((v) => v.filters.filter((f) => f.type === 'bandpass').map((f) => f.f0)));
  ok(ticks(reloads.gun_chrome) > ticks(reloads.steel) * 1.3 && shots.gun_chrome.noises.some((v) => v.filters.some((f) => f.type === 'highpass' && f.f0 >= 4000)), `9 크롬: 맑고 날카로운 고주파 (약실 ${ticks(reloads.gun_chrome).toFixed(0)}Hz > ${ticks(reloads.steel).toFixed(0)}Hz)`);
  const bell = (r) => r.oscs.filter((v) => v.type === 'sine' && [392, 788, 1082, 1595].includes(Math.round(v.f0)) && v.end - v.start > 0.2);
  ok(bell(shots.gun_gold).length >= 3 && reloads.gun_gold.oscs.some((v) => v.type === 'sine' && v.end - v.start > 0.4), `9 황금: 황동 종 울림 (${bell(shots.gun_gold).length}배음)`);
  ok(shots.gun_reaper.oscs.some((v) => v.fEnd <= 30 && v.end - v.start >= 0.6) && reloads.gun_reaper.oscs.some((v) => v.fEnd <= 35) && ticks(reloads.gun_reaper) < ticks(reloads.steel), '9 사신: 서브베이스(30Hz 까지) · 낮은 약실음');
  // 전용 약실음이 없는 총도 장전 소리가 난다 (예전에는 reload 가 없다는 오류로 AI 판이 장전 연출에서 멈췄다)
  const withReload = new Set(['gun_chrome', 'gun_gold', 'gun_reaper']);
  const kinds = (r) => JSON.stringify(r.voices.map((v) => v.kind)); // 약실음은 매번 높낮이가 조금씩 달라서(vary) 겹의 종류만 비교
  const defaultReload = kinds(reloads.steel);
  const others = everyone.filter((id) => !withReload.has(id));
  const reloadErrors = [];
  const reloadShapes = others.map((id) => { try { return kinds(render((s) => s.playReload({ skin: id }))); } catch (err) { reloadErrors.push(`${id}: ${err.message}`); return null; } });
  ok(reloadErrors.length === 0 && others.length >= 12 && reloadShapes.every((s) => s === defaultReload), `9 전용 약실음이 없는 총 ${others.length}자루(새 총 포함)도 기본 약실음으로 장전된다 (${reloadErrors.join(' | ') || '오류 없음'})`);
  ok(new Set(['steel', ...skins].map((id) => shape(reloads[id]))).size === 4, '9 약실 회전음은 네 가지 모두 다르다');

  // 판 밖(상점): 격발은 잠겨도 미리듣기는 난다
  const out = engine();
  out.sound.setInGame(false);
  ok(out.sound.playGunshot({ skin: 'gun_reaper' }) === 0, '9 판 밖에서는 총성이 나지 않는다');
  const from = out.ctx.nodes.length;
  const seconds = out.sound.previewGun('gun_gold');
  const first = out.ctx.nodes.slice(from).filter((n) => (n.kind === 'osc' || n.kind === 'source') && n.started);
  const shotOnly = render((s) => s.playGunshot({ skin: 'gun_gold' }));
  ok(seconds > 0.4 && seconds < 3 && first.length === shotOnly.voices.length, `9 미리듣기: 격발음만 ${seconds.toFixed(2)}초 — 약실 회전음(드르륵)은 섞지 않는다 (${first.length}겹 = 격발 ${shotOnly.voices.length}겹)`);
  ok(everyone.every((id) => render((s) => s.previewGun(id)).voices.length === heard[id].voices.length) && render((s) => s.previewGun('steel')).voices.length === plain.voices.length, '9 어느 총의 미리듣기도 판 안의 격발음과 같은 겹 수');
  first.forEach((n) => { n.stops = []; });
  out.sound.previewGun('gun_chrome');
  ok(first.every((n) => n.stops.length === 1), '9 다시 누르면 앞의 미리듣기를 끊는다');
  await out.sound.suspend();
  ok(out.sound.previewGun('gun_gold') === 0, '9 화면 밖에서는 미리듣기도 나지 않는다');

  // 녹음이 있으면: 녹음의 높낮이를 바꾸고, 겹친 합은 전용 리미터를 지난다
  const { ctx, sound } = engine();
  const data = new Float32Array(4800).map((_, i) => (i > 480 ? 0.5 * Math.sin(i) : 0));
  const buffer = { duration: 0.1, sampleRate: 48000, numberOfChannels: 1, getChannelData: () => data };
  ctx.decodeAudioData = (_bytes, resolve) => { resolve(buffer); };
  await sound.loadShotSample(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  const sample = (skin) => {
    const at = ctx.nodes.length;
    sound.playGunshot({ skin });
    return ctx.nodes.slice(at).find((n) => n.kind === 'source' && n.buffer === buffer);
  };
  const [base, chrome, reaper] = [sample('steel'), sample('gun_chrome'), sample('gun_reaper')];
  ok(base.playbackRate.value === 1 && chrome.playbackRate.value > 1.05 && reaper.playbackRate.value < 0.85, `9 녹음 높낮이: 크롬 ${chrome.playbackRate.value} · 사신 ${reaper.playbackRate.value}`);
  const chain = (node) => { const path = []; for (let n = node.to; n; n = n.to) path.push(n.kind); return path; };
  ok(chain(base)[0] === 'gain' && !chain(base).includes('filter') && !chain(base).includes('shaper'), '9 기본 총: 녹음 → 크기 → 마스터 (필터 · 리미터 없음)');
  ok(chain(chrome).slice(0, 2).join() === 'filter,filter' && chain(chrome).includes('shaper') && chain(reaper).slice(0, 2).join() === 'filter,filter', '9 전용 총성은 녹음에 필터를 걸고 (크롬 · 사신)');
  const limiter = (() => { for (let n = chrome.to; n; n = n.to) if (n.kind === 'shaper') return n; return null; })();
  ok(limiter?.kind === 'shaper' && limiter.curve && Math.max(...limiter.curve) < 1 && Math.min(...limiter.curve) > -1 && limiter.to === base.to.to, '9 전용 총성은 ±1 아래로 누르는 리미터를 지나 마스터로 (기본 총은 마스터 직결)');
  const takes = (skin) => { const at = ctx.nodes.length; sound.playGunshot({ skin }); return ctx.nodes.slice(at).filter((n) => n.kind === 'source' && n.buffer === buffer).length; };
  ok(JSON.stringify([takes('steel'), takes('gun_chrome'), takes('gun_gold'), takes('gun_reaper')]) === JSON.stringify([1, 3, 4, 1]), '9 메아리: 녹음을 늦게 더 들려준다 (기본 · 사신 1번 / 크롬 3번 / 피스메이커 4번)');
  const bareTakes = ['cyber', 'silver_vampire', 'gun_nebula', 'candy_cane'].map(takes);
  ok(bareTakes.every((n) => n === 0) && ['gold', 'crimson', 'blood_gold', 'phantom_black', 'gun_inferno', 'midnight_viper', 'rose_veil', 'gun_dragon'].every((id) => takes(id) >= 1), '9 광선 · 박쥐 · 성운 · 방울은 실탄 녹음을 쓰지 않는다 (나머지는 녹음 위에 얹는다)');
  // 녹음의 비중도 총마다 다르다 — 모든 총이 같은 크기의 같은 녹음을 깔면 서로 비슷하게 들린다
  const level = (skin) => { const at = ctx.nodes.length; sound.playGunshot({ skin }); const src = ctx.nodes.slice(at).find((n) => n.kind === 'source' && n.buffer === buffer); for (let n = src.to; n; n = n.to) if (n.kind === 'gain') return n.gain.events[0]?.[1] ?? n.gain.value; return 0; };
  const levels = Object.fromEntries(['steel', 'midnight_viper', 'rose_veil', 'gun_inferno', 'gun_dragon', 'gun_gold'].map((id) => [id, level(id)]));
  ok(['midnight_viper', 'rose_veil'].every((id) => levels[id] <= levels.steel * 0.55) && ['gun_inferno', 'gun_dragon'].every((id) => levels[id] <= levels.steel * 0.75) && levels.gun_gold > levels.steel, `9 녹음의 비중: 뱀 · 오르골은 기본의 절반 안팎, 불길 · 포효는 3/4 이하, 피스메이커는 기본보다 크다 (${Object.entries(levels).map(([id, v]) => id + ' ' + v.toFixed(2)).join(' · ')})`);
  const clips = (skin) => { const at = ctx.nodes.length; sound.playGunshot({ skin }); const src = ctx.nodes.slice(at).find((n) => n.kind === 'source' && n.buffer === buffer); for (let n = src.to; n; n = n.to) if (n.kind === 'gain') { const end = n.gain.events.find((e) => e[0] === 'exp'); return end ? end[2] - n.gain.events[0][2] : Infinity; } return Infinity; };
  ok(clips('steel') === Infinity && ['gun_chrome', 'gun_gold', 'gun_inferno', 'gold'].every((id) => clips(id) < 0.5), '9 녹음의 꼬리: 기본 총만 길게 남고 나머지는 짧게 닫는다 (메아리가 한 방 한 방 또렷하게)');
}

// ───────── 10. 킬 연출의 소리 ─────────
{
  const ids = ['finisher_blood_moon', 'finisher_gold_rush', 'finisher_reaper_scythe', 'finisher_thunder', 'finisher_white_xmas'];
  const made = Object.fromEntries(ids.map((id) => [id, render((s) => s.playFinisher(id))]));
  ok(ids.every((id) => made[id].returned >= 1 && made[id].returned <= 1.5 && made[id].voices.every((v) => v.allExponential && v.endLevel <= 0.0001)), `10 연출(1.3초)만큼 나고 깨끗이 사라진다 (${ids.map((id) => made[id].returned.toFixed(2)).join(' ')})`);
  ok(ids.every((id) => made[id].voices.every((v) => JSON.stringify(v.route) === JSON.stringify(['gain', 'shaper', 'gain', null]))), '10 모두 리미터를 지난다 (겹친 총성의 꼬리와 함께 넘치지 않게)');
  const blood = made.finisher_blood_moon;
  ok(blood.oscs.some((v) => v.f0 <= 80 && v.fEnd <= 31 && v.end - v.start >= 1) && blood.oscs.filter((v) => v.f0 >= 1800 && v.end - v.start >= 0.6).length >= 2, '10 블러드 문: 묵직한 저음 임팩트 + 날카롭게 남는 잔향');
  const thumps = blood.oscs.filter((v) => v.type === 'sine' && [54, 48].includes(Math.round(v.f0))).map((v) => Math.round((v.start - blood.t0) * 100) / 100);
  ok(thumps.length === 2 && Math.abs(thumps[0] - 0.34) < 0.02 && Math.abs(thumps[1] - 0.62) < 0.02, `10 블러드 문: 달이 두근 · 두근 — 화면의 박동(0.34 · 0.62초)과 맞춘다 (${thumps.join(' · ')})`);
  ok(blood.voices.length <= 40, `10 블러드 문: 겹 ${blood.voices.length}개 (한꺼번에 예약해도 가볍게)`);
  const gold = made.finisher_gold_rush;
  const brass = gold.oscs.filter((v) => v.type === 'sawtooth' && [110, 165].includes(Math.round(v.f0)) && v.end - v.start >= 0.5);
  const clatter = gold.oscs.filter((v) => v.type === 'triangle' && v.f0 >= 1500 && v.f0 <= 3100 && v.end - v.start < 0.12);
  ok(brass.length === 2 && clatter.length >= 14 && !gold.oscs.some((v) => [523, 659, 784, 1047].includes(Math.round(v.f0))), `10 골드 러시: 묵직한 황동 일격 + 쏟아지는 탄피 ${clatter.length}번 (밝은 당첨 팡파르 · 동전 소리 아님)`);
  ok(gold.voices.length <= 60, `10 골드 러시: 겹 ${gold.voices.length}개 — 예전의 절반 (한꺼번에 예약해도 끊기지 않게)`);
  const reaper = made.finisher_reaper_scythe;
  ok(reaper.noises.some((v) => v.filters.some((f) => f.type === 'bandpass' && f.f0 === 7200 && f.fEnd === 900)) && reaper.oscs.some((v) => v.fEnd === 25 && v.end - v.start >= 0.9), '10 사신의 심판: 공기를 가르는 참격 + 서브베이스 드롭');

  const thunder = made.finisher_thunder;
  const cracks = thunder.noises.filter((v) => v.filters.some((f) => f.type === 'highpass' && f.f0 >= 3000) && v.end - v.start < 0.12);
  ok(cracks.length >= 3 && thunder.oscs.some((v) => v.f0 <= 74 && v.fEnd <= 28 && v.end - v.start >= 1) && thunder.noises.some((v) => v.filters.some((f) => f.type === 'lowpass' && f.f0 <= 420) && v.end - v.start >= 0.8), `10 낙뢰: 하늘이 찢어지는 소리 ${cracks.length}번(번개 세 줄기) + 땅이 꺼지는 저음 + 우르릉`);
  ok(thunder.voices.length <= 40, `10 낙뢰: 겹 ${thunder.voices.length}개`);
  const carol = made.finisher_white_xmas.oscs.filter((v) => v.type === 'sine' && Math.round(v.f0 * 10) / 10 === 1318.5);
  ok(carol.length === 4 && made.finisher_white_xmas.oscs.filter((v) => v.type === 'sine' && v.f0 >= 2700 && v.f0 <= 4500 && v.end - v.start >= 0.2).length >= 9 && made.finisher_white_xmas.voices.length <= 60, `10 화이트 크리스마스: 썰매 방울 + 맑은 종이 짧은 캐럴을 탄다 (종 ${carol.length}번 · 겹 ${made.finisher_white_xmas.voices.length}개)`);

  // 상점 미리보기: 판 밖에서도 난다 · 다시 누르면 앞의 것을 끊는다 · 화면 밖에서는 안 난다
  const out = engine();
  out.sound.setInGame(false);
  const from = out.ctx.nodes.length;
  ok(out.sound.playFinisher('finisher_gold_rush') > 1, '10 판 밖(상점)에서도 미리 들을 수 있다');
  const first = out.ctx.nodes.slice(from).filter((n) => (n.kind === 'osc' || n.kind === 'source') && n.started);
  first.forEach((n) => { n.stops = []; });
  out.sound.playFinisher('finisher_blood_moon');
  ok(first.every((n) => n.stops.length === 1), '10 다시 누르면 앞의 것을 끊는다');
  ok(out.sound.playFinisher('default') > 0, '10 기본 처형 미리듣기는 원래의 총성');
  await out.sound.suspend();
  ok(out.sound.playFinisher('finisher_gold_rush') === 0, '10 화면 밖에서는 나지 않는다');

  // 결정타 총성(kill)은 녹음도 같은 리미터로 — 보통 총성은 그대로 마스터 직결
  const { ctx, sound } = engine();
  const data = new Float32Array(4800).map((_, i) => (i > 480 ? 0.5 * Math.sin(i) : 0));
  const buffer = { duration: 0.1, sampleRate: 48000, numberOfChannels: 1, getChannelData: () => data };
  ctx.decodeAudioData = (_bytes, resolve) => { resolve(buffer); };
  await sound.loadShotSample(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  const route = (options) => {
    const at = ctx.nodes.length;
    sound.playGunshot(options);
    const kinds = [];
    for (let n = ctx.nodes.slice(at).find((x) => x.kind === 'source' && x.buffer === buffer).to; n; n = n.to) kinds.push(n.kind ?? null);
    return kinds.join('>');
  };
  ok(route({ kill: true }) === 'gain>gain>shaper>gain>' && route({}) === 'gain>gain>', `10 결정타 총성은 리미터 · 보통 총성은 직결 (${route({ kill: true })} / ${route({})})`);
}

// ───────── 11. 암시장 상자의 소리 ─────────
{
  const shake = render((s) => s.playCrateShake());
  const open = render((s) => s.playCrateOpen(false));
  const rare = render((s) => s.playCrateOpen(true));
  ok(shake.returned >= 1.2 && shake.returned <= 1.7 && shake.voices.every((v) => v.allExponential && v.endLevel <= 0.0001), `11 덜컹: 상자가 흔들리는 1.3초만큼 나고 깨끗이 사라진다 (${shake.returned.toFixed(2)}초 · ${shake.voices.length}겹)`);
  const rattles = shake.noises.filter((v) => v.filters.some((f) => f.type === 'bandpass' && f.f0 < 1400)).map((v) => v.start - shake.t0);
  const gaps = rattles.slice(1).map((t, i) => t - rattles[i]);
  ok(rattles.length >= 12 && gaps[0] > gaps.at(-1) * 1.3, `11 덜컹: 덜그럭이 갈수록 촘촘하다 (${rattles.length}번 · 간격 ${gaps[0].toFixed(3)} → ${gaps.at(-1).toFixed(3)}초)`);
  ok(shake.noises.filter((v) => v.filters.some((f) => f.type === 'bandpass' && f.f0 >= 2000 && v.end - v.start < 0.06)).length >= 3, '11 덜컹: 안쪽 걸쇠가 튀는 철컥이 세 번');
  ok(open.returned >= 0.7 && open.returned <= 1.6 && rare.returned >= open.returned && rare.voices.length > open.voices.length && open.voices.every((v) => v.allExponential && v.endLevel <= 0.0001) && rare.voices.every((v) => v.allExponential && v.endLevel <= 0.0001), `11 열림: 보통 ${open.voices.length}겹 < 희귀 ${rare.voices.length}겹 (더 길고 화려하게) · 모두 깨끗이 끝난다`);
  ok(open.oscs.some((v) => v.f0 >= 120 && v.fEnd <= 60 && v.end - v.start >= 0.25) && rare.oscs.filter((v) => v.f0 >= 1700).length >= 2, '11 열림: 뚜껑이 튀는 저음 쿵 + 희귀는 높은 반짝임이 더 올라간다');
  const out = engine();
  out.sound.setInGame(false);
  ok(out.sound.playCrateShake() > 1 && out.sound.playCrateOpen(true) > 0, '11 상점(판 밖)에서도 난다 (잠금 1 만)');
  await out.sound.suspend();
  ok(out.sound.playCrateShake() === 0 && out.sound.playCrateOpen() === 0, '11 화면 밖에서는 나지 않는다');
}

console.log(`\nsound.test.mjs ${pass} 통과 · ${fails.length} 실패 (${(performance.now() - T0).toFixed(0)}ms)`);
if (fails.length) process.exit(1);
