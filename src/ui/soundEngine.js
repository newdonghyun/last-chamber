/**
 * ODD ROULETTE - 효과음 엔진 (Web Audio API)
 *
 *   const sound = new SoundEngine();
 *   startButton.addEventListener('click', () => sound.unlock()); // 첫 사용자 클릭에서 오디오 활성화
 *   sound.playHeartbeat();                                         // play*()는 소리 길이(초) 반환, 활성화 전이면 0
 *
 * - 효과음은 실시간 합성한다. 실탄만은 녹음 파일(public/sounds/live-shot.mp3)을 튼다 — 아직 못 불러왔거나 불러오기에 실패하면 아래의 합성 총성이 대신 난다.
 *   녹음은 첫 사용자 터치(unlock) 때 한 번 불러와, 앞의 무음을 건너뛰고(화면의 섬광과 맞게) 최대 크기를 맞춰 마스터로 바로 보낸다 (압축 · 포화 없이 원음 그대로).
 * - 격발음 설계 — 총성 뒤에 '띠딩' 하는 음정이 남지 않는 것이 원칙이다:
 *   실탄(playGunshot)  녹음이 있으면 녹음(더블샷은 조금 낮고 크게). 없을 때의 합성음: 좁은 방에서 쏜 대구경 리볼버 — 네 겹이 겹쳐 터진다
 *                      ① 해머 · 뇌관 타격 0~15ms : 2~5kHz 의 날카로운 금속 클릭
 *                      ② 화약 폭발 0~80ms       : 400→45Hz 급강하 + 포화(WaveShaper)시킨 노이즈의 찢어지는 어택, 뒤이은 짧은 압력파
 *                      ③ 저음 펀치 0~180ms      : 110→50Hz 서브 베이스 (+ 작은 스피커에서도 들리도록 포화시킨 배음)
 *                      ④ 방 울림 50~650ms       : 합성한 임펄스 응답(ConvolverNode)에 폭발음을 보내고 어둡게 깎은 잔향
 *                      더블샷(데미지 2)이면 저음 · 폭발을 키우고 더 낮은 '쿵' 한 겹을 얹는다: playGunshot({ double: true })
 *                      네 겹은 총성 전용 버스 → DynamicsCompressor(피크를 눌러 음압) → 소프트클립(±1 보장) → 마스터. 클리핑(찢어지는 잡음) 없이 크게 난다.
 *   피격(playDamage)   (합성 총성일 때만 — 녹음이 있으면 겹치지 않는다) 둔탁한 저음 '퍽' 하나뿐 (예전의 하강 경고음 · 귀울림은 총성 직후 '띠딩'으로 들려 없앴다). 총성과 겹쳐도 넘치지 않게 같은 체인을 지난다.
 *   공포탄(playBlank)  빈 약실의 마른 '찰칵' + 짧게 공기 빠지는 '푸슉' — 작고 가볍게 (실탄과 극명한 대비). 총성 체인을 타지 않는다.
 *   클릭(playClick)    화면 조작용 '딸깍' (0.06초 · 음정 없음).
 *   총기 스킨(GUN_VOICES) 기본 총을 뺀 모든 스킨은 제 격발 소리가 있다: playGunshot({ skin }) — 녹음은 총마다 비중 · 길이 · 높낮이 · 필터 · 메아리를 달리하고 (광선총 · 방울 같은 총은 아예 뺀다) 전용 겹이 소리의 얼굴을 정한다. 크롬 · 황금 · 사신은 약실 소리도 다르다: playReload({ skin }).
 *                      상점의 [사운드 미리듣기]는 previewGun(skin) (격발음만, 잠금 1 만). 기본 총의 소리는 그대로.
 *   킬 연출(FINISHER_SOUNDS) 블러드 문(저음 임팩트 · 핏방울 · 달의 심장 박동 · 박쥐) · 골드 러시(묵직한 황동 일격 + 쏟아지는 탄피) · 사신의 심판(참격 · 서브베이스 · 영혼 · 닫히는 쾅) · 낙뢰(하늘이 찢어지는 소리 · 우르릉 · 지직이는 전류) · 화이트 크리스마스(눈보라 · 썰매 방울 · 맑은 종의 짧은 캐럴): playFinisher(id). 결정타에서만 난다.
 *   그 밖의 소리도 길게 울리는 고음은 없다: 배경 소리는 1kHz 미만, 장전 '철컥'의 금속 울림은 0.06초 이하, 총성의 2kHz 위 금속 클릭은 0.015초뿐 (tests/sound.test.mjs 가 지킨다).
 * - 배경 앰비언트(startAmbient)는 음악이 아니라 저음 드론·실내 소음·전등 험·드문 먼 소리를 합성해 까는 소리 바닥이다.
 *   setTension(0~1)으로 긴장도에 따라 서서히 커지고, duckAmbient()는 총성 때 잠깐 낮춘다.
 *   효과음 음량(volume)·배경음 음량(ambientVolume)·음소거(muted)는 따로 조절한다.
 * - 로비 BGM(setLobbyMusic): public/sounds/lobby-bgm.mp3 가 있으면 그 파일을 이어 틀고, 없으면 낮은 드론 + 드문 단조 선율(16박 루프)을 합성한다.
 *   판 밖에서만 난다 — 판이 열리면(setInGame(true)) 스스로 접는다. 서서히 켜지고(2.5초) 서서히 꺼진다(0.8초). 배경음 음량 · 음소거를 따른다.
 * - 카운트다운(setCountdown(남은 ms)): 턴 제한 10초 이하에서 심장박동 '두-근' + 초침 '째-깍' + 서브베이스. 5초 아래로는 조금씩 빨라지고 커진다.
 *   stopCountdown() 은 12ms 만에 무음으로 만들고 예약해 둔 소리까지 모두 끊는다. 갱신이 끊기면(0.6초) 스스로 멈춘다. 총성보다 훨씬 작게.
 *   (로비 BGM · 카운트다운은 효과음과 따로 관리해, 서로의 노드를 섞거나 남기지 않는다.)
 * - 소리 이중 잠금 (실시간 컨텍스트에만 — OfflineAudioContext 는 스피커로 나가지 않으므로 대상이 아니다):
 *   잠금 1  모든 소리: 탭이 보이고(document.hidden 아님) · 창에 포커스가 있고(document.hasFocus()) · suspend() 중이 아닐 때만. 가려지거나 포커스를 잃는 순간(visibilitychange · blur)
 *           마스터 · 배경 게인을 곧바로 0 으로 만들고, 그동안의 효과음 요청은 소리를 만들지도 않는다 (돌아와 focus 가 오면 원래 음량).
 *   잠금 2  게임 전용 소리(총성 · 피격 · 심박 · 배경음): 앱이 '실제 인게임 화면'일 때만 setInGame(true) 로 열어 준다. 앱 쪽 호출 가드가 빠져도 판 밖(타이틀 · 결과 · 로비)에서는 울리지 않는다.
 *           (장전 · 아이템 · 클릭은 상점 · 상자 · 설정의 메뉴 효과음과 같이 쓰므로 잠금 1 만 건다. 단독으로 쓸 때(테스트 · 측정)의 기본값은 열림 — new SoundEngine({ inGame: false }) 로 잠그고 시작.)
 * - 마스터 GainNode(#master)는 하나뿐이다 — 모든 효과음(총성 체인 포함)이 지나가는 문. document.hidden === true 이면 생명주기 훅이 늦거나 빠져도
 *   gain 을 0 으로 강제하고(visibilitychange 로 즉시 · 새 소리 요청도 차단), 보이게 돼도 suspend() 중이거나 음소거면 0 을 유지한다.
 * - 생명주기 (src/ui/lifecycle.js 가 부른다):
 *   suspend()  화면을 떠남 → 즉시 무음 · 울리던 효과음 끊기 · 배경음 예약 타이머 정지 · 컨텍스트 정지. resume() 전까지는
 *              효과음 요청을 버리고(돌아왔을 때 몰아서 터지지 않게) 무엇도 컨텍스트를 다시 깨우지 못한다 (unlock() · iOS 'interrupted' 복구 포함).
 *   resume()   화면으로 돌아옴 → 컨텍스트 재가동 · 음량 복구 · 배경음 예약 재개 (close() 뒤라면 새 컨텍스트를 만들고 배경음도 이어서 켠다)
 *   close()    페이지 이탈 → 모든 소스 정지 · 타이머 해제 · 컨텍스트 close()
 *
 * 카운트다운은 잠금 2(인게임)에서만, 로비 BGM 은 반대로 판 밖에서만 난다.
 *
 * 사용 노드: OscillatorNode, 화이트 노이즈 AudioBuffer(AudioBufferSourceNode), BiquadFilterNode, GainNode, WaveShaperNode, DynamicsCompressorNode, ConvolverNode
 */

const NOISE_SECONDS = 2;
const SHOT_SAMPLE_URL = new URL('../../public/sounds/live-shot.mp3', import.meta.url).href; // 실탄 녹음
const SHOT_SAMPLE_PEAK = 0.85; // 녹음의 최대 크기를 여기에 맞춘다 (더블샷 × 1.15 · 음량 최대여도 1 을 넘지 않게)
const SHOT_DOUBLE = Object.freeze({ rate: 0.9, gain: 1.15 }); // 더블샷: 조금 낮고(느리고) 크게
const GUN_BOOST = 2.4; // 총성 전용 버스의 증폭 — 합이 1 을 넘어도 바로 뒤의 컴프레서 · 소프트클립이 받아 준다
const GUN_COMP = { threshold: -18, knee: 8, ratio: 6, attack: 0.001, release: 0.14 }; // 총성 전용 컴프레서: 피크를 눌러 평균 음량(음압)을 키운다
const GUN_CLIP_DRIVE = 2.2; // 컴프레서 뒤의 소프트클립(tanh) — 어떤 경우에도 ±1 을 넘지 않게 마지막으로 둥글게 눌러 클리핑(찢어지는 소리)을 막는다
const SATURATE_DRIVE = 5; // 바디 파형 포화 정도 (tanh) — 클수록 배음이 많다
// 방 울림(합성 임펄스 응답): 좁은 콘크리트 · 나무 방
const ROOM_SECONDS = 0.65; // 울림이 끝나는 시각
const ROOM_PREDELAY = 0.05; // 첫 반사까지 — 직접음의 어택이 흐려지지 않게
const ROOM_DECAY = 0.13; // 지수 감쇠 시간 상수 (초)
const ROOM_TONE = 1500; // 잔향을 어둡게 깎는 로우패스 (Hz)
const ROOM_LEVEL = 1.25; // 잔향 음량
const ROOM_EARLY = [[[2, 0.5], [17, 0.4], [34, 0.3], [58, 0.22]], [[8, 0.45], [24, 0.36], [41, 0.27], [66, 0.2]]]; // 초기 반사 [ms, 크기] (왼쪽 · 오른쪽)
const DOUBLE_POWER = 1.45; // 더블샷: 폭발 · 저음 · 잔향 증폭

/** 방의 임펄스 응답: 갈수록 어두워지며 사라지는 노이즈 + 벽에서 먼저 돌아오는 반사 몇 개 (에너지를 1 로 맞춘다) */
function roomImpulse(ctx) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * ROOM_SECONDS);
  const pre = Math.floor(rate * ROOM_PREDELAY);
  const ir = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let low = 0;
    for (let i = pre; i < length; i++) {
      const t = (i - pre) / rate;
      low += (Math.random() * 2 - 1 - low) * Math.max(0.07, 0.55 - t * 1.1); // 벽이 고음부터 먹는다
      data[i] = low * Math.exp(-t / ROOM_DECAY) * Math.min(1, t / 0.004);
    }
    const width = Math.floor(rate * 0.0015);
    for (const [ms, level] of ROOM_EARLY[ch]) {
      const at = pre + Math.floor((rate * ms) / 1000);
      for (let k = 0; k < width; k++) data[at + k] += level * (1 - k / width) * (Math.random() * 2 - 1);
    }
    const fade = Math.floor(rate * 0.05); // 끝은 0 으로
    for (let k = 0; k < fade; k++) data[length - 1 - k] *= k / fade;
    let energy = 0;
    for (let i = 0; i < length; i++) energy += data[i] * data[i];
    const norm = energy > 0 ? 1 / Math.sqrt(energy) : 1;
    for (let i = 0; i < length; i++) data[i] *= norm;
  }
  return ir;
}

// ───────── 로비 BGM ─────────
const LOBBY_TRACK_URL = new URL('../../public/sounds/lobby-bgm.mp3', import.meta.url).href; // 있으면 이 파일, 없으면 합성
export const LOBBY_MUSIC = Object.freeze({ fadeIn: 2.5, fadeOut: 0.8, trackLevel: 1, trackStart: 4, beat: 60 / 70, loopBeats: 16 });
const LOBBY_DRONE = [['sine', 55, 0.5], ['sine', 55.4, 0.34], ['triangle', 82.41, 0.14]]; // A1 + 살짝 어긋난 A1(느린 맥놀이) + 5도
const LOBBY_DRONE_LEVEL = 0.17;
// A 단조 16박 루프: [박, 음(Hz), 길이(박), 크기]. G#3 이 풀리지 않고 남아 긴장감을 준다. 모두 700Hz 아래
const LOBBY_BASS = [[0, 110, 3.6, 0.17], [4, 87.31, 3.6, 0.17], [8, 73.42, 3.6, 0.17], [12, 82.41, 3.6, 0.17]];
const LOBBY_MELODY = [[1, 329.63, 1.6, 0.11], [2.5, 261.63, 1.6, 0.09], [5, 349.23, 1.6, 0.1], [6.5, 329.63, 1.6, 0.09], [9, 293.66, 1.6, 0.1], [10.5, 220, 1.8, 0.09], [13, 246.94, 1.2, 0.09], [14.5, 207.65, 1.8, 0.1]];
const LOBBY_PULSE = [0, 8]; // 아주 낮은 '쿵' (멀리서 뛰는 심장)

