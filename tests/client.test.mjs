// 클라이언트 모듈 검증 (브라우저 없음): node tests/client.test.mjs
//   1. 진동(platformBridge): 결정적인 이벤트 4종만 · 1회만 · 300ms 쿨타임 · 사소한 이벤트 무시 · 연타 없음 · 웹 진동은 짧은 한 번
//   2. 닉네임 규칙: 저장된 · 기존 닉네임(session.js validateNickname — 느슨) · 새로 정하는 닉네임(src/engine/nicknameRules.js — 한글 · 영문 · 숫자 2~10자 · 비속어 필터)
//   3. 세션(UserSession): 서버가 준 토큰으로 로그인 · 자동 로그인(다시 읽기) · 닉네임 변경 · 로그아웃(아이디는 기본값으로) · 손님 · 예전(닉네임 · PIN) 세션 · 손상된 저장값
//   4. 첫 화면 판단(sessionBoot.js): 로그인 토큰도 손님 표시도 없으면 html.needs-login
//   6. 계정 API(accountApi): 회원가입 · 로그인 → 이 기기에 저장 (비밀번호는 저장 안 함) · 형식 검사 · 오류 문구 · 토큰 만료 → 다시 로그인 · 닉네임 변경 · 아이디/비밀번호 규칙이 서버와 같다
//   9. 가입(닉네임 직접 입력 · 중복 확인) · 첫 판 가이드 · 초대 링크 · 서버 깨우기: invite.js · wake.js · guide.js · accountApi.js · 화면 연결(index.html · multiplayer.js · app.js)
//  10. 서버 지갑 거울(walletClient · PlayerProfile.adoptWallet) · 무효/서버 보상 결과 · 매칭 대기 15초 안내 · 로비 출석/긴급 보급/안내문 · 모바일 터치 값(격발 버튼 간격 16px · 0.35초 잠금 · 상단 버튼 40px)
//   8. 소리 출력 지점 감사: Web Audio 는 soundEngine.js 한 곳뿐 · <audio> · new Audio · 음성 합성 · 시스템 벨(\x07) 없음 · 앱의 소리 호출 가드(포커스 · 인게임 화면)
//   7. 인게임 [항복] / [나가기]: app.js 가 쓰는 요소가 index.html 에 모두 있다 · 확인 모달 · AI 나가기는 전적 · MMR · 탄피를 기록하지 않는다 · 온라인 항복은 서버 요청뿐
//   5. 모드별 정산(PlayerProfile): AI 딜러 = 연습 기록만 · 랭킹전 = 서버 기록으로 MMR · 전적 · 연승 · 친선전 = 탄피만 · 예전 저장값 옮기기
import { readFileSync, readdirSync, statSync } from 'node:fs';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PlatformBridge, HAPTIC_COOLDOWN_MS } from '../src/platform/platformBridge.js';
import { randomUUID } from 'node:crypto';
import { UserSession, validateNickname, validateUsername, validatePassword, isUserId, SESSION_KEY } from '../src/ui/session.js';
import { signUp, logIn, changeNickname, checkNickname, serverBase } from '../src/ui/accountApi.js';
import { cleanUsername as serverUsername, cleanPassword as serverPassword } from '../server/auth.js';
import { checkNewNickname, nicknameKey } from '../src/engine/nicknameRules.js';
import { AVATARS, AVATAR_IDS, DEFAULT_AVATAR_ID, BIO_MAX, checkBio, cleanBio, cleanAvatarId, FRAMES, FRAME_IDS, cleanFrameId, cleanUnlocked, findCosmetic, goalProgress, ownsCosmetic } from '../src/engine/profileRules.js';
import { GOLD_PACKS } from '../src/engine/goldPacks.js';
import { GOLD_SKINS, toGunSkinId, fromGunSkinId } from '../src/engine/goldSkins.js';
import { DEFAULT_FINISHER_ID, isKillShot } from '../src/engine/finishers.js';
import { FINISHER_MS, finisherMarkup, finisherThumb, createFinisherPlayer } from '../src/ui/finisherFx.js';
import { createScene, reaperHalves, REAPER_GAP, SCENES, SCENE_SECONDS } from '../src/ui/finisherScenes.js';
import { EMOTES, EMOTE_PACKS, EMOTE_PRICE, EMOTE_SHOW_MS, EMOTE_COOLDOWN_MS, findEmote, findPaidEmote, ownsEmote } from '../src/engine/emotes.js';
import { emoteMarkup, EMOTE_DEFS } from '../src/ui/emoteArt.js';
import { GUN_ART, GUN_ART_DEFS } from '../src/ui/gunArt.js';
import { AVATAR_DEFS, avatarMarkup } from '../src/ui/avatarArt.js';
import { myLook, rememberLook } from '../src/ui/myCard.js';
import { updateProfile, shopCall, preparePayment } from '../src/ui/accountApi.js';
import { VERSUS_MS, versusRecord } from '../src/ui/versus.js';
import { myStanding, rememberStanding, rankText, rateText, topRank } from '../src/ui/myStanding.js';
import { fetchStanding } from '../src/ui/accountApi.js';
import { CHEST_ITEMS, chestOdds, chestPool, activeSeasons, seasonActive, buildVirtualLadder, getItem, FINISHERS, DEFAULT_ID } from '../src/ui/storeData.js';
import { GameEngine } from '../src/engine/gameEngine.js';
import { PlayerProfile, STORAGE_KEY, MMR as CLIENT_MMR, REWARD, TIERS } from '../src/ui/storeData.js';
import { TIER_GOLD, tierGoldOf } from '../src/engine/tierRewards.js';
import { flameArt, burstPath } from '../src/ui/flameArt.js';
import { parseInviteCode, buildInviteLink, rememberInvite, peekInvite, clearInvite, cleanInviteUrl, captureInvite, INVITE_KEY } from '../src/ui/invite.js';
import { retryUntil } from '../src/ui/wake.js';
import { WalletClient } from '../src/ui/walletClient.js';
import { autoOpenKey, bookHeading, bookTheme, claimedDays, claimFeedback, rewardName, slotLabel } from '../src/ui/attendanceRules.js';
import { ART_DEFS, artFor, weeklyArt, STAMP } from '../src/ui/attendanceArt.js';
import { GuideState, GUIDE_KEY, GUIDED_TURN_MS, RULE_LINES, COACH_STEPS } from '../src/ui/guide.js';
import { MMR_RULE as SERVER_MMR } from '../server/userStore.js';