/** 합성 루프의 한 박에 들어가는 소리들 (step = 0 ~ loopBeats-1) */
function lobbyStep(step) {
  const layers = [];
  const { beat: length } = LOBBY_MUSIC;
  for (const [at, freq, beats, peak] of LOBBY_BASS) {
    if (Math.floor(at) === step) layers.push({ at: (at - step) * length, osc: 'triangle', freq, filters: [['lowpass', 320]], peak, attack: 0.06, decay: beats * length });
  }
  for (const [at, freq, beats, peak] of LOBBY_MELODY) {
    if (Math.floor(at) !== step) continue;
    const when = (at - step) * length;
    layers.push({ at: when, osc: 'sine', freq, peak, attack: 0.025, decay: beats * length });
    layers.push({ at: when, osc: 'triangle', freq: freq * 2, filters: [['lowpass', 900]], peak: peak * 0.16, attack: 0.02, decay: beats * length * 0.5 });
  }
  if (LOBBY_PULSE.includes(step)) layers.push({ osc: 'sine', freq: 58, to: 40, glide: 0.3, peak: 0.16, attack: 0.02, decay: 0.45 });
  return layers;
}

// ───────── 턴 막바지 카운트다운 ─────────
/** fromMs 이하에서 켜지고, urgentMs 아래로는 period 가 slow → fast 로 짧아진다. staleSec 동안 갱신이 없으면 스스로 멈춘다 */
export const COUNTDOWN = Object.freeze({ fromMs: 10_000, urgentMs: 5000, slow: 1, fast: 0.55, staleSec: 0.6, lookahead: 0.12 });
const COUNTDOWN_SUB = [['sine', 43, 0.7], ['triangle', 86.5, 0.22]]; // 서브베이스 + 작은 스피커에서도 들리는 배음

// 앰비언트 층별 기본 음량 (효과음이 늘 앞에 서도록 아주 낮게)
const AMBIENT = { room: 0.2, air: 0.03, drone: 0.05, hum: 0.014, tension: 0.07, event: 0.06 };
const AMBIENT_FADE_IN = 3; // 초
const DRONE_PARTIALS = [['sine', 55, 0.5], ['sawtooth', 55.35, 0.16], ['sine', 82.4, 0.16], ['triangle', 110.1, 0.1], ['sine', 36.7, 0.2]]; // A1 + 약간 어긋난 톱니파(맥놀이) + 완전5도 + 서브
const SILENT = 0.0001; // 지수 램프는 0으로 갈 수 없어 -80dB를 무음으로 사용
// 도발 이모티콘의 소리 (playEmote) — 부를 때마다 새로 만든다 (미세한 흔들림)
const emoteDrop = (at, from, to, peak) => ({ at, osc: 'sine', freq: from, to, glide: 0.12, peak, attack: 0.004, decay: 0.14 });
const emoteKnock = (at, peak) => [{ at, osc: 'triangle', freq: 240, to: 150, glide: 0.06, peak, attack: 0.002, decay: 0.07 }, { at, filters: [['lowpass', 900]], peak: peak * 0.8, attack: 0.001, decay: 0.03 }];
const emoteLaugh = (at, pitch, peak) => ({ at, osc: 'square', freq: pitch, to: pitch * 0.82, glide: 0.08, filters: [['bandpass', 920, 4]], peak, attack: 0.012, decay: 0.085 });
const emoteClap = (at, peak) => [{ at, filters: [['bandpass', vary(1500, 0.1), 1.2]], peak, attack: 0.0006, decay: 0.045 }, { at: at + 0.008, filters: [['highpass', 2600]], peak: peak * 0.4, attack: 0.0005, decay: 0.02 }];
const EMOTE_SOUNDS = Object.freeze({
  sweat: () => [emoteDrop(0, 1100, 420, 0.32), emoteDrop(0.2, 1350, 620, 0.2)],
  nod: () => [...emoteKnock(0, 0.55), ...emoteKnock(0.17, 0.42)],
  sneer: () => [emoteLaugh(0, 265, 0.55), emoteLaugh(0.13, 248, 0.5), emoteLaugh(0.26, 232, 0.45), emoteLaugh(0.41, 205, 0.5)],
  whisper: () => [{ filters: [['bandpass', 2100, 1.4, 800, 0.4]], peak: 0.5, attack: 0.12, decay: 0.34 }, { at: 0.26, filters: [['bandpass', 1600, 2, 700, 0.3]], peak: 0.36, attack: 0.08, decay: 0.26 }, { osc: 'sine', freq: 82, to: 70, glide: 0.5, peak: 0.22, attack: 0.08, decay: 0.45 }],
  dare: () => [...clank(0, 2400, 180, 0.7), ...clank(0.11, 1600, 140, 0.8), { at: 0.2, osc: 'sine', freq: 190, to: 66, glide: 0.35, peak: 0.45, attack: 0.01, decay: 0.38 }],
  slowclap: () => [...emoteClap(0, 1.5), ...emoteClap(0.44, 1.35), ...emoteClap(0.9, 1.6)],
});

const BAR_MODES = [1, 2.756]; // 금속 막대 고유 진동 비율(비정수배) → 황동/쇠 질감. 더 높은 배음은 유리잔 '띠딩'처럼 들려 두지 않는다
// ───────── 장전 · 약실 회전 ─────────
/** '철컥'(탄 삽입 · 래치) → '드르륵'(점점 느려지는 실린더 래칫) → 고정 클릭. 값을 바꾸면 총마다 다른 쇳소리가 된다 */
function reloadLayers({ latch = 2800, latchBody = 190, snap = 1700, snapBody = 150, spin = 1100, tick = 3600, steps = 11, gap = 0.034, lock = 2200, lockBody = 170 } = {}) {
  const layers = [
    ...clank(0, latch, latchBody, 0.8), // 철
    ...clank(0.075, snap, snapBody, 0.9), // 컥
    { at: 0.22, filters: [['bandpass', spin, 1.5]], peak: 0.06, attack: 0.03, decay: 0.55 }, // 회전 마찰음
  ];
  let at = 0.22;
  let step = gap;
  for (let i = 0; i < steps; i++) {
    layers.push({ at, filters: [['bandpass', vary(tick, 0.12), 4]], peak: 0.5 * 0.94 ** i, attack: 0.0005, decay: 0.012 });
    at += step;
    step *= 1.11;
  }
  layers.push(...clank(at + 0.04, lock, lockBody, 0.7)); // 실린더 고정
  return { layers, lockAt: at + 0.04 };
}

// ───────── 총기 스킨의 전용 소리 ─────────
// 황동 종: 정수배가 아닌 배음 + 높을수록 먼저 사라진다
const brassBell = (at, freq, peak, decay) => [1, 2.01, 2.76, 4.07].map((ratio, i) => ({
  at, osc: 'sine', freq: freq * ratio, peak: peak / (1 + i * 0.9), attack: 0.002, decay: decay / (1 + i * 0.45),
}));
// 크롬의 맑은 울림 (알림음처럼 길게 끌지 않는다)
const chromeRing = (at, freq, peak, decay) => [
  { at, osc: 'sine', freq, peak, attack: 0.001, decay },
  { at, osc: 'sine', freq: freq * 1.5, peak: peak * 0.6, attack: 0.001, decay: decay * 0.7 },
];
const hiss = (at, filter, peak, decay, extra = {}) => ({ at, filters: [filter], peak, attack: 0.001, decay, ...extra }); // 노이즈 한 겹
const sweep = (at, from, to, peak, decay, extra = {}) => ({ at, osc: 'sine', freq: from, to, glide: decay * 0.8, peak, attack: 0.002, decay, ...extra }); // 음이 미끄러지는 한 겹
const crackle = (count, span, peak) => Array.from({ length: count }, (_, i) => hiss(0.04 + (i / count) * span + Math.random() * 0.03, ['bandpass', 2200 + ((i * 937) % 3800), 5], peak * (1 - i / (count * 1.6)), 0.012, { attack: 0.0004 })); // 장작 튀는 소리
// 심장이 '쿵' 한 번 — 폰 스피커에서도 들리게 200Hz 근처 몸통 + 500Hz 이하의 둔탁한 노이즈 (50Hz 대 저음은 작은 스피커에서 사라진다)
const thump = (at, peak) => [
  { at, osc: 'sine', freq: 200, to: 84, glide: 0.1, peak, attack: 0.006, decay: 0.17 },
  { at, osc: 'triangle', freq: 400, to: 170, glide: 0.09, shape: true, peak: peak * 0.3, attack: 0.004, decay: 0.1 },
  hiss(at, ['lowpass', 560, 0.9], peak * 0.9, 0.09, { attack: 0.004 }),
];
/**
 * 없는 스킨(기본 총 steel)은 기본 소리 그대로. 나머지는 모두 제 소리가 있다 — 한 번 들으면 어느 총인지 알 수 있게 서로 아주 다르게.
 *   (모든 총이 같은 실탄 녹음을 크게 깔면 첫 0.1초가 다 똑같은 '탕' 으로 들린다. 그래서 총마다 녹음의 비중 · 길이를 크게 달리하고, 광선총 · 방울 같은 총은 녹음을 아예 뺀다.
 *    폰 스피커는 300Hz 아래가 거의 안 나오므로 총마다의 차이는 중 · 고음에 실는다.)
 *   rate · gain  실탄 녹음의 빠르기(= 높낮이) · 크기. gain 0 = 녹음 없이 전용 겹만 (광선총 · 방울). 작은 gain = 녹음은 '탁' 하는 첫 타격만 거든다
 *   boost        전용 겹 전체의 크기 배율 — 녹음이 작거나 없는 총도 다른 총과 비슷한 크기로 들리게 (1 = 그대로)
 *   clip         녹음의 꼬리를 이 초 안에 닫는다 (짧고 마른 소리 — 메아리의 한 방 한 방이 또렷해진다)
 *   tone         녹음에 거는 필터 [type, Hz, Q, dB][] — 얇고 날카롭게 · 둔하고 먹먹하게 · 중저음 두껍게
 *   echo         녹음을 늦게 다시 [늦춤(초), 크기, 로우패스(Hz)][] — 메아리
 *   shot()       녹음(없으면 합성 총성) 위에 얹는 겹 — 녹음과 합친 뒤 전용 리미터(VOICE_KNEE)를 지나 출력이 넘치지 않는다
 *   reload()     약실을 돌리는 소리
 */
const GUN_VOICES = Object.freeze({
  gold: { // 24K 골드 에디션: 얇은 '탁' 뒤에 금빛 종이 길게 '띠잉' 울린다
    rate: 1.04,
    gain: 0.5,
    boost: 1.35,
    clip: 0.12,
    tone: [['highpass', 1800, 0.7]],
    shot: () => [
      ...brassBell(0.004, 1568, 0.46, 1.2),
      ...brassBell(0.006, 2352, 0.14, 0.8), // 완전5도 위로 반짝임
      hiss(0.002, ['highpass', 6000, 0.8], 0.4, 0.05),
    ],
  },
  cyber: { // 네온 사이버: 녹음 없이 전기만 — 전류가 '딱' 튀고 광선이 '삐유웅' 떨어진다
    gain: 0,
    shot: () => [
      hiss(0, ['highpass', 3200, 0.7], 1.1, 0.014, { attack: 0.0004 }),
      { osc: 'square', freq: 3600, to: 120, glide: 0.22, shape: true, filters: [['lowpass', 6200, 0.8]], peak: 0.8, attack: 0.002, decay: 0.3 },
      { osc: 'sawtooth', freq: 180, to: 70, glide: 0.14, shape: true, filters: [['lowpass', 1800, 0.8]], peak: 0.55, attack: 0.002, decay: 0.24 },
      hiss(0.02, ['bandpass', 6800, 3, 1800, 0.18], 1.1, 0.2), // 지직
      sweep(0.04, 1400, 460, 0.2, 0.4),
    ],
  },
  crimson: { // 블러드 크롬: 살을 때리는 둔하고 축축한 '퍽-찰박' — 핏방울이 뚝뚝
    rate: 0.8,
    gain: 0.7,
    boost: 1.45,
    clip: 0.15,
    tone: [['lowshelf', 220, 0.7, 6], ['lowpass', 2200, 0.7]],
    shot: () => [
      { osc: 'sine', freq: 210, to: 80, glide: 0.1, peak: 0.8, attack: 0.003, decay: 0.2 },
      hiss(0.004, ['bandpass', 2600, 1.2, 380, 0.14], 1.1, 0.17), // 찰박
      hiss(0.02, ['lowpass', 520, 0.9], 0.8, 0.2),
      sweep(0.1, 640, 250, 0.2, 0.12), // 뚝
      sweep(0.19, 560, 220, 0.14, 0.12), // 뚝
    ],
  },
  silver_vampire: { // 실버 뱀파이어: 녹음 없이 박쥐만 — '끽-끽-끽' 날카로운 울음 뒤에 불협 비명
    gain: 0,
    boost: 1.9,
    shot: () => [
      hiss(0, ['highpass', 5000, 0.8], 0.6, 0.03),
      ...[0.004, 0.11, 0.22].map((at, i) => sweep(at, 2300, 4100, 0.34 - i * 0.03, 0.1, { glide: 0.08, attack: 0.004 })),
      sweep(0.36, 4300, 1900, 0.3, 0.55),
      sweep(0.36, 4580, 2250, 0.26, 0.5),
      hiss(0.36, ['highpass', 6200, 0.7], 0.3, 0.3),
    ],
  },
  blood_gold: { // 블러드 골드: 먹먹한 총성 뒤로 '쿵-쿵 ... 쿵-쿵' 심장이 두 번 뛴다
    rate: 0.82,
    gain: 0.7,
    boost: 1.35,
    clip: 0.17,
    tone: [['lowpass', 2400, 0.7]],
    shot: () => [
      ...thump(0.22, 0.95),
      ...thump(0.38, 0.8),
      ...thump(0.86, 0.6),
      ...thump(1.02, 0.45),
      ...brassBell(0.01, 880, 0.06, 0.3),
    ],
  },
  phantom_black: { // 팬텀 블랙: 소음기를 낀 듯 먹먹한 '푸슉' 뒤에 유령의 숨
    rate: 0.96,
    gain: 1.2,
    boost: 1.2,
    clip: 0.32,
    tone: [['lowpass', 1300, 0.7]],
    shot: () => [
      hiss(0, ['bandpass', 900, 0.9, 260, 0.26], 0.7, 0.34),
      { at: 0.03, osc: 'sine', freq: 392, to: 370, glide: 0.6, peak: 0.12, attack: 0.14, decay: 0.8 },
      { at: 0.03, osc: 'sine', freq: 588, to: 556, glide: 0.6, peak: 0.09, attack: 0.16, decay: 0.75 },
    ],
  },
  gun_chrome: { // 크롬 실버: 얇고 날카로운 '탕' + 쨍하게 두 번 메아리치는 금속성
    rate: 1.22,
    gain: 1.1,
    boost: 1.4,
    clip: 0.28,
    tone: [['highpass', 1500, 0.7], ['highshelf', 4200, 0.7, 7]],
    echo: [[0.12, 0.34, 7000], [0.25, 0.17, 6200]],
    shot: () => [
      hiss(0, ['highpass', 4200, 0.8], 0.3, 0.05),
      ...chromeRing(0.004, 3140, 0.1, 0.34),
      ...chromeRing(0.12, 3140, 0.05, 0.22),
    ],
    reload: () => {
      const { layers, lockAt } = reloadLayers({ latch: 4300, latchBody: 300, snap: 3200, snapBody: 260, spin: 2700, tick: 5600, steps: 15, gap: 0.023, lock: 3900, lockBody: 280 });
      return [...layers, ...chromeRing(0.075, 3520, 0.09, 0.08), ...chromeRing(lockAt, 4190, 0.11, 0.09)];
    },
  },
  gun_gold: { // 황금 피스메이커: 서부의 협곡에 '쾅… 쾅… 쾅' 세 번 되울리는 묵직한 총성 + 황동 종
    rate: 0.8,
    gain: 1.15,
    clip: 0.24,
    tone: [['lowpass', 3000, 0.7], ['peaking', 380, 1, 5]],
    echo: [[0.21, 0.5, 2600], [0.46, 0.3, 1900], [0.76, 0.16, 1400]],
    shot: () => brassBell(0.012, 392, 0.22, 1),
    reload: () => {
      const { layers, lockAt } = reloadLayers({ latch: 2000, latchBody: 150, snap: 1250, snapBody: 118, spin: 800, tick: 2300, steps: 11, gap: 0.037, lock: 1550, lockBody: 128 });
      return [...layers, ...brassBell(0.075, 659, 0.07, 0.22), ...brassBell(lockAt, 523, 0.17, 0.6)];
    },
  },
  gun_reaper: { // 사신의 리볼버: 땅이 꺼지는 서브베이스 + 멀리서 두 번 울리는 조종(弔鐘)
    rate: 0.55,
    gain: 0.75,
    clip: 0.4,
    tone: [['lowshelf', 200, 0.7, 8], ['lowpass', 1100, 0.7]],
    shot: () => [
      sweep(0, 64, 28, 0.5, 0.8, { glide: 0.55, attack: 0.006 }),
      { osc: 'triangle', freq: 128, to: 58, glide: 0.45, shape: true, peak: 0.12, attack: 0.008, decay: 0.55 }, // 작은 스피커용 배음
      hiss(0, ['lowpass', 420, 1, 90, 0.45], 0.45, 0.65), // 으르렁
      ...brassBell(0.17, 196, 0.34, 1.6), // 조종 (폰에서도 들리게 196Hz 부터)
      ...brassBell(0.95, 196, 0.22, 1.4), // 한 번 더, 멀리서
    ],
    reload: () => {
      const { layers, lockAt } = reloadLayers({ latch: 1300, latchBody: 92, snap: 850, snapBody: 70, spin: 420, tick: 1450, steps: 9, gap: 0.05, lock: 900, lockBody: 72 });
      return [
        ...layers,
        { at: 0.22, osc: 'triangle', freq: 58, to: 46, glide: 0.6, shape: true, peak: 0.07, attack: 0.08, decay: 0.6 }, // 낮게 깔리는 떨림
        { at: lockAt, osc: 'sine', freq: 66, to: 32, glide: 0.3, peak: 0.55, attack: 0.004, decay: 0.45 }, // 서브베이스 '쿵'
      ];
    },
  },
  gun_inferno: { // 지옥불: 짧은 폭발 뒤에 '화아악' 번지는 불길과 장작 튀는 소리
    rate: 0.9,
    gain: 0.6,
    boost: 1.7,
    clip: 0.16,
    tone: [['peaking', 900, 0.8, 4]],
    shot: () => [
      sweep(0, 110, 44, 0.34, 0.45, { glide: 0.3 }),
      hiss(0.02, ['bandpass', 300, 0.9, 2600, 0.55], 1, 0.9, { attack: 0.1 }), // 확 번지는 불길
      hiss(0.06, ['highpass', 3200, 0.7], 0.22, 0.75, { attack: 0.15 }), // 열기
      ...crackle(16, 0.95, 0.5),
    ],
  },
  gun_nebula: { // 은하 성운: 녹음 없이 우주만 — 광선이 위로 '휘잉' 감겨 오르고 별이 반짝이며 따라 오른다
    gain: 0,
    boost: 1.55,
    shot: () => [
      hiss(0, ['highpass', 4000, 0.8], 0.45, 0.03),
      sweep(0, 300, 5200, 0.5, 0.32, { glide: 0.26, attack: 0.01 }),
      hiss(0, ['bandpass', 600, 1.5, 7000, 0.28], 0.8, 0.32, { attack: 0.03 }),
      ...[1318.5, 1760, 2093, 2637, 3136].map((f, i) => sweep(0.22 + i * 0.07, f, f, 0.22 - i * 0.02, 0.85, { glide: 0.5, attack: 0.012 })), // 별이 반짝이며 오른다
      ...[1318.5, 1760, 2093, 2637, 3136].map((f, i) => sweep(0.44 + i * 0.07, f * 1.004, f, 0.08 - i * 0.008, 0.6, { glide: 0.4, attack: 0.02 })), // 메아리
    ],
  },
  midnight_viper: { // 미드나이트 바이퍼: 독사가 '쉬익' 숨을 들이켜고, 물기 직전 꼬리를 떤다
    rate: 1.12,
    gain: 0.5,
    boost: 2.2,
    clip: 0.12,
    tone: [['highpass', 900, 0.7], ['peaking', 3600, 1.2, 4]],
    shot: () => [
      hiss(0, ['bandpass', 4800, 1.1, 8600, 0.34], 0.95, 0.46, { attack: 0.08 }), // 쉬익
      ...Array.from({ length: 14 }, (_, i) => hiss(0.1 + i * 0.027, ['bandpass', 5600 + (i % 2) * 900, 5], 0.4 * (1 - Math.abs(i - 6) / 10), 0.016, { attack: 0.0006 })), // 꼬리 떨림 (방울뱀)
      sweep(0.02, 330, 190, 0.12, 0.34),
    ],
  },
  rose_veil: { // 로즈 베일: 오르골처럼 맑은 음이 장미 꽃잎처럼 한 계단씩 내려온다
    rate: 1,
    gain: 0.35,
    boost: 2.3,
    clip: 0.1,
    tone: [['lowpass', 1800, 0.7]],
    shot: () => [
      ...[1760, 1397, 1175, 880].flatMap((freq, i) => [
        { at: 0.012 + i * 0.075, osc: 'sine', freq, peak: 0.24 - i * 0.025, attack: 0.002, decay: 0.55 },
        { at: 0.012 + i * 0.075, osc: 'triangle', freq: freq * 2.76, peak: 0.04, attack: 0.001, decay: 0.07 }, // 오르골 쇠판의 '딩' 끝
      ]),
      ...[1760, 1397, 1175, 880].map((freq, i) => ({ at: 0.16 + i * 0.075, osc: 'sine', freq, peak: 0.06 - i * 0.008, attack: 0.002, decay: 0.45 })), // 메아리
      hiss(0.03, ['bandpass', 2400, 0.8], 0.22, 0.3, { attack: 0.08 }), // 꽃잎이 날리는 숨결
    ],
  },
  candy_cane: { // 캔디 케인: 녹음 없이 방울만 — 썰매 방울 여덟 개가 어긋나게 '짤랑짤랑'
    gain: 0,
    boost: 2.1,
    shot: () => [
      hiss(0, ['highpass', 6000, 0.8], 0.55, 0.05),
      ...[3136, 3951, 3322, 4186, 2794, 3729, 3520, 4435].flatMap((freq, i) => [
        { at: 0.004 + i * 0.03 + (i % 3) * 0.006, osc: 'sine', freq, peak: 0.2, attack: 0.001, decay: 0.4 - i * 0.02 },
        { at: 0.004 + i * 0.03 + (i % 3) * 0.006, osc: 'sine', freq: freq * 2.76, peak: 0.08, attack: 0.001, decay: 0.14 },
      ]),
      hiss(0.01, ['bandpass', 7200, 4], 0.35, 0.32, { attack: 0.02 }), // 방울이 부딪는 쇳소리
    ],
  },
  gun_dragon: { // 흑룡: 으르렁대는 포효 뒤에 숨결이 뿜어진다
    rate: 0.66,
    gain: 0.7,
    boost: 1.45,
    clip: 0.22,
    tone: [['lowpass', 1500, 0.7]],
    shot: () => [
      { osc: 'sawtooth', freq: 86, to: 60, glide: 0.6, shape: true, filters: [['lowpass', 900, 0.8]], peak: 0.34, attack: 0.04, decay: 0.8 },
      { osc: 'sawtooth', freq: 92, to: 64, glide: 0.6, shape: true, filters: [['lowpass', 900, 0.8]], peak: 0.3, attack: 0.04, decay: 0.8 }, // 어긋난 한 겹 → 목이 떨리는 맥놀이
      hiss(0.02, ['bandpass', 260, 1.1, 900, 0.45], 0.9, 0.8, { attack: 0.07 }), // 포효
      hiss(0.26, ['bandpass', 1500, 0.9, 4200, 0.5], 0.3, 0.6, { attack: 0.14 }), // 불 숨결
    ],
  },
});
const VOICE_KNEE = 0.8; // 이 크기까지는 그대로, 그 위만 둥글게 눌러 ±1 아래로
const voiceCurve = () => curveOf((u) => { // 입력은 절반으로 줄여 들어온다 (±2 까지 눌러 담는다)
  const x = u * 2;
  const a = Math.abs(x);
  return a <= VOICE_KNEE ? x : Math.sign(x) * (VOICE_KNEE + (1 - VOICE_KNEE) * Math.tanh((a - VOICE_KNEE) / (1 - VOICE_KNEE)));
});
const shifted = (layers, by) => (by ? layers.map((layer) => ({ ...layer, at: (layer.at ?? 0) + by })) : layers);
const DOUBLE_GAP = 0.09; // 더블샷: 전용 겹을 한 번 더, 이만큼 늦게 (두 방이 겹쳐 터진다 — 녹음이 없는 총도 더블샷이 단발과 다르게 들리도록)
const voiceLayers = (voice, double) => { // boost = 전용 겹 전체의 크기 배율 (녹음이 작거나 없는 총의 음량을 다른 총과 맞춘다)
  const loud = (layers, scale) => layers.map((layer) => ({ ...layer, peak: layer.peak * scale * (voice.boost ?? 1) }));
  return double ? [...loud(voice.shot(), 1), ...loud(shifted(voice.shot(), DOUBLE_GAP), 0.8)] : loud(voice.shot(), 1);
};