const T0 = performance.now();
let pass = 0;
const fails = [];
const ok = (cond, name) => { if (cond) pass += 1; else { fails.push(name); console.log(`  ✗ ${name}`); } };
const eq = (got, want, name) => ok(JSON.stringify(got) === JSON.stringify(want), `${name} (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => { map.set(k, String(v)); }, removeItem: (k) => { map.delete(k); }, map };
}

// ───────── 1. 진동 ─────────
{
  let t = 1000;
  const impacts = [];
  const env = { Capacitor: { isNativePlatform: () => true, Plugins: { Haptics: { impact: ({ style }) => { impacts.push(style); return Promise.resolve(); } } } } };
  const bridge = new PlatformBridge({ env, now: () => t });
  eq(bridge.getPlatform(), 'app', '1 Capacitor 네이티브 → app');
  eq(HAPTIC_COOLDOWN_MS, 300, '1 쿨타임 300ms');

  const minor = ['light', 'item', 'shot_blank', 'shot_live', 'click', 'turn', 'reload', 'toString', 'constructor', undefined, null, 42];
  ok(minor.every((name) => bridge.triggerHaptic(name) === false) && impacts.length === 0, '1 사소한 이벤트 · 모르는 이름 · 예전 이름은 진동하지 않는다');

  eq([bridge.triggerHaptic('shot'), impacts], [true, ['MEDIUM']], '1 실탄 발사 → Medium 1회');
  t += 120;
  eq([bridge.triggerHaptic('hit'), impacts], [false, ['MEDIUM']], '1 120ms 뒤 피격(같은 순간의 중복 이벤트) → 쿨타임으로 무시');
  t += HAPTIC_COOLDOWN_MS - 121;
  eq(bridge.triggerHaptic('hit'), false, '1 299ms 째도 무시');
  t += 1;
  eq([bridge.triggerHaptic('hit'), impacts], [true, ['MEDIUM', 'HEAVY']], '1 300ms 가 지나면 피격 → Heavy 1회');
  t += 50;
  ok(bridge.triggerHaptic('item') === false, '1 무시된 이벤트는 쿨타임을 새로 시작시키지 않는다 (1)');
  t += 250;
  eq([bridge.triggerHaptic('win'), impacts], [true, ['MEDIUM', 'HEAVY', 'MEDIUM']], '1 무시된 이벤트는 쿨타임을 새로 시작시키지 않는다 (2) · 승리 → Medium');
  t += 400;
  eq([bridge.triggerHaptic('lose'), impacts.at(-1)], [true, 'HEAVY'], '1 패배 → Heavy');
  await sleep(160); // 예전에는 setTimeout 으로 2연타를 이어 울렸다 — 이제 추가 진동이 없어야 한다
  eq(impacts.length, 4, '1 연타(지연 진동) 없음');

  const burst = new PlatformBridge({ env: { Capacitor: env.Capacitor }, now: () => 5000 });
  const before = impacts.length;
  const fired = ['shot', 'hit', 'shot', 'win', 'lose'].map((name) => burst.triggerHaptic(name));
  eq([fired, impacts.length - before], [[true, false, false, false, false], 1], '1 같은 순간 이벤트 5개 → 진동 1번');

  let wt = 0;
  const vibrations = [];
  const web = new PlatformBridge({ env: { navigator: { vibrate: (p) => { vibrations.push(p); return true; } } }, platform: 'web', now: () => wt });
  web.triggerHaptic('hit');
  wt = 400;
  web.triggerHaptic('shot');
  eq(vibrations, [35, 20], '1 웹(navigator.vibrate)은 패턴 없이 짧은 한 번');
  const quiet = new PlatformBridge({ env: {}, platform: 'web' });
  ok(quiet.triggerHaptic('hit') === true, '1 진동을 지원하지 않는 기기에서도 예외 없이 처리');
  const broken = new PlatformBridge({ env: { Capacitor: { isNativePlatform: () => true, Plugins: { Haptics: { impact: () => { throw new Error('boom'); } } } } } });
  let threw = false;
  try { broken.triggerHaptic('shot'); } catch { threw = true; }
  ok(!threw, '1 플러그인이 예외를 던져도 게임은 계속');
}

// ───────── 1-b. 결제 · 광고: SDK 연결 전에는 개발 PC(localhost)에서만 시뮬레이션, 공개 웹 · 앱은 '준비 중' ─────────
{
  const dev = new PlatformBridge({ env: { location: { hostname: 'localhost', search: '' } } });
  const pub = new PlatformBridge({ env: { location: { hostname: 'last-chamber-aaz9.onrender.com', search: '' } } });
  const app = new PlatformBridge({ env: { location: { hostname: 'localhost', search: '' }, Capacitor: { isNativePlatform: () => true, Plugins: {} } } });
  eq([dev.isAvailable('ads'), dev.isAvailable('purchase')], [true, true], '1b 개발 PC(localhost 웹)는 시뮬레이션 가능');
  eq([pub.isAvailable('ads'), pub.isAvailable('purchase'), app.isAvailable('ads'), app.isAvailable('purchase')], [false, false, false, false], '1b 공개 웹 · 앱은 준비 중');
  eq(await pub.purchaseProduct('starter_pack', 1900), { success: false, reason: 'unavailable' }, '1b 공개 웹 결제 → 무료 지급 없이 unavailable');
  eq(await pub.showRewardedAd('double_reward'), { rewarded: false, reason: 'unavailable' }, '1b 공개 웹 광고 → unavailable');
  pub.registerDriver('web', { purchase: async () => ({ success: true }) });
  eq([pub.isAvailable('purchase'), (await pub.purchaseProduct('starter_pack', 1900)).success], [true, true], '1b 실제 결제 드라이버가 붙으면 바로 열린다');
}

// ───────── 2. 닉네임 규칙 ─────────
{
  const cases = [
    ['방랑자', true, '방랑자'],
    ['  방랑자  ', true, '방랑자'],
    ['Ace_7', true, 'Ace_7'],
    ['ab', true, 'ab'],
    ['가나다라마바사아자차', true, '가나다라마바사아자차'], // 10자
    ['a.b-c·d', true, 'a.b-c·d'],
    ['방 랑자', false, 'whitespace'],
    ['Kim　Lee', false, 'whitespace'], // 전각 공백
    ['tab\there', false, 'whitespace'],
    ['a', false, 'too_short'],
    ['가나다라마바사아자차카', false, 'too_long'], // 11자
    ['', false, 'empty'],
    ['   ', false, 'empty'],
    [12345, false, 'empty'],
    ['!!', false, 'invalid_chars'],
    ['__', false, 'invalid_chars'], // 기호만
    ['ㅤㅤ', false, 'invalid_chars'], // 한글 채움 문자 — 보이지 않는 이름
    ['​가나', false, 'invalid_chars'], // 폭 없는 공백
    ['😀😀', false, 'invalid_chars'],
    ['<b>x</b>', false, 'invalid_chars'],
  ];
  for (const [raw, good, want] of cases) {
    const res = validateNickname(raw);
    eq(good ? [res.ok, res.nickname] : [res.ok, res.reason], [good, want], `2 닉네임 ${JSON.stringify(raw)}`);
  }

  // 새로 정하는 닉네임 (가입 · 변경 — 서버와 화면이 같은 파일)
  const verdict = (raw) => { const r = checkNewNickname(raw); return r.ok ? r.nickname : r.reason; };
  eq(['방랑자', '  Ace7 ', 'ab', '123456', '가나다라마바사아자차', '총잡이2', 'DealerKim'].map(verdict), ['방랑자', 'Ace7', 'ab', '123456', '가나다라마바사아자차', '총잡이2', 'DealerKim'], '2 새 닉네임: 한글 · 영문 · 숫자 2~10자 (앞뒤 공백은 뗀다)');
  const wrongForm = ['a', '가', '가나다라마바사아자차카', '방 랑자', 'Ace_7', 'a.b', '이름!', 'ㅋㅋ', 'ㅏㅏ', '漢字', 'こんにちは', '😀😀', '<b>x</b>', 'ab​', 'ㅤㅤ', 'x'.repeat(80)];
  eq(wrongForm.map(verdict), wrongForm.map(() => 'format'), '2 새 닉네임: 공백 · 특수문자 · 낱자모 · 다른 문자 · 길이 위반은 format');
  eq(['', '   ', undefined, null, 12345, { a: 1 }].map(verdict), ['empty', 'empty', 'empty', 'empty', 'empty', 'empty'], '2 새 닉네임: 비었거나 문자열이 아니면 empty');
  const rude = ['시발', '씨발놈', '시1발', '개새끼', '병신1', '존나좋아', 'ㅤ지랄', 'FuckYou', 'f4ggot', 'sh1t', 'sibal', 'porn99', 'sex', 'ass', '운영자', '관리자1', 'admin', 'Admin99', 'GM', '진짜운영자'];
  eq(rude.filter((n) => !['banned', 'format'].includes(verdict(n))), [], '2 새 닉네임: 욕설 · 비속어 · 운영자 사칭은 걸러진다 (숫자 섞기 · 대소문자 우회 포함)');
  const innocent = ['grape', 'peacock', 'classic', 'badminton', 'Sussex', '시바견', '발전소', 'Gunner', '새벽딜러', '카드왕', '총알', 'analyst', 'title', 'cumin'];
  eq(innocent.map(verdict), innocent, '2 새 닉네임: 비슷해 보이는 평범한 말은 막지 않는다');
  eq([nicknameKey('AbC가'), nicknameKey('abc가') === nicknameKey('ABC가')], ['abc가', true], '2 중복 비교는 대소문자를 구분하지 않는다');
}

// ───────── 3. 세션 ─────────
{
  const token = (id) => `t1.${id}.1800000000.${'a'.repeat(43)}`;
  const storage = memoryStorage();
  const seen = [];
  const s1 = new UserSession({ storage, now: () => 1000 });
  s1.subscribe((user) => seen.push(user?.nickname ?? null));
  eq([s1.user, s1.isLoggedIn, s1.isGuest, s1.token], [null, false, false, null], '3 처음에는 로그인 전');
  const id = randomUUID();
  eq(s1.signIn({ token: 'fake', id, username: 'gunner', nickname: '총잡이' }).ok, false, '3 토큰 모양이 틀리면 로그인하지 않는다');
  eq(s1.signIn({ token: token(id), id, username: 'gunner', nickname: '총 잡이' }), { ok: false, reason: 'whitespace' }, '3 닉네임 규칙이 틀리면 로그인하지 않는다');
  ok(storage.map.size === 0 && seen.length === 0, '3 거절된 로그인은 저장 · 알림 없음');
  const res = s1.signIn({ token: token(id), id, username: 'Gunner', nickname: '총잡이' });
  eq([res.ok, res.user], [true, { id, username: 'gunner', nickname: '총잡이' }], '3 서버가 준 토큰 · ID · 아이디 · 닉네임으로 로그인 (아이디는 소문자)');
  const stored = JSON.parse(storage.map.get(SESSION_KEY));
  eq([stored.v, stored.token, stored.id, stored.username, stored.nickname, stored.loggedIn, 'password' in stored], [3, token(id), id, 'gunner', '총잡이', true, false], '3 localStorage 에 토큰 · 계정 정보 저장 (비밀번호는 저장하지 않는다)');

  const s2 = new UserSession({ storage });
  eq([s2.user, s2.token], [{ id, username: 'gunner', nickname: '총잡이' }, token(id)], '3 다시 접속하면 자동 로그인');
  eq([s1.setNickname('Ace_7').ok, s1.user.nickname, seen], [true, 'Ace_7', ['총잡이', 'Ace_7']], '3 닉네임 변경 → 구독자에게 바로 알림');
  eq([s1.setNickname('Ace_7').unchanged, seen.length], [true, 2], '3 같은 닉네임이면 알림 없음');
  s1.logout();
  eq([s1.user, s1.token, s1.lastUsername, s1.lastNickname, seen.at(-1)], [null, null, 'gunner', 'Ace_7', null], '3 로그아웃: 토큰을 지우고 아이디 · 닉네임은 다음 로그인 화면의 기본값으로');
  eq(new UserSession({ storage }).isLoggedIn, false, '3 로그아웃 뒤 다시 접속하면 로그인 화면부터');
  eq(s1.setNickname('정상닉'), { ok: false, reason: 'not_logged_in' }, '3 로그아웃 중에는 닉네임을 바꿀 수 없다');

  eq([s1.continueAsGuest().ok, s1.isGuest, s1.user, new UserSession({ storage }).isGuest], [true, true, null, true], '3 둘러보기(손님) → 다음 접속에도 손님으로 (로그인 화면 없이)');
  s1.signIn({ token: token(id), id, username: 'gunner', nickname: '총잡이' });
  eq([s1.isGuest, s1.isLoggedIn], [false, true], '3 손님이 로그인하면 손님 표시는 사라진다');

  const s3 = new UserSession({ storage });
  const heard = [];
  s3.subscribe((user) => heard.push(user?.nickname ?? null));
  storage.setItem(SESSION_KEY, JSON.stringify({ ...JSON.parse(storage.getItem(SESSION_KEY)), nickname: '다른탭' }));
  s3.reload();
  s3.reload();
  eq([s3.user.nickname, heard], ['다른탭', ['다른탭']], '3 다른 탭의 변경을 reload 로 한 번만 알린다');

  const legacyV1 = new UserSession({ storage: memoryStorage({ [SESSION_KEY]: JSON.stringify({ v: 1, id, nickname: '옛사람', loggedIn: true }) }) });
  const legacyV2 = new UserSession({ storage: memoryStorage({ [SESSION_KEY]: JSON.stringify({ v: 2, id, nickname: '핀사람', pin: '1234', loggedIn: true }) }) });
  eq([legacyV1.isLoggedIn, legacyV1.lastNickname, legacyV2.isLoggedIn, legacyV2.lastNickname], [false, '옛사람', false, '핀사람'], '3 예전(닉네임만 · PIN) 세션은 토큰이 없어 로그아웃 상태 — 닉네임은 기본값으로만');
  eq(new UserSession({ storage: memoryStorage({ [SESSION_KEY]: '{broken' }) }).user, null, '3 손상된 저장값 → 처음부터');
  eq(new UserSession({ storage: memoryStorage({ [SESSION_KEY]: JSON.stringify({ v: 3, token: token(id), id: 'nope', username: 'gunner', nickname: '총잡이', loggedIn: true }) }) }).user, null, '3 UUID 가 아닌 ID → 로그아웃 상태');
  const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const memoryOnly = new UserSession({ storage: throwing });
  eq(memoryOnly.signIn({ token: token(id), id, username: 'gunner', nickname: '비공개창' }).ok && memoryOnly.user.nickname, '비공개창', '3 저장소가 예외를 던져도 이번 방문 동안은 로그인 유지');
}

// ───────── 4. 첫 화면 판단 (sessionBoot.js) ─────────
{
  const code = readFileSync(new URL('../src/ui/sessionBoot.js', import.meta.url), 'utf8');
  const boot = (value, { throws = false } = {}) => {
    const classes = new Set();
    const localStorage = { getItem: (k) => { if (throws) throw new Error('denied'); return k === SESSION_KEY ? value : null; } };
    vm.runInNewContext(code, { window: { localStorage }, document: { documentElement: { classList: { add: (c) => classes.add(c) } } }, JSON });
    return classes.has('needs-login');
  };
  const id = randomUUID();
  const tok = `t1.${id}.1800000000.${'a'.repeat(43)}`;
  eq(boot(null), true, '4 로그인 기록 없음 → needs-login');
  eq(boot(JSON.stringify({ v: 3, token: tok, id, username: 'gunner', nickname: '총잡이', loggedIn: true })), false, '4 로그인 토큰 있음 → 바로 타이틀');
  eq(boot(JSON.stringify({ v: 3, token: null, guest: true, loggedIn: false })), false, '4 손님(둘러보기) → 바로 타이틀');
  eq(boot(JSON.stringify({ v: 3, token: null, id: null, username: 'gunner', nickname: '총잡이', loggedIn: false })), true, '4 로그아웃 상태 → needs-login');
  eq(boot(JSON.stringify({ v: 1, id, nickname: '총잡이', loggedIn: true })), true, '4 예전(토큰 없는) 세션 → needs-login (다시 로그인)');
  eq(boot('{broken'), true, '4 손상된 값 → needs-login');
  eq(boot(null, { throws: true }), true, '4 저장소 접근 불가 → needs-login');
}

// ───────── 5. 모드별 정산 (PlayerProfile) ─────────
{
  const store = (initial) => memoryStorage(initial === undefined ? {} : { [STORAGE_KEY]: JSON.stringify(initial) });
  const ranked = (p) => [p.wins, p.losses, p.streak, p.maxStreak, p.mmr];
  eq([CLIENT_MMR.start, CLIENT_MMR.win, CLIENT_MMR.loss], [SERVER_MMR.start, SERVER_MMR.win, SERVER_MMR.loss], '5 랭킹 MMR 규칙(+25 / −20 · 시작 1000)이 서버와 같다');

  // 예전(v4) 저장값: AI 대전과 섞여 쌓인 전적 · MMR → 연습 기록으로, 랭킹 기록은 처음부터
  const old = new PlayerProfile({ storage: store({ v: 4, brass: 500, wins: 12, losses: 5, streak: 3, maxStreak: 4, mmr: 1240, titles: ['newcomer', 'silver_gun'] }) });
  eq(ranked(old), [0, 0, 0, 0, 1000], '5 예전 저장값 → 랭킹 기록은 0승 0패 · MMR 1000 (서버 값으로 다시 맞춘다)');
  eq([old.practice.wins, old.practice.losses, old.practice.streak, old.practice.maxStreak], [12, 5, 3, 4], '5 예전 전적 · 연승은 AI 연습 기록으로 옮긴다');
  eq(['titles' in old.snapshot(), 'equippedTitle' in old.snapshot()], [false, false], '5 예전 저장값의 칭호 항목은 버린다 (오류 없이)');

  // AI 딜러 대전 = 연습: 랭킹 MMR · 전적 · 연승은 그대로
  const p = new PlayerProfile({ storage: store() });
  const before = ranked(p);
  const win = p.recordPractice(true);
  p.recordPractice(true);
  const loss = p.recordPractice(false);
  eq(ranked(p), before, '5 AI 딜러 대전은 랭킹 MMR · 전적 · 연승을 건드리지 않는다');
  eq([p.practice.wins, p.practice.losses, p.practice.maxStreak], [2, 1, 2], '5 AI 대전 승패는 연습 기록에만');
  eq([win.mode, win.ranked, 'mmrDelta' in win, 'tierChange' in win], ['practice', false, false, false], '5 연습 결과에는 MMR 증감 · 티어 변화가 없다');
  eq([win.total, loss.total, loss.canProtect], [REWARD.win + REWARD.streakStep, REWARD.loss, true], '5 탄피 보상 · 연습 연승 보너스 · 2연승 뒤 패배는 연승 보호 대상');
  p.restoreStreak(loss.prevStreak);
  eq([p.practice.streak, p.streak], [2, 0], '5 연승 보호는 연습 연승만 되돌린다');

  // 랭킹전: 서버 기록이 원본
  const r1 = p.recordRanked(true, { record: { wins: 1, losses: 0, streak: 1, maxStreak: 1, mmr: 1025 }, mmrDelta: 25 });
  eq([r1.mode, r1.mmrDelta, r1.mmr, ranked(p)], ['ranked', 25, 1025, [1, 0, 1, 1, 1025]], '5 랭킹전 승 → 서버 기록으로 MMR +25 · 1승 · 1연승');
  const r2 = p.recordRanked(false, { record: { wins: 1, losses: 1, streak: 0, maxStreak: 1, mmr: 1005 }, mmrDelta: -20 });
  eq([r2.mmrDelta, r2.canProtect, ranked(p)], [-20, false, [1, 1, 0, 1, 1005]], '5 랭킹전 패 → MMR −20 · 연승 0 (랭킹 연승은 광고로 되돌리지 않는다)');
  const r3 = p.recordRanked(true, {}); // game_over 를 못 받음 → 서버와 같은 규칙으로 미리
  eq([r3.mmrDelta, ranked(p)], [25, [2, 1, 1, 1, 1030]], '5 서버 기록을 못 받은 랭킹전 → 같은 규칙(+25)으로 미리 반영');
  eq([p.syncRanked({ wins: 2, losses: 1, streak: 1, maxStreak: 1, mmr: 1030 }), p.syncRanked({ wins: 2, losses: 1, streak: 1, maxStreak: 3, mmr: 1050 }), ranked(p)], [false, true, [2, 1, 1, 3, 1050]], '5 로비 접속 때 서버 기록으로 다시 맞춘다 (바뀐 때만 true)');
  eq(p.syncRanked({ wins: 'x' }), false, '5 모양이 틀린 서버 기록은 무시');
  const stale = new PlayerProfile({ storage: store() }); // 거울이 오래됨 (1000) — 서버는 이미 1290 → 1315
  eq(stale.recordRanked(true, { record: { wins: 9, losses: 3, streak: 2, maxStreak: 4, mmr: 1315 }, mmrDelta: 25 }).tierChange, 'up', '5 승급 판정은 서버 기준 직전 점수(1290 → 1315, 골드 진입)로');

  // 친선전: 탄피만
  const brass = p.brass;
  const f = p.recordFriendly(true);
  eq([f.mode, f.ranked, f.bonus, p.brass - brass, ranked(p), p.practice.wins], ['friendly', false, 0, REWARD.win, [2, 1, 1, 3, 1050], 2], '5 친선전은 기본 탄피만 — 랭킹 · 연습 기록 모두 그대로');
}

// ───────── 6. 계정 API (회원가입 · 로그인 · 닉네임 변경) ─────────
{
  const id = randomUUID();
  const tok = `t1.${id}.1800000000.${'b'.repeat(43)}`;
  const calls = [];
  const reply = (status, body) => async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return { status, ok: status < 300, json: async () => body }; };
  const okBody = { ok: true, token: tok, user_id: id, username: 'gunner', nickname: '총잡이', me: { wins: 0, losses: 0, mmr: 1000 } };

  // 아이디 · 비밀번호 규칙이 서버와 같다
  const userCases = ['gunner', 'Gunner_01', 'ab', 'abc', 'abcd', 'a'.repeat(16), 'a'.repeat(17), 'gun ner', '한글아이디', 'gun-ner', '  pad1  '];
  eq(userCases.map((u) => (validateUsername(u).ok ? validateUsername(u).username : null)), userCases.map((u) => serverUsername(u)), '6 아이디 규칙: 클라이언트 = 서버 (영문 소문자 · 숫자 · _ 4~16자, 소문자로 맞춤)');
  const passCases = ['12345', '123456', ' 6char', 'x'.repeat(64), 'x'.repeat(65), '비밀번호여섯자'];
  eq(passCases.map((p) => validatePassword(p).ok), passCases.map((p) => serverPassword(p) !== null), '6 비밀번호 규칙: 클라이언트 = 서버 (6~64자)');

  const fresh = new UserSession({ storage: memoryStorage() });
  const made = await signUp({ username: 'Gunner', password: 'secret-pass1', nickname: '총잡이' }, { session: fresh, base: 'http://srv', fetchImpl: reply(200, okBody) });
  eq([made.ok, fresh.user, fresh.token, calls.at(-1).url, calls.at(-1).body], [true, { id, username: 'gunner', nickname: '총잡이' }, tok, 'http://srv/api/signup', { username: 'gunner', password: 'secret-pass1', nickname: '총잡이' }], '6 회원가입 → 바로 로그인 · 토큰 저장');
  ok(!JSON.stringify(fresh).includes('secret-pass1') && !(fresh.token ?? '').includes('secret'), '6 비밀번호는 세션에 남지 않는다');
  const before = calls.length;
  const badInputs = [
    await signUp({ username: 'ab', password: 'secret-pass1', nickname: '총잡이' }, { session: fresh }),
    await signUp({ username: 'gunner', password: '123', nickname: '총잡이' }, { session: fresh }),
    await signUp({ username: 'gunner', password: 'secret-pass1', nickname: '총 잡이' }, { session: fresh }),
    await logIn({ username: 'gunner', password: '' }, { session: fresh }),
  ];
  eq([badInputs.map((r) => r.error), calls.length], [['INVALID_USERNAME', 'INVALID_PASSWORD', 'INVALID_NICKNAME', 'BAD_CREDENTIALS'], before], '6 형식이 틀리면 서버에 보내지도 않는다');

  const other = new UserSession({ storage: memoryStorage() });
  const taken = await signUp({ username: 'gunner', password: 'secret-pass1', nickname: '다른이름' }, { session: other, base: 'http://srv', fetchImpl: reply(409, { ok: false, error: 'USERNAME_TAKEN' }) });
  const nickTaken = await signUp({ username: 'gunner2', password: 'secret-pass1', nickname: '총잡이' }, { session: other, base: 'http://srv', fetchImpl: reply(409, { ok: false, error: 'NICKNAME_TAKEN' }) });
  eq([taken.message, nickTaken.message, other.isLoggedIn], ['이미 사용 중인 아이디예요.', '이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.', false], '6 중복 아이디 · 닉네임 안내 (로그인하지 않는다)');
  const wrong = await logIn({ username: 'gunner', password: 'nope-nope' }, { session: other, base: 'http://srv', fetchImpl: reply(401, { ok: false, error: 'BAD_CREDENTIALS' }) });
  const locked = await logIn({ username: 'gunner', password: 'nope-nope' }, { session: other, base: 'http://srv', fetchImpl: reply(429, { ok: false, error: 'LOGIN_LOCKED', retryAfterSec: 600 }) });
  eq([wrong.message, /10분 뒤/.test(locked.message)], ['아이디 또는 비밀번호가 맞지 않아요.', true], '6 틀린 비밀번호 · 잠금 안내');
  const back = await logIn({ username: 'gunner', password: 'secret-pass1' }, { session: other, base: 'http://srv', fetchImpl: reply(200, okBody) });
  eq([back.ok, other.userId, calls.at(-1).url], [true, id, 'http://srv/api/login'], '6 다른 기기에서 로그인 → 같은 계정(user_id)');
  const offline = await logIn({ username: 'gunner', password: 'secret-pass1' }, { session: new UserSession({ storage: memoryStorage() }), base: 'http://srv', fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  eq([offline.ok, offline.error], [false, 'OFFLINE'], '6 서버에 못 닿으면 OFFLINE (예외를 던지지 않는다)');

  const renamedOk = await changeNickname('바뀐이름', { session: fresh, base: 'http://srv', fetchImpl: reply(200, { ok: true, nickname: '바뀐이름' }) });
  eq([renamedOk.ok, fresh.user.nickname, calls.at(-1).url, calls.at(-1).body], [true, '바뀐이름', 'http://srv/api/rename', { token: tok, nickname: '바뀐이름' }], '6 닉네임 변경: 토큰과 함께 서버에서 바꾼 뒤 이 기기에도');
  const renamedNo = await changeNickname('남의이름', { session: fresh, base: 'http://srv', fetchImpl: reply(409, { ok: false, error: 'NICKNAME_TAKEN' }) });
  eq([renamedNo.ok, renamedNo.message, fresh.user.nickname], [false, '이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.', '바뀐이름'], '6 다른 계정의 닉네임으로는 바뀌지 않는다');
  const asked = [];
  globalThis.window = { dispatchEvent: (e) => asked.push(e.type) };
  const expired = await changeNickname('새닉네임', { session: fresh, base: 'http://srv', fetchImpl: reply(401, { ok: false, error: 'AUTH_REQUIRED' }) });
  delete globalThis.window;
  eq([expired.ok, fresh.isLoggedIn, asked], [false, false, ['lastchamber:need-login']], '6 토큰이 거절되면 로그아웃하고 로그인 화면을 연다');
  eq(serverBase({ LAST_CHAMBER_SERVER: 'https://x.example/', location: { protocol: 'https:', origin: 'https://y' } }), 'https://x.example', '6 서버 주소: LAST_CHAMBER_SERVER 우선');
}

// ───────── 7. 인게임 [항복] / [나가기] (화면 · 연결 — 동작은 tests/pvp-guard.test.mjs · server.test.mjs Phase 9 · 브라우저 확인) ─────────
{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/ui/app.js', import.meta.url), 'utf8');
  const ids = [...app.matchAll(/\$\('([a-z0-9-]+)'\)/g)].map((m) => m[1]);
  const missing = [...new Set(ids)].filter((id) => !html.includes(`id="${id}"`));
  eq(missing, [], '7 app.js 가 찾는 요소 id 가 index.html 에 모두 있다 (항복 버튼 · 확인 모달 포함)');
  ok(/id="btn-leave"[^>]*\bhidden\b/.test(html), '7 [항복]/[나가기] 버튼은 판이 아닐 때 숨김이 기본');
  ok(/<dialog[^>]*id="leave-modal"/.test(html) && /data-leave="cancel"/.test(html) && /data-leave="confirm"/.test(html), '7 확인 모달: 취소 · 확인 두 버튼');

  const fn = (name) => app.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}\\n`))?.[0] ?? '';
  const leaveAi = fn('leaveAiGame');
  ok(leaveAi.length > 200, '7 leaveAiGame 을 찾았다');
  ok(!/record|spendBrass|earn|settle/i.test(leaveAi.replace(/\/\/.*$/gm, '')), '7 AI 나가기는 전적 · MMR · 탄피를 기록하지 않는다 (정산 함수를 부르지 않음)');
  ok(/\+\+gameId/.test(leaveAi) && /stopTimer\(\)/.test(leaveAi), '7 AI 나가기는 진행 중인 연출 · 타이머를 끊는다');
  const confirm = fn('confirmLeave');
  ok(/pvpSurrender\(\)/.test(confirm) && !/profile\./.test(confirm), '7 온라인 항복은 서버에 요청만 한다 — 클라이언트가 전적 · MMR 을 직접 바꾸지 않는다');
  ok(/if \(!online\)[\s\S]*leaveAiGame\(\)/.test(confirm), '7 AI 연습이면 서버 없이 바로 나간다');
  ok(/recordedGame !== token/.test(app) && /pvpSettle\(won\)/.test(app), '7 온라인 결과 정산은 기존 endGame 한 곳 (판당 한 번)');
}