// ───────── 킬 연출의 소리 (연출 길이 1.3초 — src/ui/finisherScenes.js · finishers.css 의 장면에 맞춘다) ─────────
// 황동 탄피 하나가 바닥에 튕기는 '챙': 낮은 금속음 하나 + 접촉음 (겹 둘 — 한꺼번에 예약해도 가볍게)
const casingPing = (at, freq, peak) => [
  { at, osc: 'triangle', freq, to: freq * 0.9, glide: 0.05, peak, attack: 0.001, decay: 0.09 },
  { at, filters: [['bandpass', Math.min(7000, freq * 2.4), 5]], peak: peak * 5, attack: 0.0005, decay: 0.012 },
];
// 핏방울이 렌즈에 '찰싹' 튀는 소리
const splat = (at, body, peak) => [
  { at, filters: [['lowpass', body, 0.9]], peak, attack: 0.001, decay: 0.09 },
  { at: at + 0.01, filters: [['bandpass', body * 2.8, 3]], peak: peak * 0.6, attack: 0.0008, decay: 0.03 },
];
const FINISHER_SOUNDS = Object.freeze({
  finisher_blood_moon: () => [ // 묵직한 저음 임팩트 → 핏방울이 찰싹 → 달이 두근 · 두근 → 박쥐 떼가 쏟아진다 → 불협한 쇳소리가 남는다
    { osc: 'sine', freq: 80, to: 31, glide: 0.5, peak: 0.6, attack: 0.004, decay: 1.05 },
    { osc: 'triangle', freq: 160, to: 62, glide: 0.45, shape: true, peak: 0.1, attack: 0.004, decay: 0.7 },
    { filters: [['lowpass', 1100, 0.8, 90, 0.5]], peak: 0.62, attack: 0.002, decay: 0.62 },
    { filters: [['bandpass', 2600, 1.2]], peak: 0.7, attack: 0.002, decay: 0.1 },
    ...[0.15, 0.28, 0.42, 0.54, 0.6].flatMap((at, i) => splat(at, 900 - i * 90, 0.62 - i * 0.06)),
    ...beat(0.34, 54, 0.62),
    ...beat(0.62, 48, 0.5),
    { at: 0.3, filters: [['bandpass', 800, 1.1, 3600, 0.45]], peak: 0.3, attack: 0.22, decay: 0.35 }, // 날갯짓이 몰려든다
    ...[0.36, 0.45, 0.53].map((at) => ({ at, osc: 'sine', freq: 2300, to: 3500, glide: 0.1, peak: 0.05, attack: 0.01, decay: 0.12 })), // 박쥐 울음
    { at: 0.02, osc: 'sine', freq: 1865, peak: 0.1, attack: 0.004, decay: 1.1 },
    { at: 0.02, osc: 'sine', freq: 2637, peak: 0.075, attack: 0.004, decay: 0.9 },
    { at: 0.03, filters: [['bandpass', 4300, 14]], peak: 1, attack: 0.01, decay: 0.9 },
  ],
  finisher_gold_rush: () => [ // 황금 섬광 '펑' → 묵직한 황동 일격 → 쏟아지는 탄피
    { filters: [['highpass', 2400, 0.7]], peak: 0.42, attack: 0.002, decay: 0.22 },
    { osc: 'sine', freq: 120, to: 52, glide: 0.18, peak: 0.32, attack: 0.003, decay: 0.28 },
    { at: 0.02, osc: 'sawtooth', freq: 110, filters: [['lowpass', 1400, 0.8]], peak: 0.16, attack: 0.01, decay: 0.7 }, // 낮은 황동 두 음 (밝은 팡파르가 아니라 묵직하게)
    { at: 0.02, osc: 'sawtooth', freq: 165, filters: [['lowpass', 1800, 0.8]], peak: 0.1, attack: 0.01, decay: 0.55 },
    ...brassBell(0.03, 440, 0.07, 0.9),
    ...Array.from({ length: 16 }, (_, i) => casingPing(0.1 + i * 0.065 + (i % 3) * 0.011, 1500 + ((i * 811) % 1600), 0.09 * (1 - i * 0.025))).flat(),
    { at: 0.08, filters: [['bandpass', 5200, 2]], peak: 0.09, attack: 0.05, decay: 0.8 }, // 흩날리는 금속 가루
  ],
  finisher_thunder: () => [ // 번쩍 '쾅' → 하늘이 울린다 → 되울리는 두 번째 · 세 번째 낙뢰 → 지직거리는 전류가 사그라든다
    { filters: [['highpass', 3200, 0.7]], peak: 1, attack: 0.001, decay: 0.07 }, // 하늘이 찢어지는 소리
    { filters: [['bandpass', 6500, 1.2, 1800, 0.2]], peak: 0.8, attack: 0.002, decay: 0.22 },
    { osc: 'sine', freq: 74, to: 28, glide: 0.5, peak: 0.7, attack: 0.003, decay: 1.1 }, // 땅이 꺼지는 저음
    { at: 0.02, filters: [['lowpass', 420, 0.9, 140, 0.6]], peak: 0.6, attack: 0.05, decay: 0.95 }, // 우르릉
    { at: 0.2, filters: [['lowpass', 320, 0.9, 120, 0.6]], peak: 0.4, attack: 0.1, decay: 0.8 }, // 되울리는 천둥
    ...[[0.13, 0.62], [0.26, 0.46]].flatMap(([at, peak]) => [
      { at, filters: [['highpass', 3600, 0.7]], peak, attack: 0.001, decay: 0.05 },
      { at, osc: 'sine', freq: 3200, to: 220, glide: 0.1, peak: 0.07, attack: 0.001, decay: 0.12 },
    ]),
    ...Array.from({ length: 9 }, (_, i) => hiss(0.3 + i * 0.075, ['bandpass', 2600 + ((i * 1237) % 4200), 6], 0.2 * (1 - i / 11), 0.02, { attack: 0.0005 })), // 지직
    { at: 0.5, osc: 'sine', freq: 52, to: 30, glide: 0.6, peak: 0.3, attack: 0.02, decay: 0.7 },
    { at: 0.05, filters: [['highpass', 5200, 0.7]], peak: 0.07, attack: 0.12, decay: 1 }, // 쏟아지는 빗소리
  ],
  finisher_white_xmas: () => [ // 눈보라가 휘몰아치고 → 장식 구슬이 '퐁' 터지며 → 썰매 방울이 짤랑 → 맑은 종소리가 짧은 캐럴을 탄다
    { filters: [['bandpass', 600, 0.9, 2600, 0.5]], peak: 0.34, attack: 0.16, decay: 0.7 }, // 눈보라
    { osc: 'sine', freq: 230, to: 92, glide: 0.2, peak: 0.34, attack: 0.003, decay: 0.3 }, // 구슬이 터지는 '퐁'
    { filters: [['highpass', 2800, 0.7]], peak: 0.4, attack: 0.002, decay: 0.16 },
    ...[3136, 3951, 3322, 4186, 2794, 3729, 3520, 4435, 3136].flatMap((freq, i) => [ // 썰매 방울
      { at: 0.05 + i * 0.07, osc: 'sine', freq, peak: 0.07, attack: 0.001, decay: 0.3 },
      { at: 0.05 + i * 0.07, osc: 'sine', freq: freq * 2.76, peak: 0.03, attack: 0.001, decay: 0.1 },
    ]),
    ...[[0.3, 1318.5], [0.4, 1318.5], [0.5, 1318.5], [0.72, 1568], [0.84, 1046.5], [0.94, 1174.7], [1.04, 1318.5]].flatMap(([at, freq]) => [ // 맑은 종 (짧은 캐럴 한 소절)
      { at, osc: 'sine', freq, peak: 0.1, attack: 0.002, decay: at > 1 ? 0.3 : 0.24 },
      { at, osc: 'triangle', freq: freq * 2.01, peak: 0.02, attack: 0.001, decay: 0.08 },
    ]),
  ],
  finisher_reaper_scythe: () => [ // 낫을 치켜드는 바람 → 공기를 가르는 참격 → 서브베이스 드롭 → 영혼이 오른다 → 쾅 닫힌다
    { filters: [['bandpass', 500, 1.4, 1900, 0.18]], peak: 0.35, attack: 0.12, decay: 0.07 },
    { at: 0.17, filters: [['bandpass', 7200, 1.1, 900, 0.2]], peak: 1.5, attack: 0.035, decay: 0.2 },
    { at: 0.2, filters: [['highpass', 5200, 0.8]], peak: 0.36, attack: 0.004, decay: 0.09 },
    { at: 0.2, osc: 'sine', freq: 5400, to: 3900, glide: 0.24, peak: 0.045, attack: 0.002, decay: 0.34 },
    { at: 0.3, osc: 'sine', freq: 112, to: 25, glide: 0.8, peak: 0.66, attack: 0.02, decay: 1 },
    { at: 0.3, osc: 'triangle', freq: 224, to: 50, glide: 0.7, shape: true, peak: 0.075, attack: 0.02, decay: 0.7 },
    ...[[0.42, 784], [0.58, 1046.5], [0.74, 1318.5]].map(([at, freq]) => ({ at, osc: 'sine', freq, to: freq * 1.01, glide: 0.5, peak: 0.04, attack: 0.12, decay: 0.45 })), // 영혼
    { at: 1.12, osc: 'sine', freq: 78, to: 30, glide: 0.16, peak: 0.55, attack: 0.004, decay: 0.3 }, // 쾅
    { at: 1.12, filters: [['lowpass', 900, 0.8]], peak: 0.5, attack: 0.002, decay: 0.1 },
  ],
});

const curveOf = (fn, n = 1024) => Float32Array.from({ length: n }, (_, i) => fn((i / (n - 1)) * 2 - 1)); // 입력 −1~1 → 출력 (WaveShaper 곡선)
const softClipCurve = () => curveOf((x) => Math.tanh(GUN_CLIP_DRIVE * x) / Math.tanh(GUN_CLIP_DRIVE));
const pageHidden = () => globalThis.document?.hidden === true; // 탭이 가려졌다 (화면 잠금 · 탭 내림 · 다른 앱) — 브라우저가 알려 주는 값
const pageUnfocused = () => typeof globalThis.document?.hasFocus === 'function' && globalThis.document.hasFocus() === false; // 창이 포커스를 잃었다 (다른 창 · 앱 전환 · 닫는 중) — hasFocus 를 모르는 환경은 포커스 있음으로 본다
const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));
const vary = (value, spread = 0.04) => value * (1 + (Math.random() * 2 - 1) * spread); // 매번 미세하게 다른 소리

// 금속 부품이 맞물리는 '철컥' 한 번: 짧은 쇳소리 + 금속 울림 + 낮은 몸통음
const clank = (at, click, body, peak) => [
  { at, filters: [['bandpass', vary(click), 2.5]], peak, attack: 0.0006, decay: 0.03 },
  { at, osc: 'sine', freq: vary(click * 0.67), peak: peak * 0.1, attack: 0.001, decay: 0.05 }, // 금속 울림은 짧게 — 길면 '띠링' 알림음처럼 들린다
  { at, osc: 'sine', freq: body, to: body * 0.62, glide: 0.05, peak: peak * 0.45, attack: 0.002, decay: 0.08 },
];

// 카운트다운 한 박: 심장박동 '두-근' + 초침 '째-깍' (초침은 음정 없는 좁은 대역 노이즈 — 알림음처럼 들리지 않게)
const countdownBeat = (period, level) => [
  ...beat(0, 56, 0.5 * level),
  ...beat(period * 0.18, 66, 0.36 * level),
  { filters: [['bandpass', 4200, 7]], peak: 1.1 * level, attack: 0.0004, decay: 0.018 },
  { at: period / 2, filters: [['bandpass', 3000, 7]], peak: 0.85 * level, attack: 0.0004, decay: 0.022 },
];

// 심장박동 한 번: 저음 사인 + 작은 스피커용 2배음 + 저역 노이즈 '퍽'
const beat = (at, freq, peak) => [
  { at, osc: 'sine', freq, to: freq * 0.62, glide: 0.12, peak, attack: 0.012, decay: 0.16 },
  { at, osc: 'sine', freq: freq * 2, to: freq * 1.22, glide: 0.1, peak: peak * 0.28, attack: 0.01, decay: 0.1 },
  { at, filters: [['lowpass', freq * 3]], peak: peak * 0.6, attack: 0.004, decay: 0.07 },
];

/** 녹음의 앞쪽 무음 길이와 크기 맞춤값 → { buffer, offset, gain } */
function measureShot(buffer) {
  let peak = 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    for (const v of buffer.getChannelData(ch)) if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  if (!(peak > 0)) throw new Error('빈 녹음');
  const first = buffer.getChannelData(0).findIndex((v) => Math.abs(v) > peak * 0.05); // 소리가 시작되는 지점
  return { buffer, offset: Math.max(0, first / buffer.sampleRate - 0.003), gain: SHOT_SAMPLE_PEAK / peak };
}

export class SoundEngine {
  #ctx = null;
  #master = null;
  #noise = null;
  #gunBus = null; // 총성 전용 증폭 버스 → 총성 컴프레서 → 소프트클립 → #master (음량 · 음소거 · 화면 밖 무음은 그대로 받는다)
  #gunComp = null;
  #gunClip = null;
  #voiceBus = null; // 전용 소리 총의 격발: 녹음 + 덧입힌 겹 → 절반 → 리미터 → #master
  #shot = null; // 실탄 녹음 { buffer, offset(앞의 무음 길이 · 초), gain } — 컨텍스트를 새로 만들어도 다시 쓴다
  #shotLoading = null;
  #room = null; // 방 울림(ConvolverNode) → 로우패스 → 잔향 음량 → 총성 버스 (지원하지 않는 브라우저면 null — 잔향 없이)
  #roomIn = null; // 잔향 출구(로우패스) — 화면을 떠날 때 #room 만 새로 만들어 남은 꼬리를 버린다
  #roomIr = null;
  #roomDirty = false; // 지금 #room 안에 울리던 소리가 있는가
  #curve = null; // 포화(WaveShaper) 곡선
  #volume; // 효과음 음량
  #ambientVolume; // 배경음 음량
  #muted;
  #ambientBus = null; // 배경음 전체 음량 → destination
  #duck = null; // 배경음 순간 낮추기 (총성 때)
  #ambient = null; // 켜져 있는 앰비언트 { out, nodes, droneLp, droneBus, hum, tensionGain, nextEvent }
  #ambientTimer = 0; // 드문 먼 소리를 4초마다 이어서 예약하는 setInterval (화면 밖에서는 해제)
  #ambientWanted = false; // 판이 진행 중이라 배경음이 깔려 있어야 하는가 (컨텍스트를 새로 만들면 이어서 켠다)
  #voices = new Set(); // 지금 울리고 있는 효과음 소스 — 화면을 떠나면 한꺼번에 끊는다
  #previewing = []; // 상점 미리듣기가 예약한 소스 — 다시 누르면 앞의 것은 끊는다
  #held = false; // 화면 밖(백그라운드 · 페이지 이탈): 소리를 만들지도, 컨텍스트를 깨우지도 않는다
  #visBound = false; // visibilitychange · window blur/focus 리스너를 이 엔진이 한 번만 달았는가
  #inGame; // 잠금 2: 실제 인게임 화면인가 (게임 전용 소리가 이것을 본다)
  #lobbyWanted = false; // 앱이 로비 BGM 을 원한다 (컨텍스트가 없거나 화면 밖이면 돌아와서 켠다)
  #lobby = null; // 켜져 있는 로비 BGM { out, nodes, kind: 'file' | 'synth', step, next }
  #lobbyTimer = 0; // 합성 루프를 이어서 예약하는 setInterval
  #lobbyTrack; // undefined = 아직 모름 · AudioBuffer = 파일 · null = 파일 없음(합성)
  #lobbyLoading = null;
  #countdown = null; // 켜져 있는 카운트다운 { out, sub, nodes, next, remaining, at, timer }
  #unlockedOnce = false; // 사용자가 한 번이라도 오디오를 켰는가 (close() 뒤 돌아오면 새 컨텍스트를 만들어도 되는가)
  #tension = 0;

  /**
   * @param {{ volume?: number, ambientVolume?: number, muted?: boolean, context?: BaseAudioContext, inGame?: boolean }} [options]
   *   volume: 효과음 0~1 (기본 0.8) / ambientVolume: 배경음 0~1 (기본 0.6) / muted: 전체 음소거
   *   context: 이미 있는 AudioContext나 OfflineAudioContext를 쓸 때 / inGame: 게임 전용 소리의 잠금 2 (기본 true = 열림, 앱은 false 로 시작해 판이 열릴 때 setInGame(true))
   */
  constructor({ volume = 0.8, ambientVolume = 0.6, muted = false, context = null, inGame = true } = {}) {
    this.#inGame = Boolean(inGame);
    this.#volume = clamp01(volume);
    this.#ambientVolume = clamp01(ambientVolume);
    this.#muted = Boolean(muted);
    if (context) this.#setup(context);
  }

  /** 효과음 음량 */
  get volume() {
    return this.#volume;
  }

  setVolume(volume) {
    this.#volume = clamp01(volume);
    this.#applyVolumes();
  }

  get ambientVolume() {
    return this.#ambientVolume;
  }

  setAmbientVolume(volume) {
    this.#ambientVolume = clamp01(volume);
    this.#applyVolumes();
  }

  get muted() {
    return this.#muted;
  }

  setMuted(muted) {
    this.#muted = Boolean(muted);
    this.#applyVolumes();
  }

  /** 실탄 녹음을 쓸 수 있는가 */
  get shotSampleReady() {
    return this.#shot !== null;
  }

  /**
   * 실탄 녹음을 한 번 불러와 둔다 → 성공하면 true. 실패하면 false (합성 총성이 대신 나고, 다음 격발 때 다시 시도한다).
   * 컨텍스트가 없거나 녹음을 풀 수 없는 환경이면 아무것도 하지 않는다.
   */
  loadShotSample(fetchImpl = globalThis.fetch) {
    const ctx = this.#ctx;
    if (this.#shot) return Promise.resolve(true);
    if (!ctx || typeof ctx.decodeAudioData !== 'function' || typeof fetchImpl !== 'function') return Promise.resolve(false);
    this.#shotLoading ??= (async () => {
      try {
        const res = await fetchImpl(SHOT_SAMPLE_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const bytes = await res.arrayBuffer();
        const buffer = await new Promise((resolve, reject) => { ctx.decodeAudioData(bytes, resolve, reject)?.catch?.(() => {}); }); // 구형 Safari 는 콜백 방식만
        this.#shot = measureShot(buffer);
        return true;
      } catch (err) {
        console.warn('[ODD ROULETTE] 총성 녹음을 불러오지 못해 합성음을 씁니다', err?.message ?? err);
        return false;
      } finally {
        this.#shotLoading = null;
      }
    })();
    return this.#shotLoading;
  }