// ───────── 8. 소리 출력 지점 감사 · 호출 가드 ─────────
{
  const root = new URL('../', import.meta.url);
  const walk = (dir) => readdirSync(new URL(dir, root)).flatMap((name) => {
    const rel = `${dir}${name}`;
    return statSync(new URL(rel, root)).isDirectory() ? walk(`${rel}/`) : [rel];
  });
  const files = [...walk('src/'), ...walk('server/'), ...walk('scripts/'), 'index.html', 'style.css'].filter((f) => /\.(js|mjs|html|css)$/.test(f));
  const text = (f) => readFileSync(new URL(f, root), 'utf8');
  const hits = (re) => files.filter((f) => re.test(text(f)));
  // 화면 모듈(app.js 등)은 여기서 import 하지 않으므로 문법 오류를 따로 본다 — 함수 이름이 겹치는 것만으로도 화면 전체가 멈춘다
  eq(files.filter((f) => /.m?js$/.test(f) && spawnSync(process.execPath, ['--check', fileURLToPath(new URL(f, root))]).status !== 0), [], '8 모든 스크립트가 문법 검사를 통과한다');
  eq(hits(/createOscillator|createBufferSource|new (?:window\.)?AudioContext|webkitAudioContext/), ['src/ui/soundEngine.js'], '8 Web Audio 를 쓰는 파일은 soundEngine.js 한 곳뿐');
  eq(hits(/new Audio\(|<audio\b|HTMLAudioElement|speechSynthesis|SpeechSynthesisUtterance/), [], '8 <audio> · new Audio · 음성 합성은 쓰지 않는다');
  eq(hits(/\x07|\\x07|\\u0007|\\a['"`]|\bbeep\b/i), [], '8 시스템 벨(\\x07) · beep 출력은 코드 어디에도 없다 (서버 포함)');
  eq(hits(/\bnew Notification\(|navigator\.mediaSession/), [], '8 알림음 · 미디어 세션(백그라운드 재생)은 쓰지 않는다');

  const app = text('src/ui/app.js');
  ok(/new SoundEngine\(\{[^}]*inGame: false/.test(app), '8 앱은 소리 엔진을 인게임 잠금을 잠근 채 만든다');
  ok(/function startGame\([\s\S]*?sound\.setInGame\(true\)[\s\S]*?sound\.startAmbient\(\)/.test(app), '8 판이 시작될 때 잠금을 열고 나서 배경음을 켠다');
  ok(/async function endGame\([\s\S]{0,1800}?sound\.setInGame\(false\)/.test(app), '8 결과 화면에서 잠금을 다시 닫는다');
  ok(/setInGame\(false\)/.test(app.match(/function leaveAiGame\([^)]*\) \{[\s\S]*?\n\}\n/)?.[0] ?? ''), '8 AI 나가기에서도 잠금을 다시 닫는다');
  ok(/const gameSoundOk = \(token = gameId\) => onGameScreen\(token\) && documentFocused\(\)/.test(app) && /const gameSfx = \(play, token = gameId\) => \{[^\n]*\n\s*if \(!gameSoundOk\(token\)\) return;/.test(app), '8 게임 효과음 가드: 같은 판의 게임 화면 + 창 포커스');
  ok(/if \(documentFocused\(\)\) \{[\s\S]{0,80}sound\.playGunshot\(\{ double: result\.damage > 1, skin: shownGun\(\), kill: Boolean\(kill\) \}\)/.test(app) && /sound\.playBlank\(\)/.test(app), '8 총성도 포커스가 있을 때만');
  ok(!/setTimeout\(\(\) => \(kind === 'item' \? sound\./.test(app) && /setTimeout\(\(\) => gameSfx\(/.test(app), '8 예약한 도발 효과음도 울리는 시점에 다시 가드 (판이 끝난 뒤에 새지 않는다)');
  // 게임 전용 소리 호출은 가드(gameSfx · onGameScreen · gameSoundOk) 안에서만 — 직접 호출 줄 수를 고정해 새 호출이 가드 없이 늘어나는 것을 잡는다
  const direct = app.split('\n').filter((l) => /sound\.(playGunshot|playDamage|playHeartbeat)\(/.test(l) && !/gameSfx\(/.test(l)).length;
  eq(direct, 2, '8 가드 없이 직접 부르는 게임 전용 소리는 총성 · 피격 두 줄뿐 (둘 다 onGameScreen + 포커스 블록 안)');
}

// ───────── 9. 5초 가입 · 첫 판 가이드 · 초대 링크 · 서버 깨우기 ─────────
{
  const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m }; };

  // 초대 링크 (invite.js)
  eq([parseInviteCode('?room=a7k9'), parseInviteCode('?x=1&room=Q2WE'), parseInviteCode('?room=A7K0'), parseInviteCode('?room=ABC'), parseInviteCode('?room=<script>'), parseInviteCode(undefined), parseInviteCode('')],
    ['A7K9', 'Q2WE', null, null, null, null, null], '9 ?room= 코드: 소문자는 대문자로 · 모양이 틀리면(0 · 짧음 · 태그) 무시');
  eq([buildInviteLink('a7k9', 'https://last-chamber-aaz9.onrender.com'), buildInviteLink('A7K9', 'https://x.example/'), buildInviteLink('zzzz0', 'https://x.example'), buildInviteLink(undefined, 'https://x.example')],
    ['https://last-chamber-aaz9.onrender.com/?room=A7K9', 'https://x.example/?room=A7K9', '', ''], '9 초대 링크 = <서버 주소>/?room=코드 (끝의 / 중복 없음 · 잘못된 코드는 빈 값)');
  {
    const st = store();
    eq([INVITE_KEY, rememberInvite('A7K9', st), st.getItem(INVITE_KEY), peekInvite(st)], ['pending_invite_room', true, 'A7K9', 'A7K9'], "9 초대 코드는 'pending_invite_room' 에 보관");
    clearInvite(st);
    eq([peekInvite(st), rememberInvite('bad', st)], [null, false], '9 쓴 뒤에는 지운다 · 잘못된 코드는 보관하지 않는다');
    st.setItem(INVITE_KEY, '<script>');
    eq(peekInvite(st), null, '9 깨진 저장값은 무시');
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    eq([rememberInvite('A7K9', broken), peekInvite(broken)], [true, 'A7K9'], '9 저장소를 못 쓰는 환경에서도 이 페이지 안에서는 기억한다');
    clearInvite(broken);
    eq(peekInvite(broken), null, '9 지우면 기억에서도 지운다');
  }
  {
    const st = store();
    const replaced = [];
    const win = { location: { search: '?room=%20q2we%20&ref=kakao', href: 'https://h.example/play?room=q2we&ref=kakao#top' }, history: { state: null, replaceState: (...args) => replaced.push(args[2]) } };
    eq([captureInvite({ win, storage: st }), st.getItem(INVITE_KEY), replaced], ['Q2WE', 'Q2WE', []], '9 링크로 들어오면 곧바로 대문자 · 트림해 보관 (주소의 ?room= 은 결과가 정해질 때까지 남긴다)');
    eq(captureInvite({ win: { location: { search: '', href: 'https://h.example/' }, history: {} }, storage: st }), 'Q2WE', '9 주소에 코드가 없어도 보관 중인 코드는 로그인이 끝날 때까지 남는다');
    cleanInviteUrl(win);
    eq(replaced, ['/play?ref=kakao#top'], '9 초대를 마치면 주소창에서 room 만 지운다 (history.replaceState)');
  }

  // 서버 깨우기 재시도 (wake.js)
  {
    let t = 0;
    const clock = { now: () => t, sleep: async (ms) => { t += ms; } };
    const slows = [];
    let tries = 0;
    const got = await retryUntil(async (i) => { tries += 1; if (i < 3) throw new Error('CONNECT_FAILED'); return 'connected'; }, { ...clock, deadlineMs: 100_000, gapMs: 2000, slowMs: 4000, onSlow: () => slows.push(t) });
    eq([got, tries, slows], ['connected', 4, [4000]], '9 서버가 깨어날 때까지 다시 시도하고, 4초가 지나면 "깨우는 중" 안내를 한 번만');
    t = 0;
    tries = 0;
    let last = null;
    try {
      await retryUntil(async () => { tries += 1; throw new Error('CONNECT_FAILED'); }, { ...clock, deadlineMs: 10_000, gapMs: 2000 });
    } catch (err) { last = err.message; }
    eq([last, tries], ['CONNECT_FAILED', 5], '9 마감(10초)이 지나면 마지막 오류로 포기 — 마감을 넘겨 시도하지 않는다');
    tries = 0;
    let cancelled = null;
    try {
      await retryUntil(async () => { tries += 1; throw new Error('CANCELLED'); }, { ...clock });
    } catch (err) { cancelled = err.message; }
    eq([cancelled, tries], ['CANCELLED', 1], '9 취소(로비를 닫음)는 다시 시도하지 않는다');
    tries = 0;
    let stopped = false;
    try {
      await retryUntil(async () => { tries += 1; throw new Error('CONNECT_FAILED'); }, { ...clock, shouldStop: () => tries >= 2 });
    } catch { stopped = true; }
    eq([stopped, tries], [true, 2], '9 shouldStop 이 참이 되면 바로 멈춘다');
    const live = [];
    const late = await retryUntil(() => new Promise((resolve) => { setTimeout(() => resolve('late'), 80); }), { slowMs: 20, onSlow: () => live.push('slow') });
    eq([late, live], ['late', ['slow']], '9 시도 하나가 오래 걸려도(30초씩 걸리는 콜드스타트) 실패를 기다리지 않고 안내가 바로 뜬다');
  }

  // 첫 판 가이드 (guide.js)
  {
    const st = store();
    const g = new GuideState({ storage: st });
    eq([g.shouldShowRuleCard, g.shouldCoach({ online: false }), g.shouldCoach({ online: true })], [true, true, false], '9 처음: 3줄 룰 카드 · 코치마크 대상 (온라인 판은 코치마크 없음)');
    g.markRuleCard();
    const g2 = new GuideState({ storage: st });
    eq([g2.shouldShowRuleCard, g2.shouldCoach()], [false, false], '9 튜토리얼은 하나만: 룰 팝업을 본 사람에게 코치마크를 또 띄우지 않는다');
    g2.markCoachDone();
    const g3 = new GuideState({ storage: st });
    eq([g3.shouldShowRuleCard, g3.shouldCoach(), JSON.parse(st.getItem(GUIDE_KEY))], [false, false, { ruleCard: true, coach: true }], '9 코치마크를 마치면 2번째 판부터 모두 생략');
    const veteran = new GuideState({ storage: store(), hadPlayed: true });
    eq([veteran.shouldShowRuleCard, veteran.shouldCoach()], [false, false], '9 이미 게임을 해 본 유저에게는 뜨지 않는다');
    const bad = store();
    bad.setItem(GUIDE_KEY, '{"ruleCard":"예"}');
    eq(new GuideState({ storage: bad }).shouldCoach(), true, '9 깨진 기록은 처음부터');
    const blocked = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    const gb = new GuideState({ storage: blocked });
    gb.markRuleCard();
    gb.markCoachDone();
    eq(gb.shouldCoach(), false, '9 저장소가 막혀도 던지지 않는다 (이번 접속 안에서는 기억)');
    eq([GUIDED_TURN_MS > 20_000, RULE_LINES.length, COACH_STEPS.map((s) => s.target)], [true, 5, ['shells', 'trigger-panel', 'player-items', 'player-hp']], '9 첫 판 턴 제한은 보통(20초)보다 길다 · 룰 5줄 · 코치마크 4단계(잔탄 · 격발 · 아이템 · 체력)');
  }

  // 닉네임 직접 입력 가입 · 중복 확인 (accountApi.signUp · checkNickname)
  {
    const sent = [];
    const reply = (body, status = 200) => async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return { ok: status < 400, status, json: async () => body }; };
    const account = { ok: true, token: `t1.00000000-0000-4000-8000-000000000000.1800000000.${'c'.repeat(43)}`, user_id: '00000000-0000-4000-8000-000000000000', username: 'quick5', nickname: '직접정함', me: null };
    const session = new UserSession({ storage: store() });
    const res = await signUp({ username: 'quick5', password: 'secret12', nickname: ' 직접정함 ' }, { session, base: 'http://srv', fetchImpl: reply(account) });
    eq([res.ok, sent[0].body, res.user?.nickname, session.isLoggedIn], [true, { username: 'quick5', password: 'secret12', nickname: '직접정함' }, '직접정함', true], '9 직접 정한 닉네임을 보내고, 가입 즉시 로그인 상태');
    const before = sent.length;
    const refused = [];
    for (const nickname of [undefined, '', 'a', 'Ace_7', '시발']) refused.push(await signUp({ username: 'quick7', password: 'secret12', nickname }, { session: new UserSession({ storage: store() }), base: 'http://srv', fetchImpl: reply(account) }));
    eq([refused.map((r) => r.error), sent.length], [Array(5).fill('INVALID_NICKNAME'), before], '9 닉네임이 없거나 규칙에 안 맞으면 요청 전에 거절');
    eq([refused[2].message, refused[3].message], ['2~10자의 한글, 영문, 숫자만 사용할 수 있습니다.', '2~10자의 한글, 영문, 숫자만 사용할 수 있습니다.'], '9 형식 오류 안내문');

    const free = await checkNickname('새이름', { base: 'http://srv', fetchImpl: reply({ ok: true, nickname: '새이름', available: true }) });
    eq([free.ok, free.available, sent.at(-1).url, sent.at(-1).body], [true, true, 'http://srv/api/nickname', { nickname: '새이름' }], '9 중복 확인: POST /api/nickname');
    eq((await checkNickname('남의이름', { base: 'http://srv', fetchImpl: reply({ ok: true, available: false }) })).available, false, '9 중복 확인: 이미 있으면 available false');
    const asked = sent.length;
    const local = await checkNickname('a b', { base: 'http://srv', fetchImpl: reply({ ok: true, available: true }) });
    eq([local.ok, local.error, sent.length], [false, 'INVALID_NICKNAME', asked], '9 중복 확인: 형식이 틀리면 서버에 묻지 않는다');
    const down = await checkNickname('새이름', { base: 'http://srv', fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
    const flood = await checkNickname('새이름', { base: 'http://srv', fetchImpl: reply({ ok: false, error: 'RATE_LIMITED' }, 429) });
    eq([down.ok, down.error, flood.ok, flood.error], [false, 'OFFLINE', false, 'RATE_LIMITED'], '9 중복 확인: 연결 실패 · 요청 과다는 오류로 (사용 가능으로 치지 않는다)');

    // 예전 규칙(_ . - ·)으로 만든 계정은 그대로 로그인 · 저장되고, 같은 이름 저장은 오류가 아니다
    const oldSession = new UserSession({ storage: store() });
    const old = await logIn({ username: 'quick5', password: 'secret12' }, { session: oldSession, base: 'http://srv', fetchImpl: reply({ ...account, nickname: 'Old_Ace' }) });
    const same = await changeNickname('Old_Ace', { session: oldSession, base: 'http://srv', fetchImpl: reply({ ok: false, error: 'SERVER_ERROR' }, 500) });
    eq([old.ok, oldSession.user?.nickname, oldSession.isLoggedIn, same.ok, same.unchanged], [true, 'Old_Ace', true, true, true], '9 예전 닉네임 계정: 로그인 유지 · 그대로 저장해도 통과');
  }

  // 화면 연결 (정적 점검)
  {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const gateHtml = html.slice(html.indexOf('id="login-modal"'), html.indexOf('id="account-modal"'));
    ok(/id="tab-signup"[^>]*aria-selected="true"/.test(gateHtml) && /id="tab-login"[^>]*aria-selected="false"/.test(gateHtml) && /id="login-form"[^>]*data-mode="signup"/.test(gateHtml), '9 처음 열리는 탭은 회원가입');
    ok(!/id="login-pass2"/.test(gateHtml) && /id="login-nick"[^>]*maxlength="10"/.test(gateHtml) && /id="login-nick-state"[^>]*aria-live="polite"/.test(gateHtml) && gateHtml.indexOf('id="login-pass"') < gateHtml.indexOf('id="login-nick"'), '9 가입 입력칸: 아이디 · 비밀번호 · 닉네임 + 확인 결과 줄');
    const gateCss = readFileSync(new URL('../src/ui/loginGate.css', import.meta.url), 'utf8');
    ok(/\.login-form\[data-mode="login"\] \.login-nick \{ display: none; \}/.test(gateCss) && /\.login-nick-state\.is-ok/.test(gateCss) && /\.login-nick-state\.is-bad/.test(gateCss) && /\.login-submit:disabled/.test(gateCss), '9 닉네임 칸은 회원가입에서만 · 초록/빨강 결과 · 비활성 버튼 모양');
    ok(/id="login-eye"[^>]*aria-pressed="false"/.test(gateHtml) && /id="login-eye-icon"/.test(gateHtml) && /id="i-eye"/.test(html) && /id="i-eye-off"/.test(html), '9 비밀번호 보기 / 숨기기 눈 아이콘 토글');
    ok(/id="login-guest"[^>]*>[^<]*AI 맛보기/.test(gateHtml), '9 하단 버튼은 "로그인 없이 AI 맛보기"');
    ok(/id="trigger-panel"/.test(html) && /<dialog[^>]*id="rules-pop"/.test(html) && !html.includes('id="first-rules"') && /<dialog[^>]*id="coach"/.test(html), '9 룰 팝업 · 코치마크 요소와 짚을 대상(#trigger-panel)이 있다');
    for (const step of COACH_STEPS) ok(html.includes(`id="${step.target}"`), `9 코치마크 대상 #${step.target} 가 index.html 에 있다`);
    const lobby = readFileSync(new URL('../src/ui/multiplayer.js', import.meta.url), 'utf8');
    ok(/CONNECT_TIMEOUT_MS = 30_000/.test(lobby) && /retryUntil\(/.test(lobby) && /서버를 깨우는 중입니다/.test(lobby), '9 소켓 연결 제한 30초 · 재시도 · "서버를 깨우는 중입니다" 안내');
    ok(/case 'copy-invite'/.test(lobby) && /buildInviteLink\(/.test(lobby) && /data-act="copy-invite"/.test(lobby), '9 친선방에 [초대 링크 복사]');
    ok(/lastchamber:signed-in/.test(lobby) && /function joinInvite\(\)[\s\S]*?!loggedIn\(\)[\s\S]*?attemptInvite\(code\)/.test(lobby) && /await ensureSocket\(\)[\s\S]*?s\.connected[\s\S]*?s\.once\('connect'[\s\S]*?request\('join_private_room'/.test(lobby), '9 로그인 + 소켓 연결이 모두 된 뒤에 보관한 코드로 비밀방 자동 입장');
    ok(lobby.includes('초대 방(코드: $' + '{code})에 입장하는 중...') &&lobby.includes('이미 종료되었거나 존재하지 않는 초대 방입니다.') && /function finishInvite\(\)[\s\S]*?clearInvite\(\);\s*cleanInviteUrl\(\)/.test(lobby), '9 입장 중 표시 · 없는 방 안내 · 마치면 코드와 ?room= 정리');
    ok(!/addEventListener\(\s*'(blur|focus|visibilitychange|beforeunload|pageshow|freeze)'/.test(lobby) && !lobby.includes('lastchamber:halt'), '9 로비는 blur · visibility · focus · beforeunload 에 아무것도 하지 않는다');
    ok(lobby.includes("window.addEventListener('pagehide', (e) => { if (!e.persisted) leavePage(); });") && /request\('resume_room'/.test(lobby) && /res\.hostedRoom/.test(lobby) && /userSession\.isGuest\)[\s\S]{0,80}lastchamber:need-login/.test(lobby), '9 실제 종료에만 정리 · 재연결 · 기존 방 복구는 resume_room · 손님은 로그인 화면으로');
    const gate = readFileSync(new URL('../src/ui/loginGate.js', import.meta.url), 'utf8');
    ok(/lastchamber:signed-in/.test(gate) && /signUp\(\{ username: gate\.user\.value, password: gate\.pass\.value, nickname: gate\.nick\.value \}\)/.test(gate), '9 가입은 닉네임까지 보내고, 성공하면 signed-in 이벤트를 낸다');
    ok(/NICK_CHECK_DELAY_MS = 400/.test(gate) && /gate\.submit\.disabled = gateBusy \|\| \(mode === 'signup' && nick\.state !== 'ok'\)/.test(gate) && /seq !== nick\.seq/.test(gate), '9 400ms 뒤 중복 확인 · 통과해야 [회원가입] · 늦은 응답은 무시');
    // 처음 온 사람: 가입 칸 대신 [바로 해 보기] → 손님으로 곧바로 AI 판
    ok(/id="login-try"[\s\S]*?바로 해 보기[\s\S]*?id="login-more"[^>]*>로그인 · 회원가입/.test(gateHtml) && gateHtml.indexOf('id="login-try"') < gateHtml.indexOf('id="login-form"'), '9 첫 화면: [바로 해 보기] 가 먼저, 그 아래 [로그인 · 회원가입]');
    ok(/\.login-gate:not\(\[data-view="form"\]\) :is\([^)]*\.login-form[^)]*\) \{ display: none; \}/.test(gateCss) && /\.login-gate:not\(\[data-view="intro"\]\) \.login-intro \{ display: none; \}/.test(gateCss), '9 intro 에서는 가입 칸을, form 에서는 [바로 해 보기]를 감춘다');
    ok(gate.includes("const isFirstVisit = (message) => !message && !userSession.lastUsername && !userSession.isGuest && !captureInvite();"), '9 로그인한 적 · 손님 · 초대 링크 · 안내 문구가 있으면 가입 칸부터');
    ok(/function onTry\(\) \{\s*userSession\.continueAsGuest\(\);[^\n]*\n\s*window\.dispatchEvent\(new CustomEvent\('lastchamber:play-solo'\)\);/.test(gate) && lobby.includes("window.addEventListener('lastchamber:play-solo', () => startSolo());"), '9 [바로 해 보기] → 손님 → 로비 없이 AI 판');
    const shop = readFileSync(new URL('../src/ui/monetization.js', import.meta.url), 'utf8');
    ok(shop.includes('starterBtn.hidden = !canBuy() || profile.starterPurchased;') && shop.includes('vipBtn.hidden = !canBuy() || profile.hasNoAdsPass;') && !shop.includes("'준비 중'"), '9 결제를 쓸 수 없으면 스타터 팩 · VIP 패스 버튼을 숨긴다');
    const app = readFileSync(new URL('../src/ui/app.js', import.meta.url), 'utf8');
    ok(/const turnLimit = \(\) => \(online \? TURN_MS : guidedGame \? GUIDED_TURN_MS : TURN_MS\)/.test(app) && /el\.coach\.open/.test(app), '9 첫 AI 판만 턴 제한이 길고, 코치마크가 열려 있는 동안 시간이 멈춘다 (온라인은 서버의 20초 그대로)');
    ok(/el\.btnStart\.addEventListener\('click', \(\) => startGame\(\)\);/.test(app) && /function rulesFirst\(next = \(\) => \{\}\) \{\s*if \(!guide\.shouldShowRuleCard \|\| !el\.rulesPop\) \{\s*next\(\);/.test(app), '9 AI 판은 룰 팝업 없이 바로 시작 (첫 턴의 코치마크 하나) · 팝업 함수는 본 사람을 곧바로 통과');
    ok(!/refreshWallet\(\);\s*rulesFirst\(\);/.test(lobby) && /function run\(action\) \{\s*if \(busy \|\| needLogin\(\)\) return;[\s\S]{0,60}?rulesFirst\(\(\) => \{ if \(opened === session\) connectAndRun\(action\); \}\);/.test(lobby) && /rulesFirst\(\(\) => \{[\s\S]{0,200}?attemptInvite\(code\);/.test(lobby), '9 룰 팝업은 처음 온라인에 들어가기 직전에만 (매칭 · 방 · 초대) — 로비를 여는 것만으로는 뜨지 않는다');
    ok(/guide\.shouldCoach\(\{ online \}\) && !coaching/.test(app) && /guide\.markCoachDone\(\)/.test(app) && /guide\.markRuleCard\(\)/.test(app), '9 코치마크는 첫 AI 판 내 첫 턴에 한 번 · 끝(건너뛰기 포함)이면 기록');
  }
}

// ───────── 10. 서버 지갑 거울 · 무효/서버 보상 · 로비 · 모바일 터치 ─────────
{
  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m }; };
  const newProfile = (data) => { const st = mem(); if (data) st.setItem(STORAGE_KEY, JSON.stringify(data)); return { st, p: new PlayerProfile({ storage: st }) }; };
  const walletOf = (over = {}) => ({
    brass: 1234, owned: { gun: ['steel', 'gold', 'blood_gold'], table: ['obsidian', 'silver_roulette'] }, equipped: { gun: 'blood_gold', table: 'silver_roulette' },
    flames: ['blue_flame'], equippedFlame: 'blue_flame', taunts: ['knock'], equippedTaunt: 'knock', chest: { pity: 2, opened: 4 },
    hasNoAdsPass: false, starterPurchased: false, streakShields: 0, ...over,
  });

  // PlayerProfile.adoptWallet — 서버 지갑으로 거울을 맞춘다 (이 기기에서 고친 값은 되돌아간다)
  {
    const { p } = newProfile({ v: 5, brass: 99_999_999, owned: { gun: ['steel', 'gold', 'cyber', 'crimson'], table: ['obsidian', 'emerald', 'lab', 'velvet'] }, equipped: { gun: 'cyber', table: 'velvet' }, starterPurchased: true, hasNoAdsPass: true, streakShields: 50, practice: { wins: 4, losses: 1, streak: 4, maxStreak: 4 } });
    eq([p.brass, p.owns('gun', 'cyber'), p.hasNoAdsPass, p.starterPurchased], [99_999_999, true, true, true], '10 (조작된 기기: 탄피 · 스킨 · VIP · 스타터가 전부 있다)');
    eq(p.adoptWallet(walletOf()), true, '10 서버 지갑을 받으면 바뀐 것이 있다');
    eq([p.brass, p.owns('gun', 'cyber'), p.owns('gun', 'crimson'), p.owns('table', 'velvet'), p.equippedId('gun'), p.equippedId('table')], [1234, false, false, false, 'blood_gold', 'silver_roulette'], '10 탄피 · 보유 · 장착이 서버 값으로 되돌아간다 (조작한 cyber · crimson · velvet 은 사라짐)');
    eq([p.hasNoAdsPass, p.starterPurchased, p.streakShields, p.owns('gun', 'silver_vampire')], [false, false, 0, false], '10 결제 권한(VIP · 스타터 · 보호권)도 서버 값 — 이 기기에서 켜도 되돌아간다');
    eq([p.flames, p.equippedFlame, p.taunts, p.equippedTaunt, p.chestPity, p.chestOpened], [['blue_flame'], 'blue_flame', ['knock'], 'knock', 2, 4], '10 화염 · 도발 · 상자 기록도 서버 값 (출석 보상 화염 포함)');
    eq([p.practice.wins, p.practice.maxStreak], [4, 4], '10 AI 연습 기록(이 기기 것)은 그대로');
    eq(p.adoptWallet(walletOf()), false, '10 같은 값을 다시 받으면 바뀐 것 없음');
    eq(p.adoptWallet(null), false, '10 잘못된 값은 무시');
    p.adoptWallet(walletOf({ owned: { gun: ['steel', 'nope_skin'], table: ['obsidian'] }, equipped: { gun: 'nope_skin', table: 'obsidian' }, brass: -50 }));
    eq([p.owns('gun', 'nope_skin'), p.equippedId('gun'), p.brass >= 0], [false, 'steel', true], '10 카탈로그에 없는 스킨 · 음수 탄피는 걸러진다');
  }

  // 무효 판 · 서버가 정한 보상
  {
    const { p } = newProfile(null);
    const v = p.recordVoided(true, { ranked: true, reason: 'EARLY_END' });
    eq([v.voided, v.total, v.mmrDelta, v.mode, v.tierChange, p.wins, p.mmr, p.brass], ['EARLY_END', 0, 0, 'ranked', null, 0, 1000, 300], '10 무효 판: 보상 0 · MMR 변동 0 · 전적 그대로');
    eq(p.recordVoided(false, { ranked: false, reason: 'PAIR_LIMIT' }).mode, 'friendly', '10 친선 무효 판은 friendly');
    const win = p.recordRanked(true, { record: { wins: 1, losses: 0, mmr: 1025, streak: 1, maxStreak: 1 }, mmrDelta: 25, reward: 180 });
    eq([win.base, win.bonus, win.total, p.brass], [150, 30, 180, 480], '10 서버가 정한 보상 180 = 기본 150 + 연승 보너스 30');
    const lose = p.recordRanked(false, { record: { wins: 1, losses: 1, mmr: 1005, streak: 0, maxStreak: 1 }, mmrDelta: -20, reward: 40 });
    eq([lose.base, lose.bonus, lose.total], [40, 0, 40], '10 패배 보상 40');
    eq([p.recordFriendly(true, { reward: 150 }).total, p.recordFriendly(false, { reward: 40 }).total], [150, 40], '10 친선전 서버 보상');
    eq(p.recordRanked(true, { brass: 360, reward: 999 }).total, 360, '10 판돈 테이블은 서버 상금(brass)이 먼저');
  }

  // WalletClient — 로그인한 계정은 서버가, 손님은 이 기기가
  {
    const calls = [];
    const server = { brass: 1500, owned: { gun: ['steel', 'gold'], table: ['obsidian'] } };
    const fakeCall = async (action, args) => {
      calls.push([action, args]);
      if (action === 'buy') return { ok: true, result: { ok: true, brass: 1000 }, wallet: walletOf({ brass: 1000 }), state: { today: '2026-11-10', attendance: { days: 0, claimedToday: false, todayDay: 1, rewards: [] }, emergency: { eligible: false }, practice: { left: 5 } } };
      if (action === 'chest') return { ok: true, result: { ok: true, item: { id: 'plasma' }, duplicate: false, payback: 0, pity: 1, brass: 700, opened: 1 }, wallet: walletOf({ brass: 700 }) };
      if (action === 'checkin') return { ok: true, result: { ok: true, day: 1, reward: { brass: 100, item: null, duplicate: false } }, wallet: walletOf({ brass: 1334 }) };
      if (action === 'practice') return { ok: true, result: { ok: true, granted: 150, limited: false, left: 4 }, wallet: walletOf({ brass: 1384 }) };
      if (action === 'get') return { ok: true, result: { ok: true }, wallet: walletOf(), state: { today: '2026-11-10', attendance: { days: 3, claimedToday: true, todayDay: 3, rewards: [] }, emergency: { eligible: false }, practice: { left: 5 } } };
      return { ok: false, error: 'BAD_REQUEST' };
    };
    void server;
    const session = (loggedIn) => ({ isLoggedIn: loggedIn });

    const { p } = newProfile({ v: 5, brass: 77_777 });
    const events = [];
    globalThis.document = { dispatchEvent: (e) => events.push(e.type) };
    const w = new WalletClient({ profile: p, session: session(true), call: fakeCall });
    eq([w.remote, w.state], [true, null], '10 로그인했으면 서버 지갑을 쓴다 (처음엔 상태 없음)');
    const sync = await w.sync();
    eq([sync.ok, sync.changed, p.brass, w.state.attendance.days], [true, true, 1234, 3], '10 sync: 서버 값으로 거울을 맞춘다 (조작한 77,777 → 1,234) · 출석 상태 보관');
    const bought = await w.buyWithBrass('gun', 'gold');
    eq([bought, calls.at(-1), p.brass], [{ ok: true, brass: 1000 }, ['buy', { kind: 'gun', id: 'gold' }], 1000], '10 구매는 서버에 요청 — 결과는 PlayerProfile 과 같은 모양, 거울은 서버 값');
    const chest = await w.openChest();
    eq([chest.ok, chest.item.id, chest.item.name, chest.item.type, p.brass], [true, 'plasma', '고압 플라즈마', 'flame', 700], '10 상자: 서버가 id 만 보내면 이 기기의 카탈로그 항목으로 복원');
    eq((await w.checkIn()).day, 1, '10 출석 체크는 서버 호출');
    eq(await w.practice(true), { ok: true, granted: 150, limited: false, left: 4 }, '10 AI 연습 보상은 서버가 정한 값');
    eq(events.includes('lastchamber:wallet-changed'), true, '10 지갑이 바뀌면 wallet-changed 를 낸다 (화면이 다시 그려진다)');

    const before = calls.length;
    const off = new WalletClient({ profile: p, session: session(true), call: async () => ({ ok: false, error: 'OFFLINE', message: 'x' }) });
    const down = await off.buyWithBrass('gun', 'gold');
    eq([down.ok, down.reason, p.brass, calls.length], [false, 'offline', 1384, before], '10 서버에 닿지 못하면 offline — 탄피 · 보유는 바꾸지 않는다 (기기가 대신 사 주지 않는다)');

    const { p: legacyProfile } = newProfile({ v: 5, brass: 5000 });
    const legacy = new WalletClient({ profile: legacyProfile, session: session(true), call: async () => ({ ok: false, error: 'WALLET_SETUP_REQUIRED' }) });
    const r = await legacy.buyWithBrass('gun', 'gold');
    eq([r.ok, legacyProfile.owns('gun', 'gold'), legacyProfile.brass, legacy.remote], [true, true, 4500, false], '10 서버에 지갑 컬럼이 아직 없으면(WALLET_SETUP_REQUIRED) 이번 접속은 예전 방식 — 게임이 멈추지 않는다');

    // 서버에 SQL 이 적용되기 전에 로그인한 접속 → 이후 동기화에서 서버 지갑으로 넘어온다 (새로고침 불필요)
    {
      let ready = false;
      const { p: lateProfile } = newProfile({ v: 5, brass: 5000 });
      const late = new WalletClient({ profile: lateProfile, session: session(true), call: async (a, g) => (ready ? fakeCall(a, g) : { ok: false, error: 'WALLET_SETUP_REQUIRED' }) });
      const first = await late.sync();
      eq([first.ok, first.error, late.remote, late.state], [false, 'WALLET_SETUP_REQUIRED', false, null], '10 지갑 컬럼이 없을 때의 동기화는 예전 방식으로 둔다');
      eq(late.lastError, 'WALLET_SETUP_REQUIRED', '10 실패한 이유(lastError)를 화면이 보일 수 있게 보관');
      ready = true;
      const second = await late.sync();
      eq(late.lastError, null, '10 성공하면 lastError 는 비운다');
      eq([second.ok, late.remote, late.state?.attendance.days, lateProfile.brass], [true, true, 3, 1234], '10 서버가 준비된 뒤의 동기화는 서버 지갑으로 복귀 — 출석 카드 상태 · 서버 탄피(1,234)로 거울 갱신');
    }

    const { p: guestProfile } = newProfile({ v: 5, brass: 2000 });
    const guestCalls = [];
    const guest = new WalletClient({ profile: guestProfile, session: session(false), call: async (...a) => { guestCalls.push(a); return { ok: true }; } });
    eq([(await guest.buyWithBrass('gun', 'gold')).ok, guestProfile.brass, guestCalls.length, guest.remote, guest.state], [true, 1500, 0, false, null], '10 손님은 서버를 부르지 않고 이 기기에서 (AI 연습만 하는 계정 없는 사용자)');
    eq([(await guest.checkIn()).error, (await guest.emergency()).error, await guest.practice(true)], ['LOGIN_REQUIRED', 'LOGIN_REQUIRED', null], '10 출석 · 긴급 보급은 로그인 필요 · 연습 보상은 기기 처리');
    delete globalThis.document;
  }

  // 정적 점검: 로그인했는데 서버 지갑을 못 불러오면 카드를 말없이 숨기지 않고 이유를 보인다
  {
    const lobby = readFileSync(new URL('../src/ui/multiplayer.js', import.meta.url), 'utf8');
    ok(lobby.includes('wallet.lastError') && lobby.includes('출석 · 보급 정보를 불러오지 못했어요 (${failed})') && lobby.includes('data-act="wallet-retry"') && lobby.includes("case 'wallet-retry': refreshWallet()"),'10 서버 지갑 실패 시 로비에 이유(코드) + [다시 불러오기] 를 보인다');
  }

  // 정적 점검: 로비 · 모바일 터치 · 연결
  {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    const lobby = readFileSync(new URL('../src/ui/multiplayer.js', import.meta.url), 'utf8');
    const app = readFileSync(new URL('../src/ui/app.js', import.meta.url), 'utf8');
    ok(/QUEUE_PROMPT_S = 15/.test(lobby) && lobby.includes('현재 대기 인원이 적습니다. AI 딜러와 바로 연습하시겠습니까?') && lobby.includes('AI 연습 바로가기') && lobby.includes('계속 대기'), '10 빠른 매칭 15초 넘게 기다리면 "현재 대기 인원이 적습니다…" + [AI 연습 바로가기] / [계속 대기]');
    ok(/case 'queue-ai':[\s\S]*?request\('leave_queue'\);[\s\S]*?startSolo\(\)/.test(lobby) && /case 'queue-wait':[\s\S]*?slowDismissed = true/.test(lobby), '10 [AI 연습 바로가기]는 대기를 접고 AI 연습으로 · [계속 대기]는 이번 대기에서 다시 묻지 않는다');
    ok(lobby.includes("s.on('lobby_stats', onLobbyStats)") && /온라인 \$\{fmt\(lastStats\.online\)\}명/.test(lobby) && /data-ui="online"/.test(lobby), '10 로비 상단에 온라인 접속자 · 매칭 대기 · 공개 방 수');
    ok(!lobby.includes('data-act="checkin"') && !lobby.includes('data-ui="days"') && lobby.includes('data-act="emergency"') && !lobby.includes('data-act="open-daily"') && lobby.includes('본 게임 내 탄피는 무상 재화이며 현금 결제·환전 및 유저 간 거래가 불가능합니다'), '10 로비: 상시 출석 카드 · [출석] 버튼은 없고(홈에만) [긴급 보급] · 무상 재화 안내문');
    ok(/wallet\.emergency\(\)/.test(lobby) && !/profile\.grantBrass/.test(lobby), '10 긴급 보급은 서버 지갑 호출 (로비가 이 기기에서 탄피를 더하지 않는다)');
    ok(/\.trigger-panel \{[^}]*gap: 16px/.test(css), '10 격발 버튼 사이 간격 16px');
    ok(/id="btn-shoot-opponent"[\s\S]*?#i-left[\s\S]*?id="btn-shoot-self"[\s\S]*?#i-right/.test(html), '10 왼쪽 [상대에게 격발] ◀ · 오른쪽 [나에게 격발] ▶ — 좌우 배치에 맞는 화살표');
    ok(/const SHOOT_LOCK_MS = 350/.test(app) && /if \(myTurn && !wasMyTurn\) armShootLock\(token\)/.test(app) && /setDisabled\(el\.btnOpponent, !canAct \|\| shootLocked\(\)\)/.test(app) && /if \(!playerCanAct\(\) \|\| shootLocked\(\)\) return;/.test(app), '10 내 턴이 시작되면 0.35초 동안 격발 버튼 잠금 (버튼 · 단축키 모두)');
    ok(/\.hud-tools \.icon-btn \{ width: max\(var\(--hud-h\), 40px\); height: max\(var\(--hud-h\), 40px\); \}/.test(css) && /\.leave-btn \{[^}]*min-height: 40px/.test(css), '10 소리 · 도움말 · 항복/나가기 버튼은 높이 40px 이상');
    ok(/wallet\.practice\(won\)/.test(app) && /await wallet\.buyWithBrass\(kind, id\)/.test(app) && /await wallet\.openChest\(\)/.test(app) && !/profile\.buyWithBrass|profile\.openChest\(\)/.test(app), '10 상점 구매 · 상자 · AI 연습 보상은 서버 지갑을 거친다 (app.js 가 profile 로 직접 사지 않는다)');
    ok(/모든 아이템을 이미 모았어요/.test(app) && /VOID_TEXT/.test(app) && app.includes('조기 종료로 인해 MMR이 변동되지 않았습니다'), '10 결과 화면: 조기 종료 안내 문구');
  }
}

// ───────── 11. 일일 출석 팝업 ─────────
{
  const rewards = [
    { day: 1, brass: 100 }, { day: 2, item: { kind: 'table', id: 'silver_roulette' } }, { day: 3, brass: 200 }, { day: 4, item: { kind: 'flame', id: 'blue_flame' } },
    { day: 5, brass: 300 }, { day: 6, item: { kind: 'gun', id: 'blood_gold' } }, { day: 7, brass: 500, item: { kind: 'gun', id: 'phantom_black' } },
  ];
  eq(rewards.map(rewardName), ['탄피 100', '실버 실린더', '탄피 200', '블루 플레임', '탄피 300', '블러드 골드', '탄피 500 + 팬텀 블랙'], '11 7일 보상 이름');
  eq([claimedDays({ days: 0, claimedToday: false, rewards }), claimedDays({ days: 3, claimedToday: false, rewards }), claimedDays({ days: 7, claimedToday: true, rewards }), claimedDays({ days: 7, claimedToday: false, rewards })], [0, 3, 7, 0], '11 도장 칸 수 — 7일을 다 받은 다음 날은 새 사이클');
  const unclaimed = { today: '2026-11-26', attendance: { days: 1, claimedToday: false, rewards } };
  eq([autoOpenKey('u1', unclaimed), autoOpenKey('u1', { ...unclaimed, attendance: { ...unclaimed.attendance, claimedToday: true } }), autoOpenKey('u1', null)], ['u1|2026-11-26', null, null], '11 자동 팝업: 오늘 안 받았을 때만 (받았거나 지갑을 못 불러왔으면 없음)');
  eq([claimFeedback({ reward: { brass: 100, item: null, duplicate: false } }), claimFeedback({ reward: { brass: 0, item: { kind: 'table', id: 'silver_roulette' }, duplicate: false } }), claimFeedback({ reward: { brass: 150, item: null, duplicate: true } })], ['탄피 100 획득!', '실버 실린더 획득!', '탄피 150 획득! (이미 가진 스킨은 탄피로 지급)'], '11 수령 안내 문구');

  const pictures = [1, 2, 3, 4, 5, 6, 7].map(artFor);
  eq([new Set(pictures).size, pictures.every((s) => s.startsWith('<svg viewBox=') && s.endsWith('</svg>'))], [7, true], '11 일차마다 서로 다른 SVG 일러스트 7장');
  const defined = new Set([...ART_DEFS.matchAll(/id="(att-[a-z-]+)"/g)].map((m) => m[1]));
  const used = [...new Set([...pictures.join('').matchAll(/url\(#(att-[a-z-]+)\)/g)].map((m) => m[1]))];
  eq([used.length > 5, used.filter((id) => !defined.has(id))], [true, []], '11 그림이 쓰는 그라디언트는 모두 정의돼 있다');
  ok(STAMP.includes('수령 완료') && STAMP.includes('CLAIMED') && STAMP.includes('#ff3b47'), '11 수령 완료 칸의 붉은 도장');

  // 첫 출석부(1주차)는 한 번뿐 · 이후 정기 출석부는 주마다 다르다 — 머리말 · 완주 안내 · 칸의 이름과 그림
  const week3 = [{ day: 1, brass: 200 }, { day: 2, brass: 250 }, { day: 3, brass: 300 }, { day: 4, item: { kind: 'gun', id: 'cyber' } }, { day: 5, brass: 400 }, { day: 6, brass: 450 }, { day: 7, brass: 700, item: { kind: 'table', id: 'lab' } }];
  const bookOf = (extra) => ({ days: 2, claimedToday: false, week: 1, rewards, ...extra });
  const heading3 = bookHeading(bookOf({ week: 3, title: '폐쇄된 연구소 주간', rewards: week3 }));
  eq([bookHeading(bookOf({})).badge, bookHeading(bookOf({})).weekly, bookHeading(bookOf({})).theme, heading3.badge, heading3.weekly, heading3.theme], ['1주차 · 첫 출석부', false, 'first', '3주차 · 폐쇄된 연구소 주간', true, 'gun'], '11 머리말: 1주차 첫 출석부 · 2주차부터 그 주의 이름(예: 폐쇄된 연구소 주간) · 보상 종류별 색');
  ok(heading3.sub.includes('네온 사이버') && heading3.sub.includes('폐쇄된 연구소'), '11 머리말 안내: 이번 주에 받는 스킨 이름을 미리 보여 준다');
  eq([bookTheme(bookOf({ week: 4, rewards: [{ day: 7, brass: 700, item: { kind: 'finisher', id: 'finisher_blood_moon' } }, { day: 4, item: { kind: 'table', id: 'velvet' } }] })), bookTheme(bookOf({ week: 5, rewards: [{ day: 4, item: { kind: 'taunt', id: 'knock' } }] })), bookTheme(bookOf({ week: 8, rewards: [{ day: 7, brass: 1200 }] }))], ['finisher', 'taunt', 'brass'], '11 주의 분위기: 킬 연출 > 총 > 테이블 > 도발 > 탄피');
  eq([bookHeading(bookOf({ days: 7, claimedToday: true })).badge, bookHeading(bookOf({ days: 7, claimedToday: true, week: 2 })).sub.includes('3주차의 새 보상')], ['첫 출석부 · 완주', true], '11 7일을 다 받은 날: 완주 · 내일부터 다음 주차 안내');
  ok(claimFeedback({ week: 1, completed: true, reward: { brass: 500, item: { kind: 'gun', id: 'phantom_black' }, duplicate: false } }).endsWith('첫 출석부 완주! 내일부터 새 보상이 열려요') && claimFeedback({ week: 3, completed: true, reward: { brass: 600, item: { kind: 'table', id: 'emerald' }, duplicate: false } }).includes('3주차 완주!') && !claimFeedback({ week: 1, completed: false, reward: { brass: 100, item: null, duplicate: false } }).includes('완주'), '11 수령 안내: 한 출석부를 끝낸 날에만 완주 문구');
  eq([rewardName({ brass: 700, item: { kind: 'finisher', id: 'finisher_blood_moon' } }), rewardName({ item: { kind: 'taunt', id: 'knock' } }) !== 'knock' && rewardName({ item: { kind: 'taunt', id: 'knock' } }).length > 1, slotLabel({ day: 4, brass: 450, owned: true, item: { kind: 'gun', id: 'cyber' } }), slotLabel({ day: 4, item: { kind: 'gun', id: 'cyber' } })], ['탄피 700 + 블러드 문 처형', true, '탄피 450', '네온 사이버'], '11 칸의 이름: 킬 연출 · 도발 이름 · 이미 가진 스킨은 대신 받는 탄피만');
  const weekly = [{ day: 1, brass: 150 }, { day: 2, brass: 200 }, { day: 3, brass: 300 }, { day: 5, brass: 400 }, { day: 6, brass: 500 }].map((r) => weeklyArt(r));
  const itemArts = [['gun', 4, ['#fff4c2', '#e6b73a', '#ffd84a']], ['table', 4, ['#136a4b', '#e0bb62', '#46e09c']], ['finisher', 4, ['#ffd75a', '#c38c14', '#d2162a']], ['taunt', 4, []], ['gun', 7, ['#fff4c2', '#e6b73a', '#ffd84a']], ['table', 7, ['#136a4b', '#e0bb62', '#46e09c']], ['finisher', 7, ['#ffd75a', '#c38c14', '#d2162a']], ['taunt', 7, []]].map(([kind, day, chips]) => weeklyArt({ day, brass: day === 7 ? 700 : undefined, item: { kind, id: 'x' } }, chips));
  const allWeekly = [...weekly, ...itemArts, weeklyArt({ day: 7, brass: 1200 })];
  ok(weekly.every((s) => s.startsWith('<svg viewBox=')) && new Set(weekly).size === 3 && new Set(itemArts).size === 8 && allWeekly.every((s) => s.startsWith('<svg viewBox=') && s.endsWith('</svg>') && !/NaN|undefined/.test(s)), '11 정기 출석부 그림: 탄피 세 단계 · 총 · 테이블 · 킬 연출 · 도발이 작은 칸과 넓은 칸으로 모두 다르게');
  ok(itemArts[0].includes('#e6b73a') && itemArts[1].includes('#e0bb62') && itemArts[2].includes('#d2162a') && itemArts[0].includes('viewBox="0 0 64 48"') && itemArts[4].includes('viewBox="0 0 136 56"'), '11 그림은 아이템 색으로 칠하고, 7일차만 두 칸짜리 넓은 그림');
  const usedWeekly = [...new Set([...allWeekly.join('').matchAll(/url\(#(att-[a-z-]+)\)/g)].map((m) => m[1]))];
  eq(usedWeekly.filter((id) => !defined.has(id)), [], '11 정기 출석부 그림이 쓰는 그라디언트도 모두 정의돼 있다');

  // 계정을 바꾸면 앞 계정의 출석 상태는 보이지 않는다
  const user = { id: 'A' };
  const session = { isLoggedIn: true, get user() { return user; } };
  const p = new PlayerProfile({ storage: memoryStorage() });
  const w = new WalletClient({ profile: p, session, call: async () => ({ ok: true, result: { ok: true }, state: unclaimed }) });
  await w.sync();
  const mine = w.state?.today;
  user.id = 'B';
  eq([mine, w.state, w.lastError], ['2026-11-26', null, null], '11 출석 상태는 불러온 계정의 것만 (다른 계정으로 바꾼 직후엔 없음)');

  const popup = readFileSync(new URL('../src/ui/attendance.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  ok(popup.includes('일일 출석 보상') && popup.includes('출석 보상 받기') && popup.includes('closeTimer = setTimeout(close, CLOSE_AFTER_MS)') && popup.includes('await wallet.checkIn()') && popup.includes('weeklyArt(reward, itemChips(reward.item))') && popup.includes('bookHeading(att)') && popup.includes('daily-own') && popup.includes('data-daily="own-note"') && popup.includes('reward.owned && reward.day > done'), '11 [일일 출석 보상] 팝업 · [출석 보상 받기] → 서버 수령 후 자동 닫힘');
  ok(popup.includes('wallet.lastError') && popup.includes('data-daily="retry"'), '11 팝업도 지갑 실패 코드와 [다시 불러오기] 를 보인다');
  ok(html.includes('id="btn-daily"') && html.includes('src="./src/ui/attendance.js"') && html.includes('href="./src/ui/attendance.css"'), '11 타이틀 우상단 [출석] 버튼 · 모듈 · 스타일 연결');
}

// ───────── 12. 격발 연출 전에 결과 · 다음 차례를 먼저 그리지 않는다 ─────────
{
  const app = readFileSync(new URL('../src/ui/app.js', import.meta.url), 'utf8');
  const renderer = app.slice(app.indexOf('function render() {'), app.indexOf('function renderRounds('));
  ok(renderer.includes('const s = screenState();') && !renderer.includes('getPublicState') && renderer.includes('!busy && !hasUnshown()'), '12 render 는 연출한 데까지의 상태만 그리고, 남은 연출이 있으면 버튼 잠금');
  ok(/function screenState\(\) \{\s*if \(!hasUnshown\(\)\) return engine\.getPublicState\(PLAYER\);\s*return engine\.getViewAfter/.test(app), '12 아직 드러내지 않은 사건이 있으면 그 직전 시점의 상태');
  ok(app.includes("if (e.type !== 'SHOT') reveal(index);") && /await fireSequence\(e\.actor[\s\S]{0,200}?\}\s*reveal\(index\);[^\n]*\n\s*await presentShot/.test(app), '12 격발 결과는 총 연출(fireSequence)이 끝난 뒤에 드러낸다');
  const pvp = readFileSync(new URL('../src/ui/pvpSession.js', import.meta.url), 'utf8');
  ok(pvp.includes('getViewAfter: (_id, index) => S?.log[index]?.view ?? null') && pvp.includes('m.views?.[i]'), '12 PvP: 서버가 보낸 시점 상태를 로그에 붙인다');
}

// ───────── 13. 게임 이름: 오드 룰렛 (ODD ROULETTE) ─────────
{
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const html = read('../index.html');
  const desc = '실탄과 공포탄, 7가지 전술 아이템으로 상대를 읽는 1:1 느와르 러시안 룰렛 웹게임. 설치 없이 브라우저에서 즉시 대결하세요.';
  const shareTitle = '오드 룰렛 (ODD ROULETTE) — 1:1 심리전 리볼버 대결';
  ok(html.includes('<title>오드 룰렛 (ODD ROULETTE) - 1:1 리볼버 심리전</title>'), '13 브라우저 제목');
  ok(['og:title', 'twitter:title'].every((k) => html.includes(k + '" content="' + shareTitle + '"')) && ['og:description', 'twitter:description'].every((k) => html.includes(k + '" content="' + desc + '"')), '13 링크 미리보기 태그 (제목 · 설명)');
  ok(html.includes('property="og:type" content="website"') && html.includes('property="og:url" content="https://last-chamber-aaz9.onrender.com"'), '13 og:type · og:url');
  const image = 'https://last-chamber-aaz9.onrender.com/public/og-thumbnail.png';
  const png = readFileSync(new URL('../public/og-thumbnail.png', import.meta.url));
  ok(html.includes(`property="og:image" content="${image}"`) && html.includes(`name="twitter:image" content="${image}"`) && html.includes('name="twitter:card" content="summary_large_image"'), '13 미리보기 그림 태그 (전체 주소 · 큰 카드)');
  eq([png.subarray(1, 4).toString(), png.readUInt32BE(16), png.readUInt32BE(20), png.length < 1_000_000], ['PNG', 1200, 630, true], '13 미리보기 그림: 1200x630 PNG · 1MB 미만');
  eq((html.match(/<h1 class="title-heading is-brand"[^>]*>오드 룰렛<span lang="en">ODD ROULETTE<\/span><\/h1>/g) ?? []).length, 2, '13 타이틀 · 로그인 화면의 로고');
  ok(!/titleHeading/.test(read('../src/ui/app.js')), '13 결과 화면은 따로 그린다 — 타이틀 로고는 바꾸지 않는다');
  const shown = ['../index.html', '../manifest.webmanifest', '../capacitor.config.json', '../android/app/src/main/res/values/strings.xml', '../style.css', '../src/ui/app.js', '../src/ui/multiplayer.js', '../src/ui/loginGate.js', '../src/ui/guide.js', '../src/ui/monetization.js', '../src/ui/attendance.js'];
  eq(shown.filter((p) => /last chamber|LAST<|CHAMBER</i.test(read(p))), [], '13 옛 이름이 남은 파일 없음');
}

// ───────── 14. 커스텀 프로필: 아바타 · 한 줄 소개 · VS 연출 (칭호는 없앴다) ─────────
{
  eq([AVATARS.length, new Set(AVATAR_IDS).size, DEFAULT_AVATAR_ID, AVATARS.filter((a) => a.via === 'free').length], [18, 18, 'revolver', 10], '14 아바타 18종 · 기본 제공 10종 · 기본은 리볼버');
  eq([cleanAvatarId(null), cleanAvatarId('dragon'), cleanAvatarId('cat'), cleanAvatarId(undefined)], ['revolver', 'revolver', 'cat', 'revolver'], '14 null · 모르는 값은 기본 아바타');
  const drawings = AVATAR_IDS.map(avatarMarkup);
  eq([new Set(drawings).size, drawings.every((s) => s.startsWith('<svg viewBox="0 0 64 64"'))], [18, true], '14 아바타마다 다른 SVG 그림');
  const used = [...new Set(drawings.join('').match(/url\(#av-[a-z-]+\)/g))].map((u) => u.slice(5, -1));
  eq(used.filter((id) => !AVATAR_DEFS.includes(`id="${id}"`)), [], '14 그림이 쓰는 그라데이션이 모두 정의돼 있다');

  eq([BIO_MAX, checkBio('  마지막  한 발\n은 내 것 ').bio, checkBio('가'.repeat(24)).ok, checkBio('가'.repeat(25)).reason, checkBio('').ok, checkBio(null).reason], [24, '마지막 한 발 은 내 것', true, 'too_long', true, 'invalid'], '14 한 줄 소개: 24자 · 줄바꿈 정리 · 빈 소개 허용');
  eq(['시발', '시 발', 'you shit', '보지'].map((s) => checkBio(s).reason), ['banned', 'banned', 'banned', 'banned'], '14 욕설 · 비속어는 거절');
  eq(['날 보지 마', '아직 자지 마', '운이 좋은 grape', '시작합시다'].map((s) => checkBio(s).ok), [true, true, true, true], '14 평범한 문장은 통과');
  eq([cleanBio(null), cleanBio('시발'), cleanBio('a\u202Eb')], ['', '', 'ab'], '14 받은 값: null · 규칙 위반은 빈 소개 · 방향 제어 문자 제거');

  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const storage = mem();
  const alice = { userId: 'a', isLoggedIn: true };
  eq(myLook({ session: alice, storage }), { avatarId: 'revolver', frameId: 'default', bio: '' }, '14 아직 모르면 기본 모습');
  eq([rememberLook({ avatarId: 'skull', bio: '안녕' }, { session: alice, storage }), rememberLook({ avatarId: 'skull', bio: '안녕' }, { session: alice, storage }), rememberLook({ nickname: 'x' }, { session: alice, storage })], [true, false, false], '14 서버 값이 바뀔 때만 · 프로필 없는 응답은 무시');
  eq([myLook({ session: alice, storage }), myLook({ session: { userId: 'b' }, storage }), myLook({ session: { userId: null }, storage })], [{ avatarId: 'skull', frameId: 'default', bio: '안녕' }, { avatarId: 'revolver', frameId: 'default', bio: '' }, { avatarId: 'revolver', frameId: 'default', bio: '' }], '14 다른 계정 · 손님에게는 보이지 않는다');

  const calls = [];
  const fetchOk = async (url, init) => { calls.push([url, JSON.parse(init.body)]); return { status: 200, json: async () => ({ ok: true, me: { avatarId: 'ace', bio: '승부' } }) }; };
  const session = { userId: 'c', isLoggedIn: true, token: 't1.x' };
  const sent = await updateProfile({ avatarId: 'ace', bio: ' 승부 ' }, { session, base: 'http://srv', fetchImpl: fetchOk });
  eq([sent.ok, calls[0]], [true, ['http://srv/api/profile', { token: 't1.x', avatarId: 'ace', bio: '승부' }]], '14 저장: POST /api/profile');
  eq([(await updateProfile({ avatarId: 'x', bio: '' }, { session, fetchImpl: fetchOk })).error, (await updateProfile({ avatarId: 'ace', bio: '가'.repeat(30) }, { session, fetchImpl: fetchOk })).error, calls.length], ['INVALID_AVATAR', 'INVALID_BIO', 1], '14 규칙에 어긋나면 보내지 않는다');

  eq([VERSUS_MS, versusRecord(0, 0), versusRecord(3, 1)], [1500, '랭킹전 기록 없음', '3승 1패 · 승률 75.0%'], '14 VS 연출 1.5초 · 전적 문구');
  const JUNE = Date.parse('2026-06-15T12:00:00+09:00');
  const XMAS = Date.parse('2026-12-24T12:00:00+09:00');
  const total = (pool) => pool.reduce((n, it) => n + it.weight, 0);
  eq([CHEST_ITEMS.length, [...new Set(CHEST_ITEMS.map((it) => it.kind))].sort(), chestPool(JUNE).length, total(chestPool(JUNE)), chestOdds(JUNE).map((o) => [o.rarity.id, o.percent])], [13, ['finisher', 'flame', 'gun', 'table'], 9, 100, [['common', 54], ['rare', 32], ['epic', 14]]], '14 상자 = 화염 · 총 · 테이블 · 킬 연출 (평소 9종 · 확률 합 100)');
  eq([chestPool(XMAS).length, total(chestPool(XMAS)), chestOdds(XMAS).map((o) => [o.rarity.id, o.percent]), activeSeasons(JUNE).length, activeSeasons(XMAS).map((s) => s.id)], [13, 123, [['common', 43.9], ['rare', 26], ['epic', 11.4], ['limited', 18.7]], 0, ['xmas']], '14 크리스마스 시즌에는 한정 4종이 풀에 더해진다');
  eq([[1, 2, 3].map((n) => seasonActive('xmas', Date.parse(`2026-11-30T${10 + n}:00:00+09:00`))), seasonActive('xmas', Date.parse('2026-12-01T00:00:00+09:00')), seasonActive('xmas', Date.parse('2027-01-04T23:59:00+09:00')), seasonActive('xmas', Date.parse('2027-01-05T00:00:00+09:00')), seasonActive('nope')], [[false, false, false], true, true, false, false], '14 시즌은 한국 날짜 12/1 ~ 1/4 (양 끝 포함)');
  ok(CHEST_ITEMS.filter((it) => it.season).every((it) => it.rarity === 'limited') && CHEST_ITEMS.filter((it) => it.kind !== 'flame').every((it) => it.price.limited === 'chest' && !it.price.gold && !it.price.brass), '14 한정품은 모두 한정 등급 · 상자 전용 (탄피 · 골드로 팔지 않는다)');
  ok(buildVirtualLadder().every((r) => AVATAR_IDS.includes(r.avatarId)), '14 순위표의 라이벌도 아바타를 가진다');

  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const files = ['../index.html', '../style.css', '../src/ui/app.js', '../src/ui/multiplayer.js', '../src/ui/multiplayer.css', '../src/ui/pvpSession.js', '../src/ui/storeData.js', '../src/ui/walletClient.js', '../server/wallet.js', '../server/roomManager.js', '../server/index.js', '../server/userStore.js'];
  eq(files.filter((f) => /칭호|equippedTitle|equipTitle|getTitle|newTitles|titlesUnlockedBy|title-chip|pf-title/.test(read(f))), [], '14 칭호 시스템의 흔적이 남아 있지 않다');
  const html = read('../index.html');
  const app = read('../src/ui/app.js');
  const lobby = read('../src/ui/multiplayer.js');
  const css14 = read('../src/ui/multiplayer.css');
  const html14 = read('../index.html');
  ok(!/mp-me|mp-wallet|data-ui="me-|data-act="edit-profile"|프로필 꾸미기|data-ui="gold-wrap"|data-act="gold-charge"|data-act="edit-nick"|paintMe/.test(lobby + css14), '14 게임 시작 창(로비)에는 프로필 카드 · 탄피/골드 · [프로필 꾸미기 · 상점]이 없다 — 모드만 고른다');
  const tabs14 = [...lobby.matchAll(/<button class="mp-tab" id="mp-tab-(\w+)"[^>]*aria-controls="mp-panel-(\w+)"/g)].map((m) => [m[1], m[2]]);
  eq(tabs14, [['solo', 'solo'], ['ranked', 'ranked'], ['friend', 'friend'], ['board', 'board']], '14 모드 탭 넷 (연습 · 랭킹전 · 친선전 · 순위) 이 각자의 패널을 가리킨다');
  const panels14 = [...lobby.matchAll(/<section class="mp-panel" id="mp-panel-(\w+)"[^>]*data-panel="\w+"( hidden)?>/g)].map((m) => [m[1], Boolean(m[2])]);
  eq(panels14, [['solo', false], ['ranked', true], ['friend', true], ['board', true]], '14 처음에는 연습 패널 하나만 보인다 (나머지는 hidden)');
  const part = (name) => lobby.slice(lobby.indexOf(`id="mp-panel-${name}"`), lobby.indexOf('</section>', lobby.indexOf(`id="mp-panel-${name}"`)));
  ok(part('solo').includes('data-act="solo"') && ['data-act="table"', 'data-act="create-public"', 'data-ui="rooms"', 'data-ui="lock-ranked"', 'data-ui="brass"'].every((k) => lobby.slice(lobby.indexOf('id="mp-panel-ranked"'), lobby.indexOf('id="mp-panel-friend"')).includes(k)) && part('friend').includes('data-act="create"') && part('friend').includes('data-ui="join-form"') && lobby.slice(lobby.indexOf('id="mp-panel-board"')).includes('data-ui="board"'), '14 연습 · 랭킹전(빠른 매칭 · 공개 방 · 탄피) · 친선전(만들기 · 코드 입장) · 순위가 각자의 칸에');
  ok(/const TAB_NAMES = \['solo', 'ranked', 'friend', 'board'\];/.test(lobby) && lobby.includes("setTab(savedTab(), { save: false });") && lobby.includes("e.key === 'ArrowRight'") && css14.includes('.mp-tab[aria-selected="true"]') && css14.includes('.mp-panel {'), '14 탭: 마지막에 본 칸을 기억 · 처음은 연습 · 방향키 · 선택 표시');
  ok(/class="title-menu"[\s\S]*?id="btn-profile-tile"[\s\S]*?<b>프로필<\/b>[\s\S]*?id="btn-armory"[\s\S]*?<b>상점<\/b>[\s\S]*?id="btn-howto"[\s\S]*?<b>도감<\/b>/.test(html14) && !html14.includes('title-btn-armory') && !html14.includes('title-btn-howto') && app.includes("profileTile: $('btn-profile-tile'),") && app.includes("el.profileTile.addEventListener('click', () => openProfile());"), '14 홈: 게임 시작 아래에 [프로필] [상점] [도감]이 따로 한 줄 (프로필 · 상점은 시작 창 밖)');
  ok(/avatarNode\(r\.avatarId, 'is-sm', document, r\.frameId\)/.test(lobby) && /avatarNode\(entry\.avatarId, 'is-sm', document, entry\.frameId\)/.test(app), '14 랭킹 · 순위표 닉네임 옆에 아바타 + 프레임');
  ok(['foe-avatar', 'foe-record', 'me-avatar', 'me-record', 'pc-avatar', 'pf-profile'].every((id) => html.includes(`id="${id}"`)) && html.includes('src="./src/ui/profileEditor.js"') && html.includes('href="./src/ui/profile.css"'), '14 인게임 양쪽 아바타 · 전적 자리 · 편집 창 · 스타일 연결');
  ok(/showVersus\([\s\S]{0,200}?\.then\(\(\) => \{ if \(pvpOpponent\(\) === foe\) startGame\(true\); \}\)/.test(app) && /pvpResumed\(\) \|\| !me \|\| !foe/.test(app), '14 매칭이 성사되면 VS 연출 뒤에 판 (다시 들어온 판은 바로)');
  ok(/setText\(el\.foeRecord, 'AI 연습 상대'\)/.test(app), '14 AI 연습전에도 딜러 프로필');
  const style = read('../style.css').replace(/\r\n/g, '\n');
  eq(['.nick-form {\n  display: grid;', '.pf-heading', '.nick-form label', '.nick-row {', '.nick-msg {', '.pf-stats {', '.pf-stat dd', '.lb-summary {'].filter((rule) => !style.includes(rule)), [], '14 프로필 창의 닉네임 칸 · 전적표 모양은 그대로');
  ok(/const gameSfx = [\s\S]{0,500}?try \{\s*play\(\);\s*\} catch/.test(app) && !/GUN_VOICES\[skin\]\?\.reload\(\)/.test(read('../src/ui/soundEngine.js')), '14 효과음 하나가 오류를 던져도 판은 멈추지 않는다 (gameSfx try/catch · 약실음이 없는 총은 reload?.())');
  // 암시장 상자 화면: 결과는 상자 바로 아래에 크게 · 등급 색 · 수집 도감 · 시즌 배너
  const chestCss = read('../src/ui/chest.css');
  const at = (needle) => html.indexOf(needle);
  ok(at('class="chest-box"') > 0 && at('class="chest-box"') < at('id="chest-result"') && at('id="chest-result"') < at('id="chest-pity"') && at('id="chest-event"') > at('class="chest-box"') && at('id="chest-event"') < at('id="btn-chest"'), '14 결과 카드는 상자 칸 안(열기 버튼 바로 아래) · 시즌 배너는 열기 버튼 위');
  ok(html.includes('<ul class="loot-grid" id="list-chest">') && html.includes('./src/ui/chest.css') && html.includes('수집 도감'), '14 수집 도감 격자 · 스타일 연결');
  ok(['.is-r-common', '.is-r-rare', '.is-r-epic', '.is-r-limited', '.skin-pill.is-epic', '.skin-pill.is-limited', '.chest-event', '.cr-art', '.cr-rar', '.loot-card.is-locked'].every((rule) => chestCss.includes(rule)), '14 등급 네 가지 색 · 결과 카드 · 도감 · 배너 스타일');
  ok(!/backdrop-filter|infinite/.test(chestCss.replace(/\/\*[\s\S]*?\*\//g, '')), '14 상자 스타일: 무한 애니메이션 · 블러 없음');
  ok(app.includes('chestPool().every((it) => profile.ownsChestItem(it))') && app.includes('function lootCard(') && app.includes('async function onLootAction(') && app.includes("box.scrollIntoView({ block: fits ? 'nearest' : 'start'") && app.includes('renderChestEvent()') && app.includes("card.classList.contains('loot-card') ? onLootAction"), '14 앱: 풀을 다 모았는지 · 도감 칸 · 장착/미리보기 처리 · 결과로 스크롤 · 시즌 배너');
  ok(app.includes('skinPreview(item.kind, item)') && app.includes('finisherThumb(item.id)') && app.includes('skin-pill is-${rarity}'), '14 아이템 그림: 총 · 테이블은 상점 카드와 같은 미리보기, 킬 연출은 정지 그림, 알약은 등급별 색');
}

// ───────── 15. 내 랭킹 순위 · 승률 표시 ─────────
{
  eq([rankText(null), rankText({ rank: null }), rankText({ rank: 1 }), rankText({ rank: 42 })], ['-', '배치 전', '#1', '#42'], '15 순위 문구: 모름 · 배치 전 · #n');
  eq([rateText(5, 2), rateText(0, 0), rateText(0, 3)], ['71.4% (5승 2패)', '- (0승 0패)', '0.0% (0승 3패)'], '15 승률 문구: 수치 + 승패 판수');
  eq([1, 2, 3, 4, 0, null].map(topRank), ['1', '2', '3', '', '', ''], '15 1~3위만 골드 · 실버 · 브론즈');

  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const storage = mem();
  const me = { userId: 'u1', isLoggedIn: true, token: 't1.x' };
  const rec = { rank: 2, wins: 5, losses: 2, mmr: 1090, streak: 1, maxStreak: 3 };
  eq([rememberStanding(rec, { session: me, storage }), rememberStanding(rec, { session: me, storage }), rememberStanding({ wins: 1, losses: 0, mmr: 1025 }, { session: me, storage })], [true, false, false], '15 바뀔 때만 · rank 없는 예전 응답은 무시');
  eq([myStanding({ session: me, storage }), myStanding({ session: { userId: 'u2' }, storage }), myStanding({ session: { userId: null }, storage })], [rec, null, null], '15 내 계정의 순위만');
  eq([rememberStanding({ ...rec, rank: null, wins: 0, losses: 0 }, { session: me, storage }), myStanding({ session: me, storage }).rank], [true, null], '15 배치 전(null)도 저장');

  const calls = [];
  const reply = (body) => async (url, init) => { calls.push([url, JSON.parse(init.body)]); return { status: body.ok ? 200 : 401, json: async () => body }; };
  const top = [{ rank: 1, nickname: '위', mmr: 1200 }];
  const got = await fetchStanding({ session: me, base: 'http://srv', fetchImpl: reply({ ok: true, top, me: { ...rec, rank: 7, avatarId: 'cat', bio: '' } }) });
  eq([got.ok, got.top.length, calls[0]], [true, 1, ['http://srv/api/standing', { token: 't1.x' }]], '15 순위 조회: POST /api/standing');
  eq((await fetchStanding({ session: { isLoggedIn: false }, base: 'http://srv', fetchImpl: reply({ ok: true, top, me: null }) })).ok && calls.at(-1)[1], {}, '15 손님은 토큰 없이');
  let logouts = 0;
  const expired = await fetchStanding({ session: { ...me, logout: () => { logouts += 1; } }, base: 'http://srv', fetchImpl: reply({ ok: false, error: 'AUTH_REQUIRED' }) });
  eq([expired.error, logouts], ['AUTH_REQUIRED', 0], '15 화면 갱신용 조회는 로그아웃시키지 않는다');
  const switching = { userId: 'u3', isLoggedIn: true, token: 't1.y' };
  const stale = mem();
  await fetchStanding({ session: switching, storage: stale, base: 'http://srv', fetchImpl: async () => { switching.userId = 'u4'; return { status: 200, json: async () => ({ ok: true, top, me: { ...rec, rank: 9 } }) }; } });
  eq(myStanding({ session: { userId: 'u4' } })?.rank === 9, false, '15 묻는 사이 계정이 바뀌면 버린다');

  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const html = read('../index.html');
  const app = read('../src/ui/app.js');
  const lobby = read('../src/ui/multiplayer.js');
  ok(/class="pc-stats"><span class="pc-rank rank-no" id="pc-rank">[^<]*<\/span><em id="pc-rate">/.test(html), '15 타이틀 카드: 순위와 승률이 서로 다른 칸');
  ok(app.includes("const rank = standing && !standing.rank ? '배치 전' : `랭킹 ${rankText(standing)}`;") && app.includes('const rate = `승률 ${rateText(profile.wins, profile.losses)}`;') && !/`랭킹 \$\{profile\.winRateText\}`/.test(app), "15 '랭킹 71.4%' 처럼 섞어 쓰지 않는다");
  ok(/if \(online\) refreshStanding\(\{ force: true \}\);/.test(app) && /document\.addEventListener\(STANDING_CHANGED/.test(app), '15 온라인 판이 끝나면 새로 받아 타이틀 카드를 다시');
  ok(/const res = await fetchStanding\(\);/.test(app) && !/leaderboard\.getStandings|buildVirtualLadder|가상 라이벌/.test(app), '15 순위표는 서버의 실제 랭킹 (가상 라이벌 아님)');
  const css = read('../style.css');
  eq(['1', '2', '3'].filter((n) => !css.includes(`.rank-no[data-top="${n}"]`)), [], '15 1~3위 강조 색');
}

// ───────── 16. 로비 BGM · 턴 막바지 사운드 연결 · 간소한 결과 화면 ─────────
{
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const html = read('../index.html');
  const app = read('../src/ui/app.js');
  const lobby = read('../src/ui/multiplayer.js');
  const css = read('../style.css');
  const fn = (name) => app.match(new RegExp(`(?:async )?function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}\\n`))?.[0] ?? '';

  ok(/id="btn-lobby-sound"[^>]*data-sound-toggle/.test(html) && /class="mp-sound" type="button" data-sound-toggle/.test(lobby), '16 타이틀 · 대전 로비 머리줄에 소리 토글');
  ok(app.includes("if (ev.target instanceof Element && ev.target.closest('[data-sound-toggle]')) setMuted(!soundPrefs.muted);"), '16 토글은 게임 안 소리 설정과 같은 음소거');
  ok(/matchPending \|\| el\.login\?\.open/.test(fn('lobbyMusicWanted')) && /return lobbyOpen\(\) \|\| el\.title\.open;/.test(fn('lobbyMusicWanted')) && /vs-screen/.test(fn('lobbyMusicWanted')), '16 로비 BGM: 로그인 화면 · 매칭 뒤 · VS · 결과 화면에서는 끈다');
  ok(/window\.addEventListener\('pvp:start', \(\) => \{\s*matchPending = true;\s*syncLobbyMusic\(\);/.test(app) && app.indexOf("window.addEventListener('pvp:start'") < app.indexOf('initPvp({'), '16 매칭이 성사되면 곧바로 페이드아웃 (참가비 부족 취소보다 먼저)');
  ok(/sound\.stopCountdown\(\);/.test(fn('handleShoot')) && fn('handleShoot').indexOf('sound.stopCountdown()') < fn('handleShoot').indexOf('fireSequence'), '16 격발을 고르면 총소리보다 먼저 긴장 사운드를 끊는다');
  ok(/sound\.stopCountdown\(\);/.test(fn('handleItem')) && /sound\.stopCountdown\(\);/.test(fn('stopTimer')) && /if \(busy \|\| isPaused\(\)\) \{[^\n]*\n\s*sound\.stopCountdown\(\);/.test(fn('tickTimer')), '16 아이템 사용 · 턴 넘김 · 판 종료 · 연출 · 일시정지에도 정지');
  ok(/syncCountdown\(timer\.remaining\);/.test(fn('tickTimer')) && /sound\.setCountdown\(inMatch && !isPaused\(\) && gameSoundOk\(\) \? remaining : null\)/.test(fn('syncCountdown')), '16 내 턴: 게임 화면에서 흐르는 시간만');
  ok(/startFoeTimer\(token\);/.test(fn('advance')) && /pvpRemainingMs\(TURN_MS\)/.test(fn('startFoeTimer')) && /syncCountdown\(left\)/.test(fn('startFoeTimer')), '16 PvP 상대 턴도 서버의 남은 시간으로');

  const from = html.indexOf('<dialog class="result" id="result"');
  const result = html.slice(from, html.indexOf('</dialog>', from));
  const titleScreen = html.slice(html.indexOf('id="start-modal"'), html.indexOf('</dialog>', html.indexOf('id="start-modal"')));
  ok(from > 0 && !titleScreen.includes('result-title'), '16 결과는 타이틀 창이 아니라 별도의 오버레이');
  ok(['result-title', 'reward-total', 'result-goal', 'btn-again', 'btn-to-lobby'].every((id) => result.includes('id="' + id + '"')) && />게임 종료</.test(result) && />탄피 <b id="reward-total">/.test(result) && />로비로</.test(result) && /class="result-again" id="btn-again"[^>]*>한 판 더</.test(result) && result.indexOf('id="btn-again"') < result.indexOf('id="btn-to-lobby"') && !/lang="en"/.test(result), '16 결과 화면은 한국어: 게임 종료 · 승리/패배 · 탄피 · 다음 목표 · 큰 [한 판 더] · 그 아래 로비로');
  ok(/\.result-again \{[^}]*width: 100%;[^}]*min-height: 56px;/.test(css) && /\.result-again\[hidden\] \{ display: none; \}/.test(css), '16 [한 판 더] 는 가장 크고 눈에 띄는 버튼');
  ok(!/title-btn|result-brass|i-brass/.test(result), '16 상자 버튼 · 탄피 아이콘 같은 장식은 없다');
  eq(['reward-lines', 'reward-streak', 'reward-mode', 'reward-rank', 'title-result', '획득 탄피'].filter((id) => html.includes(id)), [], '16 긴 설명 · 장식 문구는 없다');
  ok(!/SURVIVED|GAME<span>OVER|PLAY AGAIN/.test(app) && /setText\(el\.resultTitle, won \? '승리' : '패배'\)/.test(fn('showResult')), '16 승패는 타이틀 한 단어로만');
  ok(!/headline\([^\n]*'VICTORY'/.test(fn('endGame')) && /await wait\(killedIn === token \? KILL_BEAT_MS : RESULT_BEAT_MS\)/.test(fn('endGame')) && !/el\.title\.showModal/.test(fn('endGame')), '16 판이 끝나면 타이틀 창을 열지 않고, 승패 글자는 오버레이 한 번만');
  ok(/\.result\.is-win \.result-title \{ color: #E5C158; \}/.test(css) && /\.result\.is-lose \.result-title \{ color: #C94A4A; \}/.test(css) && /rgba\(0, 0, 0, \.75\);\n  -webkit-backdrop-filter: blur\(4px\);\n  backdrop-filter: blur\(4px\);/.test(css) && /letter-spacing: \.35em;/.test(css) && !/is-result[^-]/.test(css), '16 승 · 패 색, 어둠 + 블러, 넓은 자간');
  ok(/body\.is-result-open [^{]*\{ animation-play-state: paused !important; \}/.test(css.replace(/,\n/g, ', ')) && /classList\.add\('is-result-open'\)/.test(fn('showResult')) && /classList\.remove\('is-result-open'\)/.test(fn('closeResult')), '16 블러 뒤의 판 화면은 멈춰 둔다 (깜빡임 방지)');
  ok(app.includes('const net = outcome.total + (outcome.refunded ?? 0) - fee;') && /tweenNumber\(el\.rewardTotal, 0, net, \{ format: shellText/.test(fn('showReward')), '16 탄피는 참가비 · 환불을 반영한 증감');
  ok(/!el\.result\.open/.test(app.match(/const onGameScreen = [^\n]*/)?.[0] ?? '') && app.includes('if (el.title.open || el.result.open ||'), '16 결과가 떠 있으면 인게임 소리 · 단축키가 나지 않는다');
  ok(/el\.btnAgain\.hidden = false;/.test(fn('showResult')) && /el\.btnAgain\.dataset\.table = outcome\?\.pvp\?\.tier \?\? 'free';/.test(fn('showResult')) && /if \(mode === 'practice'\) \{\s*startGame\(\);/.test(fn('playAgain')) && /if \(mode === 'ranked'\) \{\s*backToTitle\(\);[^\n]*\n\s*window\.dispatchEvent\(new CustomEvent\('lastchamber:requeue', \{ detail: \{ tier: table \} \}\)\);/.test(fn('playAgain')) && /\}\s*pvpRematch\(\);/.test(fn('playAgain')), '16 [한 판 더] 는 모든 판에: 연습은 새 판 · 랭킹전은 같은 테이블에 다시 매칭 · 친선은 같은 상대에게 신청');
  {
    const lobbySrc = readFileSync(new URL('../src/ui/multiplayer.js', import.meta.url), 'utf8');
    ok(/addEventListener\('lastchamber:requeue', \(e\) => \{\s*openLobby\(\);\s*startQueue\(TABLES\.find\(\(table\) => table\.tier === e\.detail\?\.tier\) \?\? TABLES\[0\]\);/.test(lobbySrc), '16 랭킹전 [한 판 더]: 로비를 열고 바로 줄을 선다 (모르는 테이블이면 일반)');
  }
  const goal = new Function('CHEST', 'RANKED_MMR', fn('goalText') + '; return goalText;')({ price: 300 }, { win: 25 });
  eq([
    goal({ ranked: false, brass: 140, tier: {}, gold: 0 }),
    goal({ ranked: false, brass: 300, tier: {}, gold: 0 }),
    goal({ ranked: true, brass: 0, tier: { next: { ko: '실버' }, toNext: 60 }, gold: 10 }),
    goal({ ranked: true, brass: 0, tier: { next: null, toNext: 0 }, gold: 0 }),
  ], ['다음 목표 · 탄약 상자까지 탄피 160개', '상점에서 탄약 상자를 열 수 있어요', '다음 목표 · 실버까지 60 MMR (3승) · 골드 불릿 +10', '최고 티어 — 순위표의 맨 위를 노려 보세요'], '16 다음 목표: 연습은 탄약 상자 · 랭킹전은 다음 티어(필요한 승수 · 승급 보상) · 최고 티어');
  ok(/if \(mode === 'friendly'\) paintRematch\(pvpRematchState\(\)\);/.test(fn('showResult')) && /onRematch: \(state\) => \{ if \(el\.result\.open && el\.btnAgain\.dataset\.mode === 'friendly'\) paintRematch\(state\); \},/.test(app) && /pvpLeaveRematch\(\);[^\n]*\n\s*closeResult\(\);/.test(fn('backToTitle')), '16 친선 재대결: 상태를 화면에 · LOBBY 로 나가면 연결을 놓는다');
  ok(/상대를 기다리는 중/.test(app) && /상대가 재대결을 원해요/.test(app) && /상대가 나갔어요/.test(app) && /\.result\.is-friendly \.reward-note:empty \{ display: block; \}/.test(css) && /\.result-link:disabled/.test(css), '16 재대결 안내 한 줄 (버튼이 밀리지 않게 자리를 잡아 둔다)');
  ok(/el\.btnDouble\.hidden = [^\n]*!adsReady/.test(fn('showReward')), '16 광고를 쓸 수 없는 곳에서는 광고 버튼이 없다');
  const why = new Function(`${fn('noRewardReason')}; return noRewardReason;`)();
  eq([why({ voided: 'PAIR_LIMIT', ranked: false }), why({ voided: 'PAIR_LIMIT', ranked: true }), why({ voided: 'EARLY_END', refunded: 0 }), why({ voided: 'EARLY_END', refunded: 200 }), why({ limited: true }), why({ total: 150, limited: false })],
    ['같은 상대와의 보상은 하루 3판까지예요', '같은 상대와는 하루 3판까지만 반영돼요', '1라운드 전에 끝난 판은 보상이 없어요', '1라운드 전에 끝나 무효 · 참가비는 돌려받았어요', '오늘 연습 보상(하루 5판)을 모두 받았어요', ''], '16 보상이 없는 판만 이유 한 줄');
  ok(result.includes('id="result-reason"') && /el\.resultReason\.textContent = noRewardReason\(outcome\);/.test(fn('showReward')) && /el\.resultReason\.textContent = '';/.test(fn('closeResult')) && /\.result-reason:empty \{ display: none; \}/.test(css), '16 이유는 탄피 줄 아래 · 다음 판에는 지운다');
}

// ───────── 17. 골드 불릿 · 꾸미기 상점 · 순위표 프로필 ─────────
{
  const mem2 = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const all = [...AVATARS, ...FRAMES];
  const premium = all.filter((it) => it.via === 'gold');
  eq([new Set(all.map((it) => it.id)).size === all.length, premium.length, premium.every((it) => it.price >= 100 && it.price <= 300)], [true, 6, true], '17 id 는 겹치지 않고 · 골드 전용 6종 100~300');
  eq(['gold_revolver', 'reaper', 'blood_crown', 'joker'].map((id) => [findCosmetic(id).name, findCosmetic(id).goal.stat, findCosmetic(id).goal.need]),
    [['황금 리볼버', 'wins', 5], ['사신의 낫', 'wins', 15], ['블러드 크라운', 'rate', 60], ['광대 가면', 'games', 10]], '17 업적 아바타 4종의 조건');
  eq([findCosmetic('frame_crimson').via, findCosmetic('frame_crimson').price], ['shells', 500], '17 크림슨 네온 프레임 500 탄피');
  const at = (id, stats) => goalProgress(findCosmetic(id), stats);
  eq([at('gold_revolver', { wins: 3 }), at('gold_revolver', { wins: 9 }), at('joker', { wins: 4, losses: 3 }), at('blood_crown', { wins: 1, losses: 0 }), at('blood_crown', { wins: 6, losses: 4 }), at('blood_crown', { wins: 5, losses: 6 })],
    [{ done: false, text: '3/5승' }, { done: true, text: '5/5승' }, { done: false, text: '7/10판' }, { done: false, text: '1/10판 · 승률 60%' }, { done: true, text: '승률 60/60%' }, { done: false, text: '승률 45/60%' }], '17 진행도 표시 (3/5승 …)');
  eq([ownsCosmetic('cat'), ownsCosmetic('phantom'), ownsCosmetic('phantom', { unlocked: ['phantom'] }), ownsCosmetic('reaper', { stats: { wins: 15 } }), ownsCosmetic('nope')], [true, false, true, true, false], '17 소유: 기본 · 구매 · 업적');
  eq(cleanUnlocked(['phantom', 'phantom', 'cat', 'x', 5]), ['phantom'], '17 해금 목록은 알려진 유료 · 업적 id 만');
  eq([cleanFrameId('frame_royal'), cleanFrameId('x'), cleanFrameId(null)], ['frame_royal', 'default', 'default'], '17 모르는 프레임은 기본');
  const profileCss = read('../src/ui/profile.css');
  eq(FRAME_IDS.filter((id) => id !== 'default' && !profileCss.includes(`.avatar[data-frame="${id}"]`)), [], '17 모든 프레임에 모양이 있다');
  eq([GOLD_PACKS.map((g) => g.total), GOLD_PACKS.map((g) => g.bonus)], [[100, 330, 600, 1200], [0, 30, 100, 300]], '17 충전 패키지 · 보너스');

  const calls = [];
  const reply = (status, body) => async (url, init) => { calls.push([url, JSON.parse(init.body)]); return { status, json: async () => body }; };
  const session = { userId: 'c', isLoggedIn: true, token: 't1.x' };
  await updateProfile({ avatarId: 'phantom', frameId: 'frame_royal', bio: '' }, { session, base: 'http://srv', fetchImpl: reply(200, { ok: true, me: { avatarId: 'phantom', frameId: 'frame_royal', bio: '' } }) });
  eq([calls[0][1], (await updateProfile({ avatarId: 'ace', frameId: 'x', bio: '' }, { session })).error], [{ token: 't1.x', avatarId: 'phantom', frameId: 'frame_royal', bio: '' }, 'INVALID_FRAME'], '17 프레임 저장 · 모르는 프레임은 보내지 않는다');
  await shopCall('buy', { itemId: 'phantom' }, { session, base: 'http://srv', fetchImpl: reply(200, { ok: true }) });
  eq(calls[1], ['http://srv/api/shop', { itemId: 'phantom', action: 'buy', token: 't1.x' }], '17 구매 요청에는 아이템 id 만 (가격은 서버)');
  const pay = await preparePayment('gold_330', { session, base: 'http://srv', fetchImpl: reply(503, { ok: false, error: 'PAYMENT_NOT_READY', message: '결제 모듈 준비 중입니다' }) });
  eq([calls[2][0], pay.ok, pay.message], ['http://srv/api/payments/prepare', false, '결제 모듈 준비 중입니다'], '17 결제 준비 중 안내');

  const html = read('../index.html');
  ok(['id="gold-wallet"', 'id="gold-amount"', 'id="btn-gold-charge"', 'id="i-gold"', 'src="./src/ui/goldShop.js"', 'href="./src/ui/shop.css"'].every((s) => html.includes(s)), '17 상단 골드 불릿 칸 · [+] · 스크립트 · 스타일');
  ok(html.indexOf('id="wallet"') < html.indexOf('id="gold-wallet"') && /\.wallet\[hidden\] \{ display: none; \}/.test(read('../src/ui/shop.css')), '17 탄피 옆에 골드 · 준비 전에는 숨긴다');
  const lobby = read('../src/ui/multiplayer.js');
  const app = read('../src/ui/app.js');
  ok(/openOnTap\(li, r\);/.test(lobby) && /openOnTap\(li, entry\.player\);/.test(app), '17 로비 · 앱의 순위표 두 곳 모두 눌러서 프로필');
  const card = read('../src/ui/rankerCard.js');
  ok(!/innerHTML/.test(card) && /'승률'/.test(card) && /'전적'/.test(card) && /entry\.bio/.test(card) && /document, entry\.frameId\)/.test(card), '17 프로필 창: 아바타 + 프레임 · 소개 · 승률 · 전적 (글자는 textContent)');
  const editor = read('../src/ui/profileEditor.js');
  ok(/if \(armed !== next\.item\.id\)/.test(editor) && /save\.dataset\.kind === 'save'\) submit\(\)/.test(editor), '17 구매는 두 번 눌러야 · 소개 칸의 Enter 로는 사지 않는다');
  ok(editor.includes("ev.target.closest?.('button[data-pe]')?.dataset.pe"), '17 버튼 안의 글자를 눌러도 버튼 동작 (구매 · 저장)');
  ok(editor.includes("if (shut(item.id)) return { kind: 'none', label: '상점 준비 중' };") && editor.includes('(!shut(id) && ownsCosmetic('), '17 상점 준비 전에는 프레임을 장착하는 척하지 않는다');
  ok(editor.includes('if (!owned(picked[other])) picked[other] = equipped()[other];'), '17 다른 칸의 잠긴 미리보기는 새로 고르면 걷는다');
  ok(editor.indexOf("['shop', '상점'") < editor.indexOf("['achievement',") && editor.indexOf("['achievement',") < editor.indexOf("['free', '기본 제공']"), '17 상점 구역이 맨 위 (스크롤 없이 보인다)');
  ok(html.includes('id="btn-store-cosmetics"') && /closest\('#btn-store-cosmetics'\)[\s\S]{0,200}?lastchamber:edit-profile/.test(app), '17 무기고에서 아바타 · 프레임 상점으로');
  const premium5 = GOLD_SKINS.map((s) => [s.id, getItem(s.kind, s.id)?.price.gold === s.price]);
  eq(premium5, [['gun_chrome', true], ['gun_gold', true], ['gun_reaper', true], ['gun_inferno', true], ['gun_nebula', true], ['gun_dragon', true], ['table_lava', true], ['table_marble', true], ['finisher_blood_moon', true], ['finisher_gold_rush', true], ['finisher_reaper_scythe', true]], '17 골드 전용 총 6 · 테이블 2 · 킬 연출 3 (서버와 같은 가격)');
  // 리볼버 총기 스킨: 기본 1 + 골드 3
  eq(['steel', 'gun_chrome', 'gun_gold', 'gun_reaper'].map((id) => [getItem('gun', id).name, getItem('gun', id).price.gold ?? 0]), [['기본 리볼버', 0], ['크롬 실버', 250], ['황금 피스메이커', 350], ['사신의 리볼버', 450]], '19 총기 스킨 4종과 가격');
  eq([toGunSkinId('steel'), toGunSkinId('gun_gold'), toGunSkinId(null), fromGunSkinId('default'), fromGunSkinId('gun_reaper'), fromGunSkinId(undefined)], ['default', 'gun_gold', 'default', 'steel', 'gun_reaper', 'steel'], "19 gun_skin_id: 'default' = 기본 총");
  ok(/return id === PLAYER \? gameLoadout : \{ \.\.\.gameLoadout, gun: DEFAULT_ID\[KIND\.GUN\], flame: DEFAULT_FLAME_ID \};/.test(app), '19 AI 연습의 딜러 차례는 기본 리볼버');
  ok(/case 'TURN':\s*\r?\n\s*applyTurnSkin\(e\.player\);/.test(app) && app.includes('sound.playReload({ skin: shownGun() })'), '19 차례마다 총을 바꾸고 · 약실 소리도 보이는 총을 따른다');
  const pvpSource = read('../src/ui/pvpSession.js');
  ok(pvpSource.includes("const gun = typeof p.gunSkinId === 'string' ? fromGunSkinId(p.gunSkinId) : c.gun;") && /gun: getItem\(KIND\.GUN, gun\) \? gun : DEFAULT_ID\[KIND\.GUN\],/.test(pvpSource), '19 상대 총은 gunSkinId · 모르는 값은 기본');
  const shopTab = read('../src/ui/profileEditor.js');
  ok(shopTab.includes('id="pe-tab-gun"') && shopTab.includes("demo: '♪ 사운드 미리듣기'") && shopTab.includes('await sharedWallet().equip(kind, picked[kind])'), '19 상점 [총기 스킨] 탭: 미리듣기 · 저장하면 지갑에 장착');
  ok(app.includes("window.addEventListener('lastchamber:gun-preview'") && app.includes('sound.previewGun(item.id)'), '19 그림 · 미리듣기는 app.js 가 처리');
  ok(html.includes('id="gunplate-foe"') && html.includes('id="gunplate-me"') && /\.gunplate \{[^}]*pointer-events: none;/.test(read('../style.css')), '19 테이블 위 · 아래의 총 이름표 (누르는 것을 막지 않는다)');
  const local = new PlayerProfile({ storage: mem2() });
  local.grantBrass(99_999);
  const before = local.brass;
  eq(GOLD_SKINS.map((s) => [local.buyWithBrass(s.kind, s.id).reason, local.equip(s.kind, s.id).reason]), GOLD_SKINS.map(() => ['not_for_brass', 'not_owned']), '17 골드 전용은 탄피로 살 수도 그냥 장착할 수도 없다');
  eq(local.brass, before, '17 탄피는 그대로');
  const style = read('../style.css');
  eq([['gun_chrome', 'chrome'], ['gun_gold', 'peacemaker'], ['gun_reaper', 'reaper'], ['gun_inferno', 'inferno'], ['gun_nebula', 'nebula'], ['gun_dragon', 'dragon']].filter(([id, fx]) => { const vars = getItem('gun', id).vars; return !(GUN_ART[fx]?.length > 3000 && style.includes(`.gun-art-${fx} { display: var(--art-${fx}); }`) && style.includes(`--art-${fx}: none;`) && vars[`--art-${fx}`] === 'inline' && vars['--art-base'] === 'none'); }), [], '17 골드 총은 전용 그림으로 바뀐다 (기본 총은 숨김)');
  const art = Object.values(GUN_ART).join('');
  const used = [...new Set(art.match(/url\(#gv-[a-z-]+\)/g))].map((u) => u.slice(5, -1));
  eq(used.filter((id) => !(GUN_ART_DEFS.includes(`id="${id}"`) || html.includes(`id="${id}"`))), [], '17 총 그림이 쓰는 그라데이션 · 무늬 · 클립이 모두 정의돼 있다');
  eq([...GUN_ART_DEFS.matchAll(/id="([^"]+)"/g)].map((m) => m[1]).filter((id) => !/^gv-[\w-]+$/.test(id) || html.includes(`id="${id}"`)), [], '17 id 는 gv- 로 시작하고 기본 총과 겹치지 않는다 (미리보기 복제)');
  eq(Object.entries(GUN_ART).filter(([, m]) => !(m.includes('class="muzzle-flash"') && m.includes('class="gun-flutes"') && m.includes('class="gun-barrel-front"') && !/<filter|filter=|undefined|NaN/.test(m))).map(([id]) => id), [], '17 발사 화염 · 실린더 회전 · 총열 연출을 이어받고, 필터 · 깨진 값이 없다');
  ok(/installGunArt\(el\.gun\.querySelector\('svg'\)\);/.test(app), '17 시작할 때 전용 그림을 심는다');
  eq(cleanUnlocked(['gun_dragon', 'table_lava', 'steel', 'gold']), ['gun_dragon', 'table_lava'], '17 해금 기록에는 골드 전용 스킨 id 도');
  ok(/case 'buy-gold': \{[\s\S]{0,200}?if \(goldArmed !== id\)/.test(app) && app.includes("if (!item.price.gold) { // 골드 전용은 광고 체험을 두지 않는다"), '17 무기고: 두 번 눌러 구매 · 광고 체험 없음');
  ok(html.includes('id="store-gold-chip"') && html.includes('id="btn-store-charge"') && !/스킨 \d종|테마 \d종/.test(html), '17 무기고 머리글에 골드 · [+]');
  const gold = read('../src/ui/goldShop.js');
  ok(gold.includes('탄피로 바꿀 수 없어요') && /preparePayment\(packId\)/.test(gold) && !/grant|adoptWallet|localStorage/.test(gold), '17 충전소는 결제 준비 요청만 (이 기기에서 늘리지 않는다)');
  eq(['../src/ui/storeData.js', '../src/ui/walletClient.js', '../src/ui/shopClient.js', '../src/ui/goldShop.js'].filter((f) => /localStorage\.setItem\([^)]*gold|goldBullets\s*\+=/i.test(read(f))), [], '17 골드 불릿은 이 기기에 저장하지 않는다');
}

// ───────── 18. 대전 중 도발 이모티콘 ─────────
{
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  eq(EMOTES.filter((e) => !e.pack).map((e) => e.name), ['식은땀', '고개 끄덕임'], '18 기본 2종');
  eq(EMOTES.filter((e) => e.pack === 'emote_pack_devil').map((e) => e.name), ['비웃는 가면', '"실탄일걸?"', '"그냥 당겨"', '박수 치는 해골'], '18 도발 팩 4종');
  eq(EMOTE_PACKS.map((p) => [p.id, p.name, p.price, p.via]), [['emote_pack_devil', '악마의 속삭임', 250, 'gold']], '18 도발 팩 250 골드 불릿');
  eq([EMOTE_SHOW_MS, EMOTE_COOLDOWN_MS], [2500, 3000], '18 말풍선 2.5초 · 쿨타임 3초');
  eq([ownsEmote('sweat'), ownsEmote('devil_clap'), ownsEmote('devil_clap', ['emote_pack_devil']), ownsEmote('x', ['emote_pack_devil'])], [true, false, true, false], '18 소유 확인');
  eq(cleanUnlocked(['emote_pack_devil', 'sweat']), ['emote_pack_devil'], '18 해금 목록에 팩 id');
  // 이모티콘은 한 개씩 판다 — 하나만 사면 그것만 열린다 (예전에 산 팩은 4종 모두)
  eq([EMOTE_PRICE, findPaidEmote('devil_mask'), findPaidEmote('sweat'), findPaidEmote('nope')], [70, { id: 'devil_mask', name: '비웃는 가면', price: 70, via: 'gold' }, null, null], '18 유료 이모티콘 한 개 70 골드 불릿 (기본 이모티콘 · 모르는 id 는 상품이 아니다)');
  eq([ownsEmote('devil_mask', ['devil_mask']), ownsEmote('devil_live', ['devil_mask']), ownsEmote('devil_pull', ['devil_mask']), ownsEmote('devil_clap', ['devil_mask'])], [true, false, false, false], '18 하나만 사면 그것만 쓴다 (한꺼번에 열리지 않는다)');
  eq([ownsEmote('devil_mask', ['emote_pack_devil']), ownsEmote('devil_clap', ['emote_pack_devil'])], [true, true], '18 예전에 산 팩은 4종 모두');
  eq(cleanUnlocked(['devil_mask', 'emote_pack_devil', 'sweat', 'devil_x']), ['devil_mask', 'emote_pack_devil'], '18 해금 목록에 이모티콘 id (기본 · 모르는 id 는 걸러진다)');
  const art = EMOTES.map((e) => emoteMarkup(e.id));
  eq([new Set(art).size, art.every((a) => a.length > 300 && !/undefined|<filter/.test(a))], [6, true], '18 이모티콘마다 다른 그림');
  eq([...new Set(art.join('').match(/url\(#em-[a-z]+\)/g))].map((u) => u.slice(5, -1)).filter((id) => !EMOTE_DEFS.includes(`id="${id}"`)), [], '18 그림의 그라데이션이 모두 정의돼 있다');
  const engineSrc = read('../src/ui/soundEngine.js');
  eq(EMOTES.filter((e) => !engineSrc.includes(`  ${e.sound}: () =>`)).map((e) => e.id), [], '18 이모티콘마다 소리가 있다');

  const html = read('../index.html');
  ok(['id="btn-emote"', 'id="emote-pop"', 'id="emote-me"', 'id="emote-foe"', 'href="./src/ui/emotes.css"'].every((s) => html.includes(s)) && html.indexOf('id="btn-emote"') > html.indexOf('class="player-status"') && html.indexOf('id="btn-emote"') < html.indexOf('id="trigger-panel"'), '18 내 이름표 줄의 버튼 · 팝오버 · 양쪽 말풍선');
  const app = read('../src/ui/app.js');
  ok(/canUse: \(\) => [^\n]*onGameScreen\(\)[^\n]*!isPaused\(\)[^\n]*!screenState\(\)\.winner/.test(app) && /emotes\.sync\(/.test(app) && /emotes\.reset\(\);/.test(app) && app.includes("'lastchamber:emote-in'"), '18 판이 진행 중일 때만 · 새 판마다 초기화 · 상대 것 받기');
  const ui = read('../src/ui/emoteUi.js');
  ok(/if \(!online\(\)\) \{\s*show\('me', emote\);\s*aiReply\(\);/.test(ui) && /const res = await send\(id\);\s*if \(res\?\.ok/.test(ui) && ui.includes('rng() >= AI_REPLY_CHANCE'), '18 AI 연습은 가끔 맞받아침 · PvP 는 서버가 받은 뒤에 내 말풍선');
  const css = read('../src/ui/emotes.css');
  ok(/\.emote-bubble \{[^}]*pointer-events: none;/.test(css) && /\.emote-pop \{[^}]*top: -3px;/.test(css) && !/filter\s*:/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), '18 말풍선은 터치 통과 · 팝오버는 아래로 · 필터 없음');
  ok(html.indexOf('id="emote-foe"') > html.indexOf('class="dealer-row"') && html.indexOf('id="emote-foe"') < html.indexOf('class="dealer-portrait"') && /\.emote-bubble\.is-foe \{ left: 0; top: calc\(100% \+ 6px\);/.test(css), '18 상대 말풍선은 초상 아래 (체력 · 이름을 가리지 않는다)');
  const editor = read('../src/ui/profileEditor.js');
  ok(editor.includes('id="pe-tab-emote"') && /const KINDS = Object\.freeze\(\{ avatar: AVATARS, frame: FRAMES, emote: EMOTE_ITEMS \}\);/.test(editor) && editor.includes('findPaidEmote(picked.emote)') && !editor.includes('findEmotePack(') && editor.includes('한 개씩 골드 불릿'), '18 상점의 이모티콘 탭 · 팩 단위 구매');
}

// ───────── 20. 킬 연출 (피니시 이펙트) ─────────
{
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const app = read('../src/ui/app.js');
  const css = read('../src/ui/finishers.css');
  const html = read('../index.html');
  const IDS = ['finisher_blood_moon', 'finisher_gold_rush', 'finisher_reaper_scythe', 'finisher_thunder', 'finisher_white_xmas'];

  // 카탈로그 · 지갑의 칸
  eq(FINISHERS.map((f) => [f.id, f.name, f.price.gold ?? f.price.limited ?? 0]), [['default', '기본 처형', 0], ['finisher_blood_moon', '블러드 문 처형', 400], ['finisher_gold_rush', '골드 러시 처형', 450], ['finisher_reaper_scythe', '사신의 심판', 500], ['finisher_thunder', '낙뢰 처형', 'chest'], ['finisher_white_xmas', '화이트 크리스마스 처형', 'chest']], '20 킬 연출 6종 (골드 3 + 상자 전용 2)과 가격');
  const mem3 = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const fresh = new PlayerProfile({ storage: mem3() });
  eq([DEFAULT_ID.finisher, DEFAULT_FINISHER_ID, fresh.equippedId('finisher'), fresh.owns('finisher', 'default')], ['default', 'default', 'default', true], '20 기본 처형은 누구나 · 처음부터 장착');
  const old = mem3();
  old.setItem(STORAGE_KEY, JSON.stringify({ v: 5, owned: { gun: ['steel'], table: ['obsidian'] }, equipped: { gun: 'steel', table: 'obsidian', finisher: 'finisher_gold_rush' } }));
  eq(new PlayerProfile({ storage: old }).equippedId('finisher'), 'default', '20 갖지 않은 연출은 장착되지 않는다 · 예전 저장값은 기본 처형');
  eq(cleanUnlocked(['finisher_blood_moon', 'finisher_x']), ['finisher_blood_moon'], '20 해금 기록에는 아는 연출 id 만');

  // 결정타 판정: 실제 엔진으로 400판 — 마지막 격발이 상대를 맞힌 때만, 자폭 · 라운드만 끝낸 격발은 아니다
  const seeded = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
  let kills = 0;
  let suicides = 0;
  const wrong = [];
  for (let game = 1; game <= 400; game += 1) {
    const rng = seeded(game * 7919);
    const engine = new GameEngine({ players: ['a', 'b'], rng });
    for (let turn = 0; turn < 300 && !engine.getPublicState('a').winner; turn += 1) {
      const shooter = engine.getPublicState('a').turn.isMine ? 'a' : 'b';
      const target = rng() < 0.65 ? 'opponent' : 'self';
      const result = engine.shoot(shooter, target);
      const kill = isKillShot({ shooter, target, shell: result.shell, log: result.events });
      const { winner } = engine.getPublicState('a');
      const expected = winner === shooter && target === 'opponent';
      if (kill !== expected) wrong.push(`${game}:${turn}`);
      if (kill) kills += 1;
      if (winner && target === 'self') suicides += 1;
    }
  }
  ok(wrong.length === 0 && kills > 100 && suicides > 40, `20 결정타 = 상대를 맞혀 승부를 끝낸 실탄만 (결정타 ${kills} · 자폭 ${suicides} · 어긋남 ${wrong.length})`);
  const log = [{ type: 'SHOT' }, { type: 'TURN' }, { type: 'SHOT' }, { type: 'GAME_OVER', winner: 'a' }];
  eq([isKillShot({ shooter: 'a', target: 'opponent', shell: 'LIVE', log }), isKillShot({ shooter: 'a', target: 'opponent', shell: 'BLANK', log: log.slice(2) }), isKillShot({ shooter: 'a', target: 'opponent', shell: 'LIVE', log: undefined })], [false, false, false], '20 뒤에 이어진 다른 격발의 승부는 이 격발의 것이 아니다');

  // 화면: 마크업 · 썸네일 · 규칙
  ok(IDS.every((id) => finisherMarkup(id).includes('<canvas class="fn-canvas"></canvas>') && finisherMarkup(id) === finisherMarkup(id) && !/undefined|NaN|<filter|filter=|<script/.test(finisherMarkup(id) + finisherThumb(id)) && finisherThumb(id).startsWith('<svg')), '20 세 연출은 캔버스 한 장 + 색 층 (늘 같은 모양 · 필터 없음) + 상점 정지 그림');
  eq([finisherMarkup('nope'), finisherThumb('nope'), finisherMarkup('default').includes('fn-impact')], ['', '', true], '20 모르는 id 는 아무것도 · 기본 처형은 미리보기용 섬광');
  const blood = finisherMarkup('finisher_blood_moon');
  const gold = finisherMarkup('finisher_gold_rush');
  const reap = finisherMarkup('finisher_reaper_scythe');
  ok(blood.includes('fn-grade') && blood.includes('fn-vignette') && gold.includes('fn-grade') && gold.includes('fn-sheen') && reap.includes('fn-half is-a') && reap.includes('fn-half is-b') && reap.includes('fn-black') && IDS.every((id) => finisherMarkup(id).length < 400), '20 핏빛 · 어둠 / 황금 훑기 / 갈라지는 두 쪽 — 요소 몇 개뿐 (입자는 캔버스)');
  ok(FINISHER_MS === 1300 && css.includes('--fn-ms: 1300ms;') && /\.finisher \{[^}]*pointer-events: none;/.test(css) && /\.finisher \* \{ pointer-events: none; \}/.test(css), '20 1.3초 · 누르는 것을 막지 않는다');
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/(^|[^-])filter\s*:|backdrop-filter|infinite/.test(rules), '20 filter · backdrop-filter · 무한 애니메이션 없음');
  ok(html.includes('./src/ui/finishers.css'), '20 index.html 이 모양을 부른다');

  // 캔버스 장면: 시각만으로 그려진다 · 유한한 수만 · 한 프레임의 그림 수 상한 · 같은 연출은 같은 모양
  const recorder = () => {
    const calls = [];
    const state = { bad: 0, sum: 0, draws: 0 };
    const gradient = { addColorStop: () => {} };
    const num = (v) => { if (typeof v === 'number') { if (Number.isFinite(v)) state.sum += v; else state.bad += 1; } };
    const g = new Proxy({}, {
      get: (_, key) => {
        if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => gradient;
        return (...args) => { calls.push(key); if (key === 'drawImage') state.draws += 1; args.forEach(num); };
      },
      set: (_, key, value) => { num(value); return true; },
    });
    return { g, calls, state };
  };
  const makeCanvas = (width, height) => ({ width, height, getContext: () => recorder().g });
  const sizes = [[320, 568], [390, 844], [740, 360], [1440, 900]];
  let worst = 0;
  let worstCalls = 0;
  let badNumbers = 0;
  let empty = 0;
  for (const id of IDS) {
    for (const [width, height] of sizes) {
      const scene = createScene(id, { width, height, scale: 2, makeCanvas });
      for (let t = 0; t <= SCENE_SECONDS + 1e-9; t += 1 / 30) {
        const rec = recorder();
        scene.frame(rec.g, t);
        worst = Math.max(worst, rec.state.draws);
        worstCalls = Math.max(worstCalls, rec.calls.length);
        badNumbers += rec.state.bad;
        if (Math.abs(t - 0.5) < 0.02 && rec.calls.length < 20) empty += 1;
      }
    }
  }
  eq([badNumbers, empty], [0, 0], '20 모든 연출 · 화면 크기 · 시각에서 그림 인자가 유한한 수 (NaN · Infinity 없음) · 한창일 때 비어 있지 않다');
  ok(worst <= 320 && worstCalls <= 2000, `20 한 프레임의 그림 상한: 스프라이트 ${worst}장 (≤ 320) · 그리기 호출 ${worstCalls}번 (≤ 2000)`);
  const sample = (id, t) => { const rec = recorder(); createScene(id, { width: 390, height: 844, scale: 2, makeCanvas }).frame(rec.g, t); return [rec.calls.join(','), Math.round(rec.state.sum * 100)]; };
  eq(IDS.map((id) => JSON.stringify(sample(id, 0.5)) === JSON.stringify(sample(id, 0.5))), IDS.map(() => true), '20 같은 시각 · 같은 화면이면 늘 같은 그림 (난수 씨앗 고정)');
  ok(IDS.every((id) => JSON.stringify(sample(id, 0.3)) !== JSON.stringify(sample(id, 0.9))), '20 시각마다 장면이 움직인다');
  eq([createScene('default', { width: 390, height: 844, makeCanvas }), createScene('nope', { width: 390, height: 844, makeCanvas }), Object.keys(SCENES).sort()], [null, null, [...IDS].sort()], '20 기본 처형 · 모르는 id 는 캔버스 장면이 없다');
  const split = reaperHalves(390, 844);
  ok(split.a.startsWith('polygon(') && split.b.startsWith('polygon(') && !/NaN|undefined/.test(split.a + split.b) && Math.abs(split.nx ** 2 + split.ny ** 2 - 1) < 0.01 && split.gap > 20, '20 사신의 심판: 곡선을 따라 두 쪽으로 가르는 clip-path · 수직 방향 · 벌어짐');
  eq([REAPER_GAP[0], REAPER_GAP.at(-1), Math.max(...REAPER_GAP.map(([, v]) => v))], [[0, 0], [1.3, 0], 1.24], '20 벌어졌다 닫히는 정도: 처음 · 끝은 0 (바탕이 남지 않는다)');
  ok(css.includes('.62), calc(var(--ny) * var(--gap) * -.62)') && css.includes('fn-sy-a') && css.includes('fn-sy-b'), '20 CSS 의 갈라짐 키프레임이 같은 숫자 (1.24 = .62 × 2)');

  // 재생기의 캔버스: 총 화소를 제한하고(큰 화면 · 고해상도 폰에서 밀리지 않게) · 첫 장을 바로 그리고 · 끝나면 멈춘다
  {
    const rafs = [];
    const cancelled = [];
    const drawn = [];
    const bigG = new Proxy({}, { get: (_, key) => (key === 'createRadialGradient' || key === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : (...args) => { if (key === 'setTransform') drawn.push(args[0]); }), set: () => true });
    const canvas = { width: 0, height: 0, getContext: () => bigG };
    const view = { innerWidth: 1440, innerHeight: 900, devicePixelRatio: 3, performance: { now: () => 1000 }, requestAnimationFrame: (fn) => { rafs.push(fn); return rafs.length; }, cancelAnimationFrame: (id) => cancelled.push(id) };
    const sheet = { setProperty: () => {} };
    const rich = {
      defaultView: view,
      body: { append: () => {} },
      createElement: (tag) => (tag === 'canvas' ? { width: 0, height: 0, getContext: () => bigG } : { attrs: {}, style: sheet, setAttribute() {}, removeAttribute() {}, remove() {}, showPopover() {}, getBoundingClientRect: () => ({ width: 1440, height: 900 }), querySelector: (q) => (q === 'canvas' ? canvas : { style: sheet }) }),
      querySelector: () => null,
    };
    const rp = createFinisherPlayer({ doc: rich });
    const run = rp.play('finisher_gold_rush');
    ok(canvas.width * canvas.height <= 1_400_000 * 1.01 && canvas.width >= 600 && drawn.length > 0 && rafs.length === 1, `20 고해상도 폰 · 큰 화면에서도 캔버스는 ${canvas.width}×${canvas.height} (≤ 140만 화소) · 첫 장은 바로`);
    rafs[0](1100); // 0.1초 지점
    ok(rafs.length === 2, '20 프레임마다 다음 프레임을 이어서 예약');
    rp.stop();
    await run;
    rafs.at(-1)(1200);
    eq([cancelled.length, rafs.length], [1, 2], '20 stop() 이면 예약한 프레임을 취소하고 더는 그리지 않는다');
    const lateRun = rp.play('finisher_blood_moon');
    rafs.at(-1)(1000 + 1400); // 연출 시간이 지난 뒤의 프레임은 그리지 않고 끝낸다
    ok(rafs.length === 3, '20 연출 시간이 지나면 프레임을 잇지 않는다');
    rp.stop();
    await lateRun;
  }

  // 재생기: 1.3초 뒤 걷힌다 · 다시 부르거나 stop() 하면 바로 · 흔들림은 사신의 심판만 · 모션 줄이기에서는 흔들지 않는다
  const element = () => { const set = new Set(); return { classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), has: (c) => set.has(c) }, offsetWidth: 0 }; };
  const made = [];
  const doc = {
    body: { append: (n) => { n.on = true; } },
    createElement: () => { const n = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, remove() { this.on = false; }, showPopover() { this.top = true; } }; made.push(n); return n; },
    querySelector: () => null,
  };
  const player = createFinisherPlayer({ doc });
  const screen = element();
  const t0 = performance.now();
  const first = player.play('finisher_reaper_scythe', { shake: screen });
  eq([made[0].on, made[0].top, made[0].attrs.popover, made[0].className, screen.classList.has('finisher-shake'), player.playing], [true, true, 'manual', 'finisher is-reaper', true, true], '20 화면 맨 위에 올리고 흔든다');
  await first;
  const took = performance.now() - t0;
  ok(took >= 1250 && took < 2000 && !made[0].on && !screen.classList.has('finisher-shake') && !player.playing, `20 ${Math.round(took)}ms 뒤에 흔적 없이 걷힌다`);
  const cut = player.play('finisher_blood_moon', { shake: screen });
  ok(!screen.classList.has('finisher-shake'), '20 블러드 문은 흔들지 않는다');
  const next = player.play('finisher_gold_rush');
  await cut;
  eq([made[1].on, made[2].on], [false, true], '20 새로 부르면 앞의 것은 바로 걷고');
  player.stop();
  await next;
  eq([made[2].on, player.playing], [false, false], '20 stop() 이면 바로 (판을 나갈 때)');
  const calm = createFinisherPlayer({ doc, reducedMotion: () => true });
  const quiet = element();
  const still = calm.play('finisher_reaper_scythe', { shake: quiet });
  eq([made[3].className, quiet.classList.has('finisher-shake')], ['finisher is-reaper is-calm', false], '20 모션 줄이기: 흔들지 않고 정지 그림');
  calm.stop();
  await still;
  const blind = await player.play('nope');
  eq([blind, made.length], [undefined, 4], '20 모르는 id 는 아무것도 만들지 않는다');

  // 연결
  ok(/const kill = result\.shell === SHELL\.LIVE && onGameScreen\(token\) \? killEffect\(shooter, target, result\) : null;/.test(app) && /await wait\(FINISHER_LEAD_MS\);\s*\n\s*if \(token !== gameId\) return null;\s*\n\s*await playKill\(kill, token\);/.test(app) && app.includes('if (!kill) await wait(AFTERMATH_MS);'), '20 격발 순간에 연출 (슬로모션 · 여운 대신)');
  ok(app.includes("const id = online ? (shooter === PLAYER ? pvpSelf() : pvpOpponent())?.finisherId : shooter === PLAYER ? gameFinisher : DEFAULT_FINISHER_ID;") && app.includes('gameFinisher = profile.equippedId(KIND.FINISHER);'), '20 승자의 연출 (PvP 는 서버가 보낸 값 · AI 딜러는 기본)');
  ok(/gameSfx\(\(\) => sound\.playFinisher\(id\), token\);\s*\n\s*await finisher\.play\(id, \{ shake: el\.app \}\);/.test(app), '20 소리는 게임 화면 가드 안에서, 화면과 같이');
  eq((app.match(/if \(killedIn !== gameId\) await headline\(/g) ?? []).length, 2, '20 연출 뒤에는 BANG · ROUND WON 자막 없이');
  const body = (name) => app.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}\\n`))?.[0] ?? '';
  eq(['startGame', 'backToTitle', 'leaveAiGame'].filter((name) => !body(name).includes('finisher.stop();')), [], '20 판을 시작 · 나갈 때 남은 연출을 걷는다');
  ok(app.includes("window.addEventListener('lastchamber:finisher-preview'") && app.includes('sound.playFinisher(item.id)'), '20 상점 [미리보기]는 app.js 가 처리');
  ok(read('../src/ui/pvpSession.js').includes('finisherId: getItem(KIND.FINISHER, p.finisherId) ? p.finisherId : DEFAULT_ID[KIND.FINISHER],'), '20 모르는 finisherId 는 기본');
  const editor = read('../src/ui/profileEditor.js');
  ok(editor.includes('id="pe-tab-finisher"') && editor.includes("const TABS = Object.freeze(['avatar', 'frame', 'gun', 'finisher', 'emote']);") && editor.includes("demo: '▶ 미리보기'") && editor.includes("new CustomEvent('lastchamber:finisher-preview'"), '20 상점 [킬 연출] 탭: 미리보기 · 저장하면 지갑에 장착');
}

// ───────── 21. 암시장 상자 ─────────
{
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const html = read('../index.html');
  const css = read('../style.css');
  const app = read('../src/ui/app.js');
  const stage = html.slice(html.indexOf('id="chest-stage"'), html.indexOf('<div class="chest-info">'));
  ok(['ck-crate', 'ck-lid"', 'ck-lid-open', 'ck-interior-glow', 'ck-beams', 'ck-flame-wrap', 'ck-seam', 'ck-latch', 'ck-sparks', 'ck-ring', 'ck-halo', '>AMMO<'].every((k) => stage.includes(k)) && !stage.includes('ck-cylinder') && !stage.includes('ck-pointer'), '21 암시장 상자는 실린더가 아니라 탄약 상자 (뚜껑 · 걸쇠 · 빛줄기 · 불꽃 · 불꽃 튀김)');
  const usedIds = [...new Set([...stage.matchAll(/url\(#(ck-[a-z-]+)\)/g)].map((m) => m[1]))];
  eq(usedIds.filter((id) => !stage.includes(`id="${id}"`)), [], '21 상자 그림이 쓰는 그라디언트 · 무늬가 모두 정의돼 있다');
  const crate = css.slice(css.indexOf('/* 상자 무대:'), css.indexOf('.chest-info { display: grid;'));
  ok(['@keyframes ck-rattle', '@keyframes ck-lid-up', '@keyframes ck-lid-off', '@keyframes ck-beams', '@keyframes ck-flame', '@keyframes ck-spark', '.chest-stage.is-spinning .ck-crate', '.chest-stage.is-open .ck-lid-open', '.chest-stage.is-open.is-rare'].every((k) => crate.includes(k)), '21 덜컹 → 열림 → 희귀 연출의 규칙');
  ok(!/(^|[^-])filter\s*:|drop-shadow|backdrop-filter|infinite/.test(crate.replace(/\/\*[\s\S]*?\*\//g, '')), '21 상자 연출은 filter · 그림자 필터 · 무한 애니메이션 없이 transform · opacity 만');
  ok(css.includes('.chest-stage.is-open .ck-lid-open { opacity: 1; transform: none; }') && css.includes('.chest-stage.is-open .ck-flame-wrap { opacity: 1;'), '21 모션 줄이기: 움직임 없이도 열린 모습(뚜껑 · 불꽃)은 보인다');
  ok(app.includes('sound.playCrateShake()') && app.includes('sound.playCrateOpen(big)') && app.includes("const big = item.rarity !== 'common'") && !/--spin-to/.test(app), '21 상자를 열면 덜컹 소리 → 열림 소리 (희귀는 더 화려하게)');
}

// ───────── 22. 티어 승급 골드 불릿 · 총구 화염 그림 ─────────
{
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const app = read('../src/ui/app.js');
  const html = read('../index.html');
  const pvp = read('../src/ui/pvpSession.js');
  const chestCss = read('../src/ui/chest.css');

  // 승급 보상표: 브론즈(시작 티어)만 없다 · 티어가 위로 갈수록 많다 · 합계는 가장 비싼 골드 스킨(500)보다 적다
  eq([TIERS.map((t) => tierGoldOf(t.id)), tierGoldOf('nope')], [[0, 10, 20, 30, 50, 100], 0], '22 티어별 승급 골드 불릿: 브론즈 0 · 실버 10 · 골드 20 · 플래티넘 30 · 마스터 50 · 마피아 100');
  eq([Object.keys(TIER_GOLD).every((id) => TIERS.some((t) => t.id === id)), Object.values(TIER_GOLD).reduce((a, b) => a + b, 0) < 500], [true, true], '22 보상표의 티어 id 는 모두 실제 티어 · 합계는 소정의 수준');
  ok(pvp.includes('tierGold: readTierGold(m?.tierGold)') && pvp.includes('tierGold: over?.tierGold ?? null') && /function readTierGold\(v\) \{[\s\S]*?t\.amount > 0/.test(pvp), '22 game_over 의 tierGold 를 모양만 믿고 정산 결과로 넘긴다');
  ok(html.includes('id="result-tier"') && app.includes('function showTierGold(outcome)') && app.includes('showTierGold(outcome);') && app.includes('if (userSession.isLoggedIn) refreshShop();') && app.includes('tierGoldOf(tier.next.id)'), '22 결과 화면에 승급 보상 줄 · 골드 잔액 다시 받기 · 프로필에 다음 티어 보상');
  ok(app.includes('setHidden(el.resultTier, true);') && read('../style.css').includes('.result-tier {'), '22 결과 화면을 닫으면 승급 줄도 걷힌다 · 스타일');

  // 모션 줄이기 환경: 색 번짐만이 아니라 정지 그림 한 장이 뜬다 (킬 연출이 안 터진 것처럼 보이던 문제)
  const fx = read('../src/ui/finisherFx.js');
  const fnCss = read('../src/ui/finishers.css');
  ok(fx.includes('<div class=\"fn-still\">${finisherThumb(id)}</div>') && fnCss.includes('.finisher.is-calm .fn-still {') && fnCss.includes('.finisher .fn-still { display: none; }'), '22 모션 줄이기: 킬 연출은 정지 그림 한 장을 가운데 띄운다 (평소에는 숨김)');

  // 화염 그림: 총구에서 터지는 한 방 — 네 겹 + 불똥 + 연기, 필터 없이 가볍게, 색은 화염 변수에서
  const art = flameArt();
  ok(art === flameArt() && !/undefined|NaN|<filter|filter=|<script|Gradient/.test(art) && (art.match(/<(path|ellipse|circle|rect)/g) ?? []).length < 40, '22 화염 그림은 늘 같은 모양 · 필터 · 그라디언트 없이 요소 40개 미만');
  ok(['fa-edge', 'fa-hot', 'fa-color', 'fa-core', 'fa-sparks', 'fa-smoke', 'fa-gun'].every((name) => art.includes(`class="${name}`)) && ['--muzzle-edge', '--muzzle-hot', '--muzzle-color', '--muzzle-core', '--smoke-color'].every((v) => chestCss.includes(`var(${v})`)), '22 불꽃 네 겹의 색은 --muzzle-* · 연기는 --smoke-color 에서 칠한다');
  const reach = (d) => Math.max(...[...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1])));
  ok(reach(burstPath(1)) > reach(burstPath(0.74)) && reach(burstPath(0.74)) > reach(burstPath(0.5)) && reach(burstPath(1)) > 120 && !/NaN/.test(burstPath(1)), '22 안쪽 겹일수록 짧다 · 가장 바깥 불꽃은 그림 폭의 대부분 (예전 미리보기는 총구 밖 44칸뿐)');
  ok(app.includes('box.innerHTML = flameArt();') && app.includes("'skin-preview is-flame'") && !/skinPreview\(KIND\.GUN, \{ vars: \{ \.\.\.gunVars/.test(app), '22 상자 결과 · 도감의 화염 칸은 이 그림 (총 그림 끝에 작게 붙이지 않는다)');
  ok(!/backdrop-filter|infinite/.test(chestCss.replace(/\/\*[\s\S]*?\*\//g, '')) && chestCss.includes('@media (prefers-reduced-motion: reduce) { .fa-burst, .fa-smoke { animation: none; } }'), '22 화염 그림 움직임은 한 번만 터지고 끝 · 모션 줄이기에서는 정지');
}

const ms = Math.round(performance.now() - T0);
console.log(fails.length === 0 ? `PASS  ${pass} checks, 0 failed — ${ms} ms` : `FAIL  ${pass} passed, ${fails.length} failed — ${ms} ms`);
process.exitCode = fails.length === 0 ? 0 : 1;