  // 녹음 재생: 화면 밖 · 닫힘이면 나지 않는 것은 합성음과 같다 → 남은 길이(초)
  // 전용 소리 총은 녹음에 필터(tone)를 걸고 메아리(echo)를 늦게 한 번 더 들려 준다. 기본 총은 녹음 → 크기 → 마스터 그대로.
  #playShot(double, voice = null, delay = 0, limited = false) {
    const ctx = this.#ready();
    if (!ctx) return 0;
    const { buffer, offset, gain } = this.#shot;
    const rate = (double ? SHOT_DOUBLE.rate : 1) * (voice?.rate ?? 1);
    const level = gain * (double ? SHOT_DOUBLE.gain : 1) * (voice?.gain ?? 1);
    const out = voice || limited ? this.#voiceBus : this.#master; // 음량 · 음소거 · 화면 밖 무음은 마스터가
    const take = (after, mix, cut) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      let node = src;
      for (const [type, hz, Q = 0.7, dB = 0] of [...(voice?.tone ?? []), ...(cut ? [['lowpass', cut, 0.7]] : [])]) {
        const biquad = ctx.createBiquadFilter();
        biquad.type = type;
        biquad.frequency.value = hz;
        biquad.Q.value = Q;
        if (dB) biquad.gain.value = dB;
        node.connect(biquad);
        node = biquad;
      }
      const amp = ctx.createGain();
      const from = ctx.currentTime + 0.005 + delay + after;
      amp.gain.value = level * mix;
      if (voice?.clip) { // 녹음의 꼬리를 빨리 닫는다 — 짧고 마른 소리 (그 뒤는 전용 겹이 맡는다)
        amp.gain.setValueAtTime(level * mix, from);
        amp.gain.exponentialRampToValueAtTime(level * mix * 0.004, from + voice.clip);
      }
      node.connect(amp);
      amp.connect(out);
      src.start(from, offset);
      this.#track(src);
    };
    take(0, 1);
    let late = 0;
    for (const [after, mix, cut] of voice?.echo ?? []) {
      take(after, mix, cut);
      late = Math.max(late, after);
    }
    return delay + late + Math.min(voice?.clip ? voice.clip * 1.6 : Infinity, (buffer.duration - offset) / rate);
  }

  /** 잠금 2 — 앱이 실제 인게임 화면이면 true. false 가 되면 켜져 있던 배경음도 곧바로 접는다 (총성 · 피격 · 심박 · 배경음은 true 일 때만 난다) */
  setInGame(on) {
    this.#inGame = Boolean(on);
    if (this.#inGame) { // 판이 열렸다 → 로비 BGM 은 서서히 접는다
      this.#lobbyWanted = false;
      this.#stopLobby(LOBBY_MUSIC.fadeOut);
      return;
    }
    this.stopCountdown();
    this.stopAmbient({ fade: 0.4 }); // 이미 접는 중이면(fade 가 더 긴 호출이 먼저 왔다면) 그대로 둔다
  }

  /** 처음 사용자 터치로 컨텍스트를 만들었는가 */
  get started() {
    return this.#ctx !== null;
  }

  // ───────── 로비 BGM ─────────

  /** 로비 BGM 켜기 · 끄기 (여러 번 불러도 안전). 컨텍스트가 아직 없으면 기억해 두었다가 첫 터치에서 켠다. preschedule: 미리 예약할 길이(초, 측정용) */
  setLobbyMusic(on, { preschedule } = {}) {
    this.#lobbyWanted = Boolean(on);
    if (this.#lobbyWanted) this.#startLobby(preschedule);
    else this.#stopLobby(LOBBY_MUSIC.fadeOut);
  }

  /** 지금 울리는 로비 BGM: 'file' | 'synth' | null */
  get lobbyMusic() {
    return this.#lobby?.kind ?? null;
  }

  /** lobby-bgm.mp3 를 한 번 불러와 둔다 → 있으면 true. 없으면(404) false — 합성 루프를 쓴다 */
  loadLobbyTrack(fetchImpl = globalThis.fetch) {
    if (this.#lobbyTrack !== undefined) return Promise.resolve(this.#lobbyTrack !== null);
    const ctx = this.#ctx;
    if (!ctx) return Promise.resolve(false);
    if (typeof ctx.decodeAudioData !== 'function' || typeof fetchImpl !== 'function') {
      this.#lobbyTrack = null;
      return Promise.resolve(false);
    }
    this.#lobbyLoading ??= (async () => {
      try {
        const res = await fetchImpl(LOBBY_TRACK_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const bytes = await res.arrayBuffer();
        this.#lobbyTrack = await new Promise((resolve, reject) => { ctx.decodeAudioData(bytes, resolve, reject)?.catch?.(() => {}); });
        return true;
      } catch (err) {
        if (err?.message !== 'HTTP 404') console.warn('[ODD ROULETTE] 로비 BGM 파일을 불러오지 못해 합성음을 씁니다', err?.message ?? err);
        this.#lobbyTrack = null; // 이번 방문에는 다시 시도하지 않는다
        return false;
      } finally {
        this.#lobbyLoading = null;
      }
    })();
    return this.#lobbyLoading;
  }

  #startLobby(preschedule = 1.2) {
    if (!this.#lobbyWanted || this.#inGame || this.#lobby) return;
    const ctx = this.#ready();
    if (!ctx) return;
    if (this.#lobbyTrack === undefined) {
      if (typeof ctx.decodeAudioData !== 'function') this.#lobbyTrack = null;
      else {
        this.loadLobbyTrack().then(() => { if (this.#lobbyTrack !== undefined) this.#startLobby(preschedule); });
        return;
      }
    }
    const t0 = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t0);
    out.gain.linearRampToValueAtTime(1, t0 + LOBBY_MUSIC.fadeIn);
    out.connect(this.#ambientBus); // 배경음 음량 · 음소거 · 화면 밖 무음을 따른다
    const nodes = new Set();
    const lobby = { out, nodes, kind: this.#lobbyTrack ? 'file' : 'synth', step: 0, next: t0 + 0.1 };
    if (this.#lobbyTrack) {
      const src = ctx.createBufferSource();
      src.buffer = this.#lobbyTrack;
      src.loop = true;
      const level = ctx.createGain();
      level.gain.value = LOBBY_MUSIC.trackLevel;
      src.connect(level);
      level.connect(out);
      src.start(t0, Math.min(LOBBY_MUSIC.trackStart, this.#lobbyTrack.duration / 2)); // 거의 들리지 않는 도입부는 건너뛴다 (반복은 곡 처음부터)
      nodes.add(src);
    } else {
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 240;
      const level = ctx.createGain();
      level.gain.value = LOBBY_DRONE_LEVEL;
      lowpass.connect(level);
      level.connect(out);
      for (const [type, freq, amount] of LOBBY_DRONE) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.value = amount;
        osc.connect(gain);
        gain.connect(lowpass);
        osc.start(t0);
        nodes.add(osc);
      }
    }
    this.#lobby = lobby;
    if (lobby.kind === 'synth') {
      this.#scheduleLobby(t0 + preschedule);
      this.#armLobbyTimer();
    }
  }

  #scheduleLobby(until) {
    const lobby = this.#lobby;
    const ctx = this.#ctx;
    if (!lobby || !ctx || lobby.kind !== 'synth') return;
    if (lobby.next < ctx.currentTime) lobby.next = ctx.currentTime + 0.1; // 타이머가 늦었다면 밀린 박을 몰아 내지 않는다
    while (lobby.next < until) {
      for (const layer of lobbyStep(lobby.step % LOBBY_MUSIC.loopBeats)) this.#layer(ctx, lobby.next, { ...layer, out: lobby.out, owner: lobby.nodes });
      lobby.next += LOBBY_MUSIC.beat;
      lobby.step += 1;
    }
  }

  #armLobbyTimer() {
    if (this.#lobbyTimer || this.#lobby?.kind !== 'synth') return;
    this.#lobbyTimer = setInterval(() => {
      const ctx = this.#ctx;
      if (ctx && !this.#held) this.#scheduleLobby(ctx.currentTime + 1.2);
    }, 400);
  }

  #disarmLobbyTimer() {
    if (!this.#lobbyTimer) return;
    clearInterval(this.#lobbyTimer);
    this.#lobbyTimer = 0;
  }

  #stopLobby(fade) {
    this.#disarmLobbyTimer();
    const lobby = this.#lobby;
    const ctx = this.#ctx;
    if (!lobby || !ctx) return;
    this.#lobby = null;
    const t = ctx.currentTime;
    const end = t + Math.max(0.02, fade);
    lobby.out.gain.cancelScheduledValues(t);
    lobby.out.gain.setValueAtTime(lobby.out.gain.value, t);
    lobby.out.gain.linearRampToValueAtTime(0, end);
    for (const node of lobby.nodes) {
      try {
        node.stop(end + 0.05); // 아직 시작 전인 예약음은 그대로 나지 않고 끝난다
      } catch {
        // 이미 멈춤 - 무시
      }
    }
  }

  // ───────── 턴 막바지 카운트다운 ─────────

  /**
   * 남은 턴 시간(ms)을 알린다 — 10초 이하 · 인게임 · 화면 안이면 긴장 루프가 돌고(켜져 있으면 갱신), 그 밖(null 포함)에는 곧바로 멈춘다 → 켜져 있으면 true
   * 앱의 턴 타이머가 흐르는 동안 계속 불러야 한다. lookahead: 미리 예약할 길이(초, 측정용)
   */
  setCountdown(remainingMs, { lookahead = COUNTDOWN.lookahead } = {}) {
    const due = Number.isFinite(remainingMs) && remainingMs > 0 && remainingMs <= COUNTDOWN.fromMs && this.#inGame;
    const ctx = due ? this.#ready() : null;
    if (!ctx) {
      this.stopCountdown();
      return false;
    }
    const countdown = this.#countdown ?? this.#startCountdown(ctx, remainingMs);
    countdown.remaining = remainingMs;
    countdown.at = ctx.currentTime;
    const closeness = 1 - remainingMs / COUNTDOWN.fromMs;
    countdown.sub.gain.setTargetAtTime(0.05 + 0.12 * closeness, ctx.currentTime, 0.25);
    this.#scheduleCountdown(lookahead);
    return true;
  }

  get countdownPlaying() {
    return this.#countdown !== null;
  }

  /** 행동 선택 · 턴 넘김 · 판 종료: 지금 바로 끊는다 (예약해 둔 박까지) */
  stopCountdown() {
    const countdown = this.#countdown;
    if (!countdown) return;
    this.#countdown = null;
    clearInterval(countdown.timer);
    const ctx = this.#ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    countdown.out.gain.cancelScheduledValues(t);
    countdown.out.gain.setValueAtTime(countdown.out.gain.value, t);
    countdown.out.gain.linearRampToValueAtTime(0, t + 0.012); // 0 으로 뚝 끊을 때의 '틱' 만 막는다
    for (const node of countdown.nodes) {
      try {
        node.stop(t + 0.015);
      } catch {
        // 이미 멈춤 - 무시
      }
    }
    countdown.nodes.clear();
  }

  #startCountdown(ctx, remaining) {
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(1, t);
    out.connect(this.#ambientBus);
    const sub = ctx.createGain();
    sub.gain.setValueAtTime(0, t);
    sub.connect(out);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 130;
    lowpass.connect(sub);
    const nodes = new Set();
    for (const [type, freq, amount] of COUNTDOWN_SUB) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = amount;
      osc.connect(gain);
      gain.connect(lowpass);
      osc.start(t);
      nodes.add(osc);
    }
    const countdown = { out, sub, nodes, next: t + 0.02, remaining, at: t, timer: 0 };
    this.#countdown = countdown;
    countdown.timer = setInterval(() => {
      const now = this.#ctx?.currentTime ?? 0;
      if (now - countdown.at > COUNTDOWN.staleSec) this.stopCountdown(); // 갱신이 끊겼다 — 혼자 계속 울리지 않게
      else this.#scheduleCountdown(COUNTDOWN.lookahead);
    }, 60);
    return countdown;
  }

  #scheduleCountdown(lookahead) {
    const countdown = this.#countdown;
    const ctx = this.#ctx;
    if (!countdown || !ctx) return;
    if (countdown.next < ctx.currentTime - 0.05) countdown.next = ctx.currentTime + 0.01;
    while (countdown.next < ctx.currentTime + lookahead) {
      const left = countdown.remaining - (countdown.next - countdown.at) * 1000; // 이 박이 울릴 때 남아 있을 시간
      if (left <= 0) break;
      const urgency = left >= COUNTDOWN.urgentMs ? 0 : 1 - left / COUNTDOWN.urgentMs;
      const closeness = 1 - Math.min(1, left / COUNTDOWN.fromMs);
      const period = COUNTDOWN.slow - (COUNTDOWN.slow - COUNTDOWN.fast) * urgency;
      const level = 0.7 + 0.15 * closeness + 0.15 * urgency;
      for (const layer of countdownBeat(period, level)) this.#layer(ctx, countdown.next, { ...layer, out: countdown.out, owner: countdown.nodes });
      countdown.next += period;
    }
  }

  get inGame() {
    return this.#inGame;
  }

  /** 화면 밖(백그라운드 · 화면 꺼짐 · 다른 앱)에 있는 동안 true — 이때는 아무 소리도 나지 않는다 */
  get inBackground() {
    return this.#held;
  }

  /** 다음 사용자 터치에서 unlock()을 불러야 소리가 나는 상태인가 (화면 안 · 한 번 켠 적 있음 · 지금 꺼져 있음) */
  get needsUnlock() {
    return !this.#held && this.#unlockedOnce && this.#ctx?.state !== 'running';
  }

  /**
   * 화면을 떠났을 때: 즉시 무음 → 울리던 효과음 끊기 → 배경음 예약 타이머 정지 → 컨텍스트 정지.
   * resume() 전까지는 새 효과음을 만들지 않고 컨텍스트를 깨우는 모든 경로를 막는다 (여러 번 불러도 안전).
   */
  async suspend() {
    this.#held = true;
    this.#disarmAmbientTimer();
    this.#disarmLobbyTimer();
    this.stopCountdown(); // 돌아왔을 때 시간이 남아 있으면 앱의 타이머가 다시 켠다
    this.#silence();
    this.#stopVoices();
    await this.#suspendContext();
  }

  /** 화면으로 돌아왔을 때: 컨텍스트 재가동 · 음량 복구 · 배경음 예약 재개. close() 뒤라면 새 컨텍스트를 만든다 (판이 진행 중이면 배경음도) */
  async resume() {
    this.#held = false;
    const ctx = this.#ctx;
    if (!ctx) {
      if (this.#unlockedOnce) await this.unlock(); // 제스처가 필요한 브라우저(iOS)에선 다음 터치의 unlock()에서 켜진다
      return;
    }
    if ('startRendering' in ctx || ctx.state === 'closed') return;
    this.#applyVolumes(); // 무음(0)에서 원래 음량으로 30ms 램프
    if (this.#ambient) this.#armAmbientTimer();
    else if (this.#ambientWanted) this.startAmbient();
    if (this.#lobby) this.#armLobbyTimer();
    else this.#startLobby();
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch {
        // 자동재생 정책 등으로 실패 - 다음 터치의 unlock()에서 다시
      }
    }
    if (this.#held) await this.#suspendContext(); // 깨우는 사이 다시 화면을 떠났다
  }

  /** 페이지를 떠날 때(창 닫기 · 뒤로 가기 · 새로고침): 모든 소스와 타이머를 멈추고 컨텍스트를 닫는다. bfcache 로 돌아오면 resume()이 새로 만든다 */
  async close() {
    this.#held = true;
    this.#disarmAmbientTimer();
    this.#disarmLobbyTimer();
    this.stopCountdown();
    this.#silence();
    this.#stopVoices();
    for (const n of this.#lobby?.nodes ?? []) {
      try {
        n.stop();
      } catch {
        // 이미 멈춤 - 무시
      }
    }
    this.#lobby = null; // #lobbyWanted 는 남긴다 → 새 컨텍스트에서 이어서
    const ambient = this.#ambient;
    this.#ambient = null; // #ambientWanted 는 남긴다 → 돌아와 새 컨텍스트를 만들면 배경음을 이어서 켠다
    for (const n of ambient?.nodes ?? []) {
      try {
        n.stop();
      } catch {
        // 이미 멈춤 - 무시
      }
    }
    const ctx = this.#ctx;
    this.#ctx = this.#master = this.#ambientBus = this.#duck = this.#noise = this.#gunBus = this.#gunComp = this.#gunClip = this.#voiceBus = this.#curve = this.#room = this.#roomIn = this.#roomIr = null;
    this.#roomDirty = false;
    if (!ctx || 'startRendering' in ctx || ctx.state === 'closed') return;
    try {
      await ctx.close();
    } catch {
      // 이미 닫힘 - 무시
    }
  }

  /** 첫 사용자 클릭/터치 핸들러 안에서 호출한다. 오디오 출력이 켜지면 true. 여러 번 불러도 안전하다. 화면 밖에서는 아무것도 하지 않는다. */
  async unlock() {
    if (this.#held) return false; // 백그라운드에서 매칭이 잡히는 등 제스처 밖 호출이 화면 밖 소리를 깨우지 않게
    if (!this.#ctx) {
      const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioCtx) return false;
      this.#setup(new AudioCtx());
      this.#unlockedOnce = true;
      // iOS Safari: 사용자 제스처 안에서 무음 버퍼를 한 번 재생해야 출력이 열린다
      const silence = this.#ctx.createBufferSource();
      silence.buffer = this.#ctx.createBuffer(1, 1, this.#ctx.sampleRate);
      silence.connect(this.#ctx.destination);
      silence.start();
      if (this.#ambientWanted) this.startAmbient(); // close() 뒤 새 컨텍스트: 진행 중이던 판의 배경음을 이어서
    }
    const ctx = this.#ctx;
    if (ctx.state !== 'running' && ctx.state !== 'closed') {
      try {
        await ctx.resume();
      } catch {
        // OfflineAudioContext는 렌더링 전에 resume할 수 없다 - 무시
      }
    }
    if (this.#held) { // 깨우는 사이 화면을 떠났다 → 다시 재운다
      await this.#suspendContext();
      return false;
    }
    this.#startLobby(); // 로비 BGM 을 기다리던 중이면 지금 (아니면 아무것도 하지 않는다)
    return ctx.state === 'running';
  }

  /**
   * 1) 공포탄: 건조하고 날카로운 금속 공이 타격음 '딸깍!' — 0.06초에 깔끔하게 끝난다.
   *    800~2500Hz 로 깎은 노이즈(딸) + 좁은 대역 노이즈의 금속 틱(깍). 음정이 남는 오실레이터는 쓰지 않는다 (실탄과 확실히 다른 소리).
   */
  playClick() {
    return this.#play([
      // (좁게 깎은 노이즈는 필터를 지나며 에너지가 크게 줄어, 게인을 1 이상으로 잡아야 실탄과 비슷한 체감 음량이 된다)
      { filters: [['highpass', 800, 0.7], ['lowpass', 2500, 0.7]], peak: 1.7, attack: 0.0004, decay: 0.03 },
      { at: 0.026, filters: [['bandpass', vary(2200, 0.06), 3.5]], peak: 2.6, attack: 0.0004, decay: 0.034 },
    ]);
  }

  /**
   * 2) 실탄: 좁은 방에서 쏜 대구경 리볼버 — 네 겹(해머 클릭 · 화약 폭발 · 저음 펀치 · 방 울림)을 한꺼번에 터뜨린다. double = 데미지 2 (더블샷).
   *    직접음은 0.2초 안(더블샷 0.3초)에 지수 감쇠로 −80dB 까지 떨어지고, 그 뒤에는 어두운 방 울림만 0.65초까지 남는다 (멜로디 · '띠딩' 같은 꼬리 없음).
   *    저음(100Hz 이하)은 폰 스피커에서 거의 안 나오므로 포화시킨 배음과 클릭 · 폭발 노이즈가 존재감을 맡는다. → 소리가 끝날 때까지의 시간(초)
   *    skin = 지금 보이는 총기 스킨 id — 전용 소리가 있는 총(GUN_VOICES)이면 그 소리로.
   *    kill = 킬 연출 소리가 곧 겹치는 결정타 — 녹음을 같은 리미터로 보낸다.
   */
  playGunshot({ double = false, skin, kill = false } = {}) {
    if (!this.#inGame) return 0; // 잠금 2
    return this.#gunshot(double, GUN_VOICES[skin] ?? null, 0, kill);
  }

  #gunshot(double, voice, delay = 0, limited = false) {
    const toVoiceBus = (layers) => shifted(layers, delay).map((layer) => ({ ...layer, out: this.#voiceBus }));
    if (voice?.gain === 0) return this.#play(toVoiceBus(voiceLayers(voice, double))); // 녹음 없이 전용 겹만 (광선총 · 방울) — 녹음이 아직 오지 않았어도 같은 소리
    if (this.#shot) { // 실탄 녹음
      const sample = this.#playShot(double, voice, delay, limited);
      if (!sample || !voice) return sample;
      return Math.max(sample, this.#play(toVoiceBus(voiceLayers(voice, double))));
    }
    this.loadShotSample(); // 아직 없으면 불러 두고 이번에는 합성음
    const power = double ? DOUBLE_POWER : 1;
    const hold = double ? 1.4 : 1;
    const layers = [
      // ① 해머 · 뇌관 타격 (0~15ms): 2~5kHz 금속 클릭
      { bus: 'gun', filters: [['highpass', 2200, 0.7], ['lowpass', 5000, 0.7]], peak: 2.4, attack: 0.0003, decay: 0.0145 },
      { bus: 'gun', osc: 'square', freq: 4800, to: 2100, glide: 0.012, filters: [['bandpass', 3200, 1.4]], peak: 1.1, attack: 0.0003, decay: 0.0145 },
      // ② 화약 폭발 (0~80ms): 400→45Hz 급강하 + 포화 노이즈 · 귀를 찢는 중음 크랙, 이어지는 압력파
      { bus: 'gun', shape: true, filters: [['bandpass', 1500, 0.6, 700, 0.09]], peak: 1.5 * power, attack: 0.0005, decay: 0.095 },
      { bus: 'gun', osc: 'square', freq: 400, to: 45, glide: 0.07, shape: true, peak: 0.34 * power, attack: 0.0008, decay: 0.079 },
      { bus: 'gun', shape: true, filters: [['highpass', 170, 0.7], ['lowpass', 7500, 0.8, 1100, 0.075]], peak: 1.05 * power, attack: 0.0006, decay: 0.079 },
      { bus: 'gun', filters: [['lowpass', 2400, 1, 380, 0.18]], peak: 0.62 * power, attack: 0.002, decay: 0.17 * hold },
      { bus: 'gun', shape: true, filters: [['bandpass', 600, 0.8, 280, 0.12]], peak: 0.95 * power, attack: 0.001, decay: 0.13 * hold }, // 총열을 때리는 묵직한 몸통 (노이즈 — 음정 없음)
      // ③ 저음 펀치 (0~180ms): 서브 베이스 킥 + 작은 스피커용 배음
      { bus: 'gun', osc: 'sine', freq: 110, to: 50, glide: 0.1, peak: 0.85 * power, attack: 0.004, decay: 0.175 * hold },
      { bus: 'gun', osc: 'triangle', freq: 165, to: 60, glide: 0.09, shape: true, peak: 0.16 * power, attack: 0.002, decay: 0.12 * hold },
      // ④ 방 울림 (50~650ms): 잔향으로만 보내는 짧은 폭발음
      { bus: 'room', filters: [['lowpass', 3000, 0.7, 700, 0.07]], peak: 0.8 * power, attack: 0.001, decay: 0.07 },
    ];
    if (double) layers.push({ bus: 'gun', osc: 'sine', freq: 78, to: 36, glide: 0.22, peak: 0.75, attack: 0.008, decay: 0.29 }); // 더블샷: 바닥이 울리는 한 겹 더
    if (voice) layers.push(...voiceLayers(voice, double).map((layer) => ({ ...layer, bus: 'gun' }))); // 합성음 위의 전용 겹은 총성 체인으로 (넘치지 않게)
    const dry = this.#play(shifted(layers, delay));
    return dry ? Math.max(dry, delay + ROOM_SECONDS + 0.08) : 0; // 잔향까지
  }

  /**
   * 2-1) 공포탄: 빈 약실을 때리는 마른 '찰칵' + 짧게 공기가 빠지는 '푸슉'. 실탄과 극명하게 대비되도록 작고 가볍다 — 저음 · 잔향 · 압축 없음.
   */
  playBlank() {
    if (!this.#inGame) return 0; // 잠금 2
    return this.#play([
      { filters: [['highpass', 1500, 0.7], ['lowpass', 6000, 0.7]], peak: 1.1, attack: 0.0004, decay: 0.012 }, // 찰
      { at: 0.024, filters: [['bandpass', vary(2600, 0.06), 4]], peak: 2.3, attack: 0.0004, decay: 0.022 }, // 칵
      { at: 0.034, filters: [['bandpass', 3400, 0.8, 1300, 0.09]], peak: 0.2, attack: 0.012, decay: 0.09 }, // 푸슉
    ]);
  }

  /** 3) 장전: '철컥'(탄 삽입·래치) + '드르륵'(점점 느려지는 실린더 래칫) + 고정 클릭. skin = 총기 스킨 id (전용 약실음이 있으면 그 소리로) */
  playReload({ skin } = {}) {
    return this.#play(GUN_VOICES[skin]?.reload?.() ?? reloadLayers().layers); // 전용 약실음이 없는 총(대부분)은 기본 약실음
  }

  /**
   * 상점의 [사운드 미리듣기]: 그 총의 격발음만 들려준다 (약실 회전음은 섞지 않는다). 판 밖에서 쓰므로 잠금 1 만 건다.
   * 다시 부르면 앞의 미리듣기는 끊는다. → 끝날 때까지의 시간(초), 낼 수 없으면 0
   */
  previewGun(skin) {
    return this.#solo(() => this.#gunshot(false, GUN_VOICES[skin] ?? null, 0.03));
  }

  /**
   * 암시장 상자가 덜컹거린다 (1.3초): 점점 잦아지는 나무 · 쇠 덜그럭 + 안쪽에서 걸쇠가 튀는 '철컥' 세 번 + 커지는 저음 웅웅. 상점의 [상자 열기]에서 쓰므로 잠금 1 만 건다.
   */
  playCrateShake() {
    const layers = [{ osc: 'sine', freq: 52, to: 64, glide: 1.1, peak: 0.2, attack: 0.9, decay: 0.45 }]; // 깨어나는 저음
    for (let i = 0; i < 14; i++) { // 덜그럭: 갈수록 촘촘하고 세게
      const at = 0.04 + 1.2 * (i / 14) ** 0.8;
      layers.push({ at, filters: [['bandpass', vary(520 + (i % 3) * 380, 0.1), 1.6]], peak: 0.32 + i * 0.03, attack: 0.001, decay: 0.045 });
    }
    for (const [at, click, body] of [[0.46, 2600, 160], [0.84, 3000, 150], [1.14, 3500, 140]]) layers.push(...clank(at, click, body, 0.55)); // 걸쇠
    return this.#play(layers);
  }

  /**
   * 암시장 상자가 열린다 (rare = 희귀 — 더 길고 화려하게): 걸쇠 풀림 · 뚜껑이 튀는 '쿵' · 빛이 터지는 휘익 + 올라가는 반짝임.
   */
  playCrateOpen(rare = false) {
    const layers = [
      ...clank(0, 3800, 220, 0.8), // 걸쇠가 풀린다
      { at: 0.03, osc: 'sine', freq: 130, to: 54, glide: 0.18, peak: 0.55, attack: 0.003, decay: 0.3 }, // 뚜껑이 튀는 쿵
      { at: 0.03, filters: [['lowpass', 700, 0.9]], peak: 0.4, attack: 0.002, decay: 0.12 }, // 나무가 부딪는 소리
      { at: 0.1, filters: [['bandpass', 500, 1.2, 3400, 0.4]], peak: 0.26, attack: 0.16, decay: 0.34 }, // 빛이 터지는 휘익
    ];
    const notes = rare ? [880, 1174.7, 1480, 1760, 2217.5] : [880, 1174.7, 1480];
    notes.forEach((freq, i) => layers.push({ at: 0.14 + i * 0.07, osc: 'sine', freq, peak: 0.09 - i * 0.008, attack: 0.008, decay: rare ? 0.8 : 0.5 }));
    if (rare) layers.push({ at: 0.12, filters: [['highpass', 4800, 0.8]], peak: 0.16, attack: 0.02, decay: 0.7 }); // 흩날리는 금빛
    return this.#play(layers);
  }

  /**
   * 킬 연출의 소리 (id = 킬 연출). 대전의 결정타와 상점 [미리보기]에서 같이 쓰므로 잠금 1 만 건다 (게임 화면 확인은 부르는 쪽).
   * 전용 소리가 없는 기본 처형은 원래의 총성 (미리보기용). → 끝날 때까지의 시간(초), 낼 수 없으면 0
   */
  playFinisher(id) {
    const layers = FINISHER_SOUNDS[id];
    return this.#solo(() => (layers
      ? this.#play(layers().map((layer) => ({ ...layer, out: this.#voiceBus }))) // 겹친 총성의 꼬리와 함께 넘치지 않게 리미터를 지난다
      : this.#gunshot(false, null)));
  }

  // 미리 듣기 · 결정타처럼 혼자 들려야 하는 소리: 앞서 이렇게 예약한 것은 끊고 새로
  #solo(schedule) {
    if (!this.#ready()) return 0;
    for (const src of this.#previewing) {
      if (!this.#voices.delete(src)) continue;
      try {
        src.stop();
      } catch {
        // 이미 멈춤 - 무시
      }
    }
    const before = new Set(this.#voices);
    const seconds = schedule();
    this.#previewing = [...this.#voices].filter((src) => !before.has(src));
    return seconds;
  }

  /**
   * 도발 이모티콘의 짧은 소리 (src/engine/emotes.js 의 sound). 대전 중과 상점 미리듣기에서 같이 쓰므로 잠금 1 만 건다 (게임 화면 확인은 부르는 쪽).
   *   sweat 물방울 두 번 · nod 나무를 두드리듯 두 번 · sneer '헤헤헤' · whisper 속삭이는 숨소리 · dare 공이치기 + 가라앉는 저음 · slowclap 느린 박수 세 번
   */
  playEmote(kind) {
    const layers = EMOTE_SOUNDS[kind];
    return layers ? this.#play(layers()) : 0;
  }

  /** 4) 격발 직전 정적(0.4초) 안에 끝나는 낮고 묵직한 '두-근' */
  playHeartbeat() {
    if (!this.#inGame) return 0; // 잠금 2
    return this.#play([...beat(0, 62, 0.8), ...beat(0.17, 72, 0.62)]);
  }

  /** 5) 테이블 위 황동/철제 소품을 집어 드는 묵직한 소리 */
  playItem() {
    const base = vary(420, 0.06);
    return this.#play([
      // 펠트/나무와 스치는 마찰
      { filters: [['bandpass', 1800, 1.5, 2600, 0.06]], peak: 0.22, attack: 0.008, decay: 0.07 },
      // 묵직한 몸통 '툭'
      { osc: 'sine', freq: 150, to: 92, glide: 0.07, peak: 0.5, attack: 0.003, decay: 0.13 },
      { filters: [['lowpass', 600]], peak: 0.5, attack: 0.002, decay: 0.05 },
      // 금속 막대 고유 진동 (짧게 — 길게 울리면 '띠딩' 알림음처럼 들린다)
      ...BAR_MODES.map((ratio, i) => ({
        at: 0.008, osc: 'sine', freq: base * ratio, peak: 0.15 / (i + 1) ** 0.9, attack: 0.001, decay: 0.2 / (i + 1) ** 0.6,
      })),
      // 손끝 금속 접촉음
      { at: 0.09, filters: [['bandpass', vary(3400), 5]], peak: 0.25, attack: 0.0005, decay: 0.015 },
    ]);
  }

  /**
   * 6) 피격: 몸에 꽂히는 둔탁한 저음 '퍽' 하나. 총성과 동시에 불러도 펀치가 포개지지 않게 50ms 뒤에 깔린다.
   *    (예전의 하강 경고음 두 음 · 2900Hz 귀울림은 총성 직후 '띠딩'으로 들려서 없앴다 — 이 소리에는 음정이 없다)
   */
  playDamage() {
    if (!this.#inGame) return 0; // 잠금 2
    if (this.#shot) return 0; // 녹음에 타격감이 담겨 있다 — 합성 '퍽' 을 겹치면 출력이 넘쳐 찢어진다
    return this.#play([ // 총성 체인으로: 총성과 합쳐진 뒤에 피크를 누르므로 겹쳐도 넘치지 않는다
      { bus: 'gun', at: 0.05, osc: 'sine', freq: 90, to: 34, glide: 0.14, peak: 0.2, attack: 0.003, decay: 0.2 },
      { bus: 'gun', at: 0.05, filters: [['lowpass', 520, 1, 140, 0.12]], peak: 0.17, attack: 0.002, decay: 0.14 },
    ]);
  }

  /**
   * 배경 앰비언트 시작: 저음 드론 + 실내 소음 + 전등 험 + 드문 먼 소리(잔 부딪힘·배관·둔탁한 쿵). 이미 켜져 있으면 무시.
   * preschedule: 처음에 미리 깔아 둘 '드문 소리'의 길이(초). 실시간에서는 4초마다 이어서 예약한다.
   */
  startAmbient({ preschedule = 12 } = {}) {
    if (!this.#inGame) return; // 잠금 2 — 판 밖에서는 배경음을 켜지도, 켜 달라고 기억해 두지도 않는다
    this.#ambientWanted = true; // 지금 켤 수 없으면(화면 밖 · 컨텍스트 없음) 돌아와서 켠다
    const ctx = this.#ready();
    if (!ctx || this.#ambient) return;
    const t0 = ctx.currentTime;
    this.#duck.gain.cancelScheduledValues(t0); // 이전에 낮춰 둔 흔적이 남지 않게
    this.#duck.gain.setValueAtTime(1, t0);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t0);
    out.gain.linearRampToValueAtTime(1, t0 + AMBIENT_FADE_IN);
    out.connect(this.#duck);

    const nodes = []; // 멈춰야 하는 소스들
    const osc = (type, freq) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.start(t0);
      nodes.push(o);
      return o;
    };
    const noiseSource = () => {
      const n = ctx.createBufferSource();
      n.buffer = this.#noise;
      n.loop = true;
      n.start(t0, Math.random() * (NOISE_SECONDS - 0.5));
      nodes.push(n);
      return n;
    };
    const gain = (value, to) => {
      const g = ctx.createGain();
      g.gain.value = value;
      if (to) g.connect(to);
      return g;
    };
    const filter = (type, freq, Q = 0.7) => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = Q;
      return f;
    };
    const chain = (...list) => list.reduce((a, b) => { a.connect(b); return b; });
    const wobble = (freq, depth, param) => osc('sine', freq).connect(gain(depth, param)); // 느린 LFO: 파라미터를 ±depth만큼 천천히 흔든다

    // 실내 소음: 환기구 같은 저역 노이즈 + 아주 작은 공기 스치는 소리
    const room = gain(AMBIENT.room, out);
    chain(noiseSource(), filter('highpass', 45), filter('lowpass', 360, 0.6), room);
    wobble(0.07, AMBIENT.room * 0.25, room.gain);
    const air = gain(AMBIENT.air, out);
    chain(noiseSource(), filter('bandpass', 1100, 0.45), air);
    wobble(0.043, AMBIENT.air * 0.4, air.gain);

    // 저음 드론: 천천히 열렸다 닫히는 필터 + 숨 쉬는 음량
    const droneLp = filter('lowpass', 170);
    const droneBus = gain(AMBIENT.drone, out);
    droneLp.connect(droneBus);
    for (const [type, freq, level] of DRONE_PARTIALS) osc(type, freq).connect(gain(level, droneLp));
    wobble(0.031, 55, droneLp.frequency);
    wobble(0.047, AMBIENT.drone * 0.12, droneBus.gain);

    // 전등 험 (60Hz 계열)
    const hum = gain(AMBIENT.hum, out);
    for (const [freq, level] of [[60, 1], [120, 0.62], [180, 0.22], [240, 0.08]]) osc('sine', freq).connect(gain(level, hum));
    wobble(5.3, AMBIENT.hum * 0.05, hum.gain);

    // 긴장 층: 반음으로 부딪히는 음(E4–F4 맥놀이 ≈ 20Hz) + 느린 떨림. 평소엔 무음이고 setTension으로만 커진다
    const tensionGain = gain(0, out);
    const tremolo = gain(0.65, tensionGain);
    wobble(0.6, 0.35, tremolo.gain);
    const tensionLp = filter('lowpass', 1300, 0.6);
    tensionLp.connect(tremolo);
    for (const f of [233.1, 329.6, 349.2]) osc('sine', f).connect(gain(0.33, tensionLp));

    this.#ambient = {
      out, nodes, droneLp, droneBus, hum, tensionGain,
      nextEvent: t0 + 7 + Math.random() * 6,
    };
    this.#armAmbientTimer();
    this.#applyTension(true);
    this.#scheduleAmbientEvents(t0 + preschedule);
  }

  /** 앰비언트를 fade초에 걸쳐 끄고 소스를 정리한다 */
  stopAmbient({ fade = 2 } = {}) {
    this.#ambientWanted = false;
    this.#disarmAmbientTimer();
    const a = this.#ambient;
    const ctx = this.#ctx;
    if (!a || !ctx) return;
    this.#ambient = null;
    const t = ctx.currentTime;
    const end = t + Math.max(0.05, fade);
    a.out.gain.cancelScheduledValues(t);
    a.out.gain.setValueAtTime(a.out.gain.value, t);
    a.out.gain.linearRampToValueAtTime(0, end);
    for (const n of a.nodes) {
      try {
        n.stop(end + 0.05);
      } catch {
        // 이미 멈춤 - 무시
      }
    }
  }

  get ambientPlaying() {
    return this.#ambient !== null;
  }

  /** 긴장도 0~1: 클수록 드론이 밝고 커지고 긴장 층이 깔린다 (서서히 변함) */
  setTension(level) {
    this.#tension = clamp01(level);
    this.#applyTension(false);
  }

  get tension() {
    return this.#tension;
  }

  /** 배경음을 순간 depth까지 낮췄다가 seconds에 걸쳐 되돌린다 — 총성 같은 큰 소리를 살린다 */
  duckAmbient(depth = 0.3, seconds = 1.5) {
    const ctx = this.#ready();
    if (!ctx || !this.#duck || !this.#ambient) return;
    const t = ctx.currentTime;
    const g = this.#duck.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.setTargetAtTime(depth, t, 0.02);
    g.setTargetAtTime(1, t + 0.18, seconds / 3);
  }

  // 음량·음소거를 30ms 램프로 바꾼다. setTargetAtTime은 소리가 끊긴 사이에 쉬던 버스에서 복귀가 늦게 시작돼
  // (음소거 중 총성 → 해제 → 첫 총성이 작게 들림) 쓰지 않고, 현재 값을 붙잡은 뒤 선형으로 옮긴다.
  #applyVolumes() {
    const ctx = this.#ctx;
    if (!ctx || !this.#master) return;
    const t = ctx.currentTime;
    const ramp = (param, value) => {
      param.cancelScheduledValues(t);
      param.setValueAtTime(param.value, t);
      param.linearRampToValueAtTime(value, t + 0.03);
    };
    const off = this.#muted || this.#held || this.#away(ctx); // 화면 밖에서 음량을 바꿔도 무음은 그대로 (돌아올 때 resume()이 올린다)
    ramp(this.#master.gain, off ? 0 : this.#volume);
    ramp(this.#ambientBus.gain, off ? 0 : this.#ambientVolume);
  }

  #applyTension(instant) {
    const a = this.#ambient;
    if (!a || !this.#ctx) return;
    const k = this.#tension;
    const t = this.#ctx.currentTime;
    const tc = instant ? 0.01 : 1.6; // 변화는 천천히
    a.tensionGain.gain.setTargetAtTime(AMBIENT.tension * k, t, tc);
    a.droneLp.frequency.setTargetAtTime(170 + 110 * k, t, tc);
    a.droneBus.gain.setTargetAtTime(AMBIENT.drone * (1 + 0.45 * k), t, tc);
    a.hum.gain.setTargetAtTime(AMBIENT.hum * (1 + 0.5 * k), t, tc);
  }

  // 드문 먼 소리를 4초마다 14초 앞까지 이어서 예약한다 (화면 밖에서는 해제 → 돌아오면 다시)
  #armAmbientTimer() {
    if (this.#ambientTimer || !this.#ambient) return;
    this.#ambientTimer = setInterval(() => {
      const ctx = this.#ctx;
      if (ctx && !this.#held) this.#scheduleAmbientEvents(ctx.currentTime + 14);
    }, 4000);
  }

  #disarmAmbientTimer() {
    if (!this.#ambientTimer) return;
    clearInterval(this.#ambientTimer);
    this.#ambientTimer = 0;
  }

  // 효과음 · 배경음 버스를 지금 바로 0으로 (컨텍스트 suspend 는 비동기라 그사이 새는 소리를 막는다)
  #silence() {
    const ctx = this.#ctx;
    if (!ctx || !this.#master) return;
    const t = ctx.currentTime;
    for (const param of [this.#master.gain, this.#ambientBus.gain]) {
      param.cancelScheduledValues(t);
      param.setValueAtTime(0, t);
    }
  }

  // 울리는 중인 효과음 소스를 기억한다 (끝나면 스스로 빠진다)
  #track(src, onEnd) {
    this.#voices.add(src);
    src.onended = () => {
      this.#voices.delete(src);
      onEnd?.();
    };
  }

  #stopVoices() {
    if (this.#roomDirty) this.#makeRoom(); // 잔향 노드를 갈아 끼워, 돌아왔을 때 남은 총성 꼬리가 마저 나지 않게
    for (const src of this.#voices) {
      try {
        src.stop();
      } catch {
        // 아직 시작 전이거나 이미 멈춤 - 무시
      }
    }
    this.#voices.clear();
  }

  async #suspendContext() {
    const ctx = this.#ctx;
    if (!ctx || 'startRendering' in ctx || ctx.state === 'closed') return; // 'suspended'여도 부른다 — 진행 중인 resume()을 뒤에서 덮는다
    try {
      await ctx.suspend();
    } catch {
      // 이미 닫힘 - 무시
    }
  }

  #scheduleAmbientEvents(until) {
    const a = this.#ambient;
    if (!a) return;
    while (a.nextEvent < until) {
      this.#ambientEvent(a.out, a.nextEvent);
      a.nextEvent += 9 + Math.random() * 16;
    }
  }

  // 아주 작고 먼 소리 하나: 나무 두드림 / 배관 삐걱 / 둔탁한 쿵 (전부 낮고 음정 없는 소리 — 격발 사이에 '띠딩'이 끼지 않게)
  #ambientEvent(out, at) {
    const ctx = this.#ctx;
    const bus = ctx.createGain();
    bus.gain.value = AMBIENT.event;
    bus.connect(out);
    let live = 0; // 모든 소스가 끝나면 버스를 정리
    const finish = (src) => {
      live += 1;
      this.#track(src, () => {
        live -= 1;
        if (live === 0) bus.disconnect();
      });
    };
    const shape = (g, start, peak, attack, decay) => {
      g.gain.setValueAtTime(SILENT, start);
      g.gain.exponentialRampToValueAtTime(peak, start + attack);
      g.gain.exponentialRampToValueAtTime(SILENT, start + attack + decay);
    };
    const tone = (freq, to, peak, attack, decay, delay = 0) => {
      const s = at + delay;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(freq, s);
      if (to) o.frequency.exponentialRampToValueAtTime(to, s + decay);
      shape(g, s, peak, attack, decay);
      o.connect(g);
      g.connect(bus);
      o.start(s);
      o.stop(s + attack + decay + 0.05);
      finish(o);
    };
    const hiss = (type, f0, f1, Q, peak, attack, decay) => {
      const n = ctx.createBufferSource();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      n.buffer = this.#noise;
      n.loop = true;
      f.type = type;
      f.Q.value = Q;
      f.frequency.setValueAtTime(f0, at);
      if (f1) f.frequency.exponentialRampToValueAtTime(f1, at + attack + decay);
      shape(g, at, peak, attack, decay);
      n.connect(f);
      f.connect(g);
      g.connect(bus);
      n.start(at, Math.random() * (NOISE_SECONDS - 0.5));
      n.stop(at + attack + decay + 0.05);
      finish(n);
    };
    const kind = Math.floor(Math.random() * 3);
    if (kind === 0) { // 멀리서 나무 탁자를 두 번 두드리는 둔탁한 소리 (예전의 유리잔 '챙' 은 고음이 길게 울려 없앴다)
      hiss('lowpass', 420, 140, 0.8, 0.8, 0.002, 0.07);
      tone(150, 80, 0.4, 0.003, 0.09);
      tone(130, 70, 0.3, 0.003, 0.08, 0.16);
    } else if (kind === 1) { // 배관 삐걱
      hiss('bandpass', 460, 250, 7, 0.7, 0.5, 1.2);
    } else { // 둔탁한 쿵
      tone(64, 38, 0.9, 0.004, 0.4);
      hiss('lowpass', 180, 0, 0.7, 0.4, 0.004, 0.18);
    }
  }

  #setup(ctx) {
    this.#ctx = ctx;
    this.#master = ctx.createGain(); // 효과음 버스
    this.#master.gain.value = this.#muted || this.#away(ctx) ? 0 : this.#volume;
    this.#ambientBus = ctx.createGain(); // 배경음 버스
    this.#ambientBus.gain.value = this.#muted || this.#away(ctx) ? 0 : this.#ambientVolume;
    this.#ambientBus.connect(ctx.destination);
    this.#duck = ctx.createGain();
    this.#duck.connect(this.#ambientBus);
    this.#master.connect(ctx.destination);
    // 총성 체인: 총성 버스(증폭) → 컴프레서(피크를 눌러 음압을 키움) → 소프트클립(±1 보장) → 마스터. 마스터로 들어가므로 음량 · 음소거 · 화면 밖 무음을 그대로 따른다
    this.#gunClip = ctx.createWaveShaper();
    this.#gunClip.curve = softClipCurve();
    this.#gunClip.connect(this.#master);
    this.#gunComp = ctx.createDynamicsCompressor();
    for (const [name, value] of Object.entries(GUN_COMP)) this.#gunComp[name].value = value;
    this.#gunComp.connect(this.#gunClip);
    this.#gunBus = ctx.createGain();
    this.#gunBus.gain.value = GUN_BOOST;
    this.#gunBus.connect(this.#gunComp);
    const voiceLimit = ctx.createWaveShaper();
    voiceLimit.curve = voiceCurve();
    voiceLimit.connect(this.#master);
    this.#voiceBus = ctx.createGain();
    this.#voiceBus.gain.value = 0.5;
    this.#voiceBus.connect(voiceLimit);
    if (typeof ctx.createConvolver === 'function') { // 방 울림: ConvolverNode → 로우패스 → 잔향 음량 → 총성 버스
      this.#roomIr = roomImpulse(ctx);
      this.#roomIn = ctx.createBiquadFilter();
      this.#roomIn.type = 'lowpass';
      this.#roomIn.frequency.value = ROOM_TONE;
      this.#roomIn.Q.value = 0.6;
      const level = ctx.createGain();
      level.gain.value = ROOM_LEVEL;
      this.#roomIn.connect(level);
      level.connect(this.#gunBus);
      this.#makeRoom();
    }
    if (!this.#visBound && typeof globalThis.document?.addEventListener === 'function') { // 가려지거나 포커스를 잃는 순간 곧바로 마스터를 0 으로 (돌아오면 원래 음량으로 — suspend 중이면 0 유지)
      this.#visBound = true;
      const onAway = () => (this.#away() ? this.#silence() : this.#applyVolumes());
      globalThis.document.addEventListener('visibilitychange', onAway);
      for (const type of ['blur', 'focus']) globalThis.window?.addEventListener?.(type, (e) => { if (e.target === globalThis.window) onAway(); }); // 입력칸 같은 요소의 blur 는 무시
    }
    this.loadShotSample(); // 첫 격발 전에 녹음을 받아 둔다
    const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
    this.#noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = this.#noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  // 방 울림 노드를 (다시) 만든다
  #makeRoom() {
    if (!this.#ctx || !this.#roomIr) return;
    this.#room?.disconnect();
    this.#room = this.#ctx.createConvolver();
    this.#room.normalize = false; // 임펄스 응답은 이미 크기를 맞춰 두었다
    this.#room.buffer = this.#roomIr;
    this.#room.connect(this.#roomIn);
    this.#roomDirty = false;
  }

  // 잠금 1: 탭이 가려졌거나 창이 포커스를 잃었다. 스피커로 나가지 않는 OfflineAudioContext(테스트 · 측정)는 대상이 아니다
  #away(ctx = this.#ctx) {
    if (!ctx || 'startRendering' in ctx) return false;
    return pageHidden() || pageUnfocused();
  }

  // 바디 포화 곡선 (tanh 로 둥글게 눌린 출력). 컨텍스트마다 한 번만 만든다
  #saturation() {
    this.#curve ??= curveOf((x) => Math.tanh(SATURATE_DRIVE * x) / Math.tanh(SATURATE_DRIVE));
    return this.#curve;
  }

  // 소리를 낼 수 있는 상태의 컨텍스트 (화면 밖 · 닫힘 · 아직 없음이면 null, iOS에서 interrupted면 되살리고 null)
  // 화면 밖에서는 iOS 'interrupted' 복구도 하지 않는다 — 백그라운드에서 들어온 효과음 요청이 컨텍스트를 깨워 소리가 새던 원인
  #ready() {
    const ctx = this.#ctx;
    if (this.#held || !ctx || ctx.state === 'closed' || this.#away(ctx)) return null; // 가려지거나 포커스를 잃은 탭에서는 효과음을 만들지도 않는다 (잠금 1)
    if (ctx.state === 'interrupted') {
      ctx.resume().catch(() => {});
      return null;
    }
    return ctx;
  }

  // 레이어들을 한 번에 예약하고, 지금부터 소리가 끝날 때까지의 시간(초)을 반환
  #play(layers) {
    const ctx = this.#ready();
    if (!ctx) return 0;
    const t0 = ctx.currentTime + 0.01;
    let end = t0;
    for (const layer of layers) end = Math.max(end, this.#layer(ctx, t0, layer));
    return end - ctx.currentTime;
  }

  /**
   * 소리 한 겹: 오실레이터(osc 지정 시) 또는 화이트 노이즈 → (shape 면 포화) → 필터 체인 → 엔벌로프 GainNode → 마스터 (bus: 'gun' = 총성 버스 → 마스터 · 'room' = 방 울림으로만)
   * filters: [type, freq, Q = 1, 목표 freq?, 스윕 시간?][]   shape: 파형을 WaveShaper 로 포화시켜 배음을 늘린다   반환: 끝나는 절대 시각
   */
  #layer(ctx, t0, { at = 0, bus, osc, freq, to, glide, shape = false, filters = [], peak, attack = 0.002, decay, out = null, owner = null }) {
    const t = t0 + at;
    const end = t + attack + decay;
    let src;
    if (osc) {
      src = ctx.createOscillator();
      src.type = osc;
      src.frequency.setValueAtTime(freq, t);
      if (to) src.frequency.exponentialRampToValueAtTime(to, t + (glide ?? decay));
    } else {
      src = ctx.createBufferSource();
      src.buffer = this.#noise;
      src.loop = true;
    }
    let node = src;
    if (shape) { // 포화는 엔벌로프 앞에서 — 일정한 크기의 파형을 깎아야 배음이 고르게 늘고, 소리가 줄어드는 동안에도 두께가 유지된다
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.#saturation();
      shaper.oversample = '2x'; // 포화로 생긴 고배음이 접혀 들어와 지직거리는(aliasing) 것을 줄인다
      node.connect(shaper);
      node = shaper;
    }
    for (const [type, f, Q = 1, fTo, fGlide] of filters) {
      const biquad = ctx.createBiquadFilter();
      biquad.type = type;
      biquad.Q.value = Q;
      biquad.frequency.setValueAtTime(f, t);
      if (fTo) biquad.frequency.exponentialRampToValueAtTime(fTo, t + (fGlide ?? decay));
      node.connect(biquad); // 구형 Safari는 connect()가 노드를 반환하지 않아 체이닝하지 않음
      node = biquad;
    }
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(SILENT, t);
    amp.gain.exponentialRampToValueAtTime(peak, t + attack);
    amp.gain.exponentialRampToValueAtTime(SILENT, end);
    node.connect(amp);
    if (bus === 'room' && this.#room) this.#roomDirty = true;
    amp.connect(out ?? (bus === 'gun' ? this.#gunBus : bus === 'room' ? (this.#room ?? this.#gunBus) : this.#master));
    if (osc) src.start(t);
    else src.start(t, Math.random() * (NOISE_SECONDS - 0.5)); // 노이즈 버퍼의 임의 지점부터 → 매번 다른 질감
    src.stop(end + 0.02);
    if (owner) { // 로비 BGM · 카운트다운의 소리는 효과음과 따로 — 각자 끌 때 함께 끊는다
      owner.add(src);
      src.onended = () => owner.delete(src);
    } else this.#track(src);
    return end + 0.02;
  }
}
