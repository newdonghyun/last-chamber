/**
 * ODD ROULETTE - 서버 유저 저장소: 계정(아이디 · 비밀번호 · 닉네임) · 랭킹 전적(승/패 · 연승 · MMR)
 *
 *   계정 하나 = players 행 하나 (user_id 는 서버가 가입 때 만든 UUID):
 *     { id, username, nickname, passwordHash, wins, losses, streak, maxStreak, mmr, createdAt, updatedAt, lastSeenAt }   (시각은 ms)
 *   · 회원가입 signup({ username, password, nickname }) — 아이디 · 닉네임(대소문자 구분 없음)이 다른 계정과 겹치면 USERNAME_TAKEN / NICKNAME_TAKEN. 비밀번호는 해시만(server/auth.js)
 *   · 프로필 setProfile(id, { avatarId, bio }) — 아바타 · 한 줄 소개 (규칙 src/engine/profileRules.js). players 의 avatar_id · bio 컬럼(PROFILE_SQL)이 없으면
 *     저장만 PROFILE_SETUP_REQUIRED 이고, 모두 기본 아바타 · 빈 소개로 보인다 (값이 null 이어도 같다)
 *   · 상점(치장): 골드 불릿(유료) · 영구 해금 아이템 · 프레임 — players 의 gold_bullets · unlocked_items · frame_id (SHOP_SQL). 없으면 상점만 SHOP_SETUP_REQUIRED
 *   · 장착한 총기 스킨 · 킬 연출: players.gun_skin_id (GUN_SKIN_SQL) · finisher_id (FINISHER_SQL). 원본은 지갑(equipped_skin)이고 지갑을 저장할 때 같이 옮겨 적는다 — 컬럼이 없으면 그 칸만 건너뛴다
 *     구매 shopBuy(id, item) · 상태 shopState(id) · 관리자 지급 grantGold(username, amount). 잔액 확인 · 차감 · 해금은 DB 함수 shop_buy 한 문장이 처리한다(원자적).
 *     탄피는 서버 지갑(메모리)이 원본이라 구매 뒤 잔액을 함께 적고, 골드 불릿은 DB 값이 원본이라 DB 안에서 확인 · 차감한다.
 *   · 중복 확인 checkNickname(nickname) — 가입 화면이 입력하는 동안 묻는다 → { ok, available }
 *   · 로그인 login({ username, password }) — 맞으면 그 계정(전적 그대로) · 틀리면 BAD_CREDENTIALS (아이디가 없는지 비밀번호가 틀렸는지는 알려 주지 않는다)
 *   · 자동 로그인 authenticate(token) — server/auth.js 의 로그인 토큰을 그 계정의 비밀번호 해시로 확인 → 계정 | null
 *   · 닉네임 변경 rename(id, nickname) — 다른 계정이 쓰는 닉네임이면 NICKNAME_TAKEN, 아니면 players 를 바로 UPDATE
 *   · 전적: 랭킹전(무작위 매칭 · 공개 방) 판이 끝나면 roomManager 가 recordResult(userId, won) — 친선 비밀방 · AI 딜러 연습은 여기 오지 않는다
 *   · TOP 10(leaderboard): 계정이고 랭킹전을 1판 이상 둔 유저(wins + losses > 0)만
 *   · 내 순위(rankOf): TOP 10 과 같은 기준 · 순서(MMR → 승수)에서 나보다 앞선 계정 수 + 1 (MMR · 승수가 같으면 공동 순위). 랭킹전 0판이면 null(배치 전)
 *   · 저장: file 을 주면 JSON 파일로 남긴다 (바뀐 뒤 saveDelayMs 동안 모아서 한 번 · 임시 파일에 쓴 뒤 바꿔치기 → 쓰다가 꺼져도 파일이 깨지지 않는다).
 *           주지 않으면 메모리에만 (테스트 · 임시 서버). 서버를 시작할 때 파일이 있으면 읽어 온다.
 *   · Supabase: db(Supabase 클라이언트 또는 그 Promise)를 주면 players 테이블이 원본이다 (파일 저장은 끈다). 메모리는 캐시 — 서버 인스턴스 1개 전제.
 *       create table players (user_id text primary key, nickname text not null, wins int not null default 0, losses int not null default 0,
 *                             streak int not null default 0, max_streak int not null default 0, mmr int not null default 1000);
 *       + 프로필 컬럼: 아래 PROFILE_SQL.   + 계정 컬럼 · 중복 방지 인덱스: 아래 ACCOUNT_SQL (한 번 실행). 없으면 회원가입 · 로그인만 ACCOUNT_SETUP_REQUIRED (서버는 그대로 돈다)
 *     키는 서버 전용 service_role(secret) 키 — 공개(publishable) 키로 테이블을 열어 두면 누구나 비밀번호 해시를 읽고 행을 고칠 수 있다.
 *   · 판정(MMR_RULE): 승 = wins+1 · streak+1 · max_streak 갱신 · mmr+25 / 패 = losses+1 · streak 0 · mmr−20 (0 아래로는 안 내려감)
 *   ⚠ 무료 클라우드 호스팅(Render 무료 플랜 등)의 디스크는 재배포 · 재시작 때 비워진다 — 오래 남기려면 영구 디스크 경로를 USER_DATA_FILE 로 주거나 DB 로 바꿀 것.
 */

import { readFileSync, realpathSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { hashPassword, verifyPassword, isPasswordHash, readToken, verifyToken, cleanUsername } from './auth.js';
import { nicknameKey } from '../src/engine/nicknameRules.js';
import { cleanAvatarId, cleanBio, cleanFrameId, cleanUnlocked, goalProgress, DEFAULT_AVATAR_ID, DEFAULT_FRAME_ID, LASTING_ACHIEVEMENTS } from '../src/engine/profileRules.js';
import { WALLET_COLUMNS, walletToRow, walletFromRow, normalizeWallet, defaultWallet } from './wallet.js';
import { GOLD_SKINS, DEFAULT_GUN_SKIN_ID, toGunSkinId } from '../src/engine/goldSkins.js';
import { DEFAULT_FINISHER_ID } from '../src/engine/finishers.js';

// ── Supabase 접속 정보: 환경 변수가 없으면 기본값 ──
const SUPABASE_DEFAULT_URL = 'https://ernxkahepygvweszgtch.supabase.co';
/** 'https://xxx.supabase.co/rest/v1/' 처럼 경로까지 넣어도 프로젝트 주소(origin)만 쓴다 — 경로가 붙으면 supabase-js 가 /rest/v1 을 한 번 더 붙여 PGRST125(Invalid path)로 실패한다 */
export const supabaseOrigin = (url) => {
  try {
    return new URL(String(url).trim()).origin;
  } catch {
    return url;
  }
};
export const SUPABASE_URL = supabaseOrigin(process.env.SUPABASE_URL || SUPABASE_DEFAULT_URL);
export const SUPABASE_KEY = process.env.SUPABASE_KEY || ''; // 키는 코드에 두지 않는다 — 환경 변수(서버 전용 secret 키)로만

/** node server/index.js 로 실행된 서버인가 (테스트처럼 서버를 import 만 한 경우에는 실제 DB 에 붙지 않는다) */
function startedAsServer() {
  try {
    const same = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
    const dir = realpathSync(path.dirname(fileURLToPath(import.meta.url)));
    const entry = realpathSync(process.argv[1] ?? '');
    return same(entry, path.join(dir, 'index.js')) || same(entry, dir);
  } catch {
    return false;
  }
}

/** Supabase 클라이언트 — Node 22 미만에는 전역 WebSocket 이 없어 createClient 가 실패하므로 ws 로 채운다 (Realtime 은 쓰지 않는다) */
async function connectSupabase(url, key) {
  const { createClient } = await import('@supabase/supabase-js');
  const transport = globalThis.WebSocket ?? (await import('ws')).WebSocket;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { transport } });
}

/** 유저 ID = UUID (소문자 16진수, RFC 4122 변형) */
export const USER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MAX_COUNT = 9_999_999;
/** 서버 랭킹 점수 (players.mmr) */
export const MMR_RULE = Object.freeze({ start: 1000, win: 25, loss: 20 });
const TABLE = 'players';
const COLUMNS = 'user_id, nickname, wins, losses, streak, max_streak, mmr';
const ACCOUNT_COLUMNS = `${COLUMNS}, username, password_hash`;
/**
 * players 에 계정을 쓰려면 한 번 실행할 SQL (Supabase 대시보드 → SQL Editor).
 * 아이디는 하나뿐 · 닉네임은 계정끼리 대소문자 구분 없이 하나뿐 — lower(nickname) unique 인덱스 (계정이 아닌 예전 행은 그대로 둔다) · 예전 PIN 컬럼 · 인덱스는 지운다
 */
export const ACCOUNT_SQL = [
  'alter table public.players add column if not exists username text;',
  'alter table public.players add column if not exists password_hash text;',
  'create unique index if not exists players_username_key on public.players (username);',
  'create unique index if not exists players_nickname_lower_key on public.players (lower(nickname)) where username is not null;',
  'drop index if exists public.players_nickname_pin_key;',
  'alter table public.players drop column if exists pin_hash;',
].join('\n');
/** 서버 지갑(탄피 · 스킨 · 출석 · 긴급 보급) 컬럼 — Supabase SQL Editor 에서 한 번 실행한다. 기존 행은 기본값(탄피 300 · 기본 스킨)으로 채워진다 */
export const WALLET_SQL = [
  'alter table public.players add column if not exists shells integer not null default 300;',
  `alter table public.players add column if not exists unlocked_skins jsonb not null default '{"gun":["steel"],"table":["obsidian"]}'::jsonb;`,
  `alter table public.players add column if not exists equipped_skin jsonb not null default '{"gun":"steel","table":"obsidian"}'::jsonb;`,
  'alter table public.players add column if not exists attendance_days integer not null default 0;',
  'alter table public.players add column if not exists last_checkin_date date;',
  'alter table public.players add column if not exists emergency_date date;',
  'alter table public.players add column if not exists emergency_count integer not null default 0;',
  `alter table public.players add column if not exists wallet_extra jsonb not null default '{}'::jsonb;`,
].join('\n');
export const PROFILE_COLUMNS = 'avatar_id, bio';
/** 프로필(아바타 · 한 줄 소개) 컬럼 — Supabase SQL Editor 에서 한 번 실행한다. 기존 행은 기본 아바타 · 빈 소개 */
export const PROFILE_SQL = [
  `alter table public.players add column if not exists avatar_id text default '${DEFAULT_AVATAR_ID}';`,
  "alter table public.players add column if not exists bio text default '';",
  'alter table public.players drop constraint if exists players_bio_length;',
  'alter table public.players add constraint players_bio_length check (bio is null or char_length(bio) <= 24);',
].join('\n');
/**
 * 장착한 총기 스킨 컬럼 — Supabase SQL Editor 에서 한 번 실행한다 (여러 번 실행해도 된다). 같은 내용이 sql/gun_skin.sql 에 있다.
 *   지갑 컬럼(WALLET_SQL)을 먼저 실행해 두어야 한다. 둘째 문장은 이미 장착해 둔 총을 옮겨 적는다 ('steel' = 'default').
 */
export const GUN_SKIN_SQL = [
  `alter table public.players add column if not exists gun_skin_id text not null default '${DEFAULT_GUN_SKIN_ID}';`,
  `update public.players set gun_skin_id = coalesce(nullif(equipped_skin->>'gun', 'steel'), '${DEFAULT_GUN_SKIN_ID}');`,
].join('\n');
/**
 * 장착한 킬 연출 컬럼 — Supabase SQL Editor 에서 한 번 실행한다 (여러 번 실행해도 된다). 같은 내용이 sql/finisher.sql 에 있다.
 *   지갑 컬럼(WALLET_SQL)을 먼저 실행해 두어야 한다. 둘째 문장은 equipped_skin 에 이미 있는 값을 옮겨 적는다 (없으면 'default').
 */
export const FINISHER_SQL = [
  `alter table public.players add column if not exists finisher_id text not null default '${DEFAULT_FINISHER_ID}';`,
  `update public.players set finisher_id = coalesce(equipped_skin->>'finisher', '${DEFAULT_FINISHER_ID}');`,
].join('\n');
export const SHOP_COLUMNS = 'gold_bullets, unlocked_items, frame_id';
/**
 * 상점 컬럼 + 원자적 구매 · 지급 함수 — Supabase SQL Editor 에서 한 번 실행한다 (여러 번 실행해도 된다). 같은 내용이 sql/shop.sql 에 있다.
 *   shop_buy: 골드 잔액이 모자라거나 이미 가진 아이템이면 아무 행도 바꾸지 않는다. p_shells 는 서버가 계산한 구매 뒤 탄피 (탄피 구매가 아니면 null).
 *   함수는 서버(service_role)만 실행할 수 있다 — Supabase 는 새 함수를 누구에게나 열어 두므로 반드시 revoke 한다.
 */
export const SHOP_SQL = [
  'alter table public.players add column if not exists gold_bullets integer not null default 0;',
  "alter table public.players add column if not exists unlocked_items jsonb not null default '[]'::jsonb;",
  `alter table public.players add column if not exists frame_id text default '${DEFAULT_FRAME_ID}';`,
  'alter table public.players drop constraint if exists players_gold_nonnegative;',
  'alter table public.players add constraint players_gold_nonnegative check (gold_bullets >= 0);',
  '',
  'create or replace function public.shop_buy(p_user_id text, p_item_id text, p_gold_price integer, p_shells integer default null)',
  'returns table (shells integer, gold_bullets integer, unlocked_items jsonb)',
  'language sql security invoker set search_path = public as $$',
  '  update public.players as p',
  '     set gold_bullets = p.gold_bullets - p_gold_price,',
  '         shells = coalesce(p_shells, p.shells),',
  '         unlocked_items = p.unlocked_items || jsonb_build_array(p_item_id)',
  '   where p.user_id::text = p_user_id',
  '     and p_gold_price >= 0 and p.gold_bullets >= p_gold_price',
  '     and (p_shells is null or p_shells >= 0)',
  '     and not (p.unlocked_items ? p_item_id)',
  '  returning p.shells, p.gold_bullets, p.unlocked_items;',
  '$$;',
  '',
  'create or replace function public.grant_gold_bullets(p_user_id text, p_amount integer)',
  'returns integer',
  'language sql security invoker set search_path = public as $$',
  '  update public.players as p set gold_bullets = p.gold_bullets + p_amount',
  '   where p.user_id::text = p_user_id and p_amount > 0',
  '  returning p.gold_bullets;',
  '$$;',
  '',
  'revoke execute on function public.shop_buy(text, text, integer, integer) from public, anon, authenticated;',
  'revoke execute on function public.grant_gold_bullets(text, integer) from public, anon, authenticated;',
  'grant execute on function public.shop_buy(text, text, integer, integer) to service_role;',
  'grant execute on function public.grant_gold_bullets(text, integer) to service_role;',
  "notify pgrst, 'reload schema';",
].join('\n');
const NOBODY = '00000000-0000-0000-0000-000000000000'; // 함수가 있는지 확인할 때 쓰는, 아무 행도 없는 id
const BOARD_CACHE_MS = 3000; // get_leaderboard 연타가 그대로 DB 로 가지 않게
const ACCOUNT_RECHECK_MS = 30_000; // 계정 컬럼이 없을 때 가입 · 로그인 시도에서 다시 확인하는 최소 간격

export const USER_DEFAULTS = Object.freeze({ maxUsers: 50_000, saveDelayMs: 1000 });

/** 유저 ID 검사 → 소문자 UUID | null */
export function cleanUserId(raw) {
  const id = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return USER_ID_PATTERN.test(id) ? id : null;
}

const count = (v) => (Number.isFinite(v) ? Math.min(MAX_COUNT, Math.max(0, Math.floor(v))) : 0);
const time = (v, fallback) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : fallback);

/** 파일에서 읽은 기록 한 줄 검사 */
function readRecord(raw, now) {
  const id = cleanUserId(raw?.id);
  const nickname = typeof raw?.nickname === 'string' && raw.nickname.trim() ? raw.nickname.trim().slice(0, 40) : null;
  if (!id || !nickname) return null;
  const createdAt = time(raw.createdAt, now);
  const username = cleanUsername(raw.username);
  const passwordHash = isPasswordHash(raw.passwordHash) ? raw.passwordHash : null;
  return {
    id,
    username: username && passwordHash ? username : null, // 둘 다 있어야 계정
    nickname,
    passwordHash: username && passwordHash ? passwordHash : null,
    wins: count(raw.wins),
    losses: count(raw.losses),
    streak: count(raw.streak),
    maxStreak: count(raw.maxStreak),
    mmr: Number.isFinite(raw.mmr) ? count(raw.mmr) : MMR_RULE.start,
    avatarId: cleanAvatarId(raw.avatarId),
    bio: cleanBio(raw.bio),
    frameId: cleanFrameId(raw.frameId),
    gold: count(raw.gold),
    unlocked: cleanUnlocked(raw.unlocked),
    createdAt,
    updatedAt: time(raw.updatedAt, createdAt),
    lastSeenAt: time(raw.lastSeenAt, createdAt),
    ...(raw.wallet && typeof raw.wallet === 'object' ? { wallet: normalizeWallet(raw.wallet, statsOf(raw)) } : {}), // 지갑은 믿지 않고 다시 검증
  };
}

/** 지갑(닉네임)이 보는 랭킹 전적 */
const statsOf = (rec) => ({ wins: count(rec.wins), losses: count(rec.losses), streak: count(rec.streak), maxStreak: count(rec.maxStreak), mmr: Number.isFinite(rec.mmr) ? count(rec.mmr) : MMR_RULE.start, nickname: rec.nickname });

/** 화면에 보여 줄 공개 부분 (ID · 아이디 · 비밀번호 해시 · 잔액 · 시각은 빼고) → { nickname, avatarId, frameId, bio, wins, losses, games, streak, maxStreak, mmr } | null */
export const publicRecord = (rec) => (rec
  ? { nickname: rec.nickname, avatarId: cleanAvatarId(rec.avatarId), frameId: cleanFrameId(rec.frameId), bio: cleanBio(rec.bio), wins: rec.wins, losses: rec.losses, games: rec.wins + rec.losses, streak: rec.streak, maxStreak: rec.maxStreak, mmr: rec.mmr }
  : null);

/** players 행의 프로필 컬럼 → { avatarId, bio, frameId } (null · 모르는 값 · 읽지 않은 컬럼은 기본값으로) */
const profileFromRow = (row) => ({ avatarId: cleanAvatarId(row.avatar_id), bio: cleanBio(row.bio), frameId: cleanFrameId(row.frame_id) });

/** 판 결과 한 번을 기록에 반영 (MMR_RULE) */
function applyResult(rec, won) {
  if (won) {
    rec.wins = Math.min(MAX_COUNT, rec.wins + 1);
    rec.streak = Math.min(MAX_COUNT, rec.streak + 1);
    rec.maxStreak = Math.max(rec.maxStreak, rec.streak);
    rec.mmr = Math.min(MAX_COUNT, rec.mmr + MMR_RULE.win);
  } else {
    rec.losses = Math.min(MAX_COUNT, rec.losses + 1);
    rec.streak = 0;
    rec.mmr = Math.max(0, rec.mmr - MMR_RULE.loss);
  }
}

const fromRow = (row) => ({
  wins: count(row.wins), losses: count(row.losses), streak: count(row.streak), maxStreak: count(row.max_streak),
  mmr: Number.isFinite(row.mmr) ? count(row.mmr) : MMR_RULE.start,
});
// 전적 upsert 는 username · password_hash 를 싣지 않는다 (PostgREST upsert 는 보낸 컬럼만 고친다 → 계정 정보가 지워지지 않는다)
const toRow = (rec) => ({ user_id: rec.id, nickname: rec.nickname, wins: rec.wins, losses: rec.losses, streak: rec.streak, max_streak: rec.maxStreak, mmr: rec.mmr });
const fromDbRow = (row) => {
  const rec = { id: row.user_id, nickname: row.nickname, username: cleanUsername(row.username), passwordHash: isPasswordHash(row.password_hash) ? row.password_hash : null, ...fromRow(row), ...profileFromRow(row) };
  const wallet = walletFromRow(row, statsOf(rec));
  return wallet ? { ...rec, wallet } : rec;
};
export const byRank = (a, b) => b.mmr - a.mmr || b.wins - a.wins;
const hasPlayed = (r) => r.wins + r.losses > 0; // 랭킹전을 1판 이상 — TOP 10 에 오를 자격
/** unique 인덱스 위반(23505) → 어떤 값이 겹쳤는지 */
const duplicateOf = (err) => {
  if (err?.cause?.code !== '23505') return null;
  return /nickname/i.test(`${err.cause.message ?? ''} ${err.cause.details ?? ''}`) ? 'NICKNAME_TAKEN' : 'USERNAME_TAKEN';
};

/**
 * 유저 저장소를 만든다.
 *   file        JSON 파일 경로 (null · '' 이면 메모리에만)
 *   db          Supabase 클라이언트 또는 그 Promise (주면 players 테이블에 저장 · file 은 무시. 연결에 실패하면 메모리로)
 *   maxUsers    최대 계정 수 — 가득 차면 새로 가입할 수 없다
 *   saveDelayMs 바뀐 뒤 파일에 쓰기까지 모으는 시간
 *   authSecret  로그인 토큰 서명에 섞는 서버 비밀 (환경 변수 AUTH_SECRET)
 *   now         시계 (테스트용)        onError(err)  읽기 · 쓰기 실패를 알린다 (서버는 계속 돈다)        log(...)  상태 로그
 * → { signup, checkNickname, login, authenticate, rename, setProfile, shopState, shopBuy, grantGold, payOwedGold, rankOf, ready, get, recordResult, recordMatch, getWallet, commitWallet, walletNow, leaderboard, health, publicView, size, flush, close }
 */
export function createUserStore({
  file = null, db = null, maxUsers = USER_DEFAULTS.maxUsers, saveDelayMs = USER_DEFAULTS.saveDelayMs, authSecret = '',
  now = Date.now, onError = () => {}, log = () => {}, accountRecheckMs = ACCOUNT_RECHECK_MS,
} = {}) {
  const users = new Map(); // id → record (계정 · 캐시)
  const byUsername = new Map(); // 아이디 → id
  const nickOwner = new Map(); // 계정 닉네임(nicknameKey — 대소문자 무시) → id
  let dirty = false;
  let timer = null;
  let chain = Promise.resolve(); // 파일 쓰기는 한 번에 하나씩 차례로
  let closed = false;
  let serialChain = Promise.resolve(); // 가입 · 닉네임 변경은 한 번에 하나씩 (같은 아이디 · 닉네임이 동시에 둘 생기지 않게)

  const index = (rec) => {
    if (!rec.username) return;
    byUsername.set(rec.username, rec.id);
    nickOwner.set(nicknameKey(rec.nickname), rec.id);
  };
  function serial(task) {
    const run = serialChain.then(task);
    serialChain = run.catch(() => {});
    return run;
  }

  // ── Supabase (db 가 있을 때만) ──
  if (!db && SUPABASE_KEY && startedAsServer()) { // 서버 실행 · 키는 있는데 SUPABASE_URL 환경 변수가 없다 → 기본 프로젝트 주소로
    log('[DB] SUPABASE_URL 환경 변수 없음 — 기본 주소 사용', `(${SUPABASE_URL})`);
    db = connectSupabase(SUPABASE_URL, SUPABASE_KEY);
  }
  if (db) file = null; // DB 가 원본 — 파일과 둘로 갈라지지 않게
  let client = null;
  let dbOk = null; // 마지막 DB 작업 성공 여부 (/healthz) — null = 아직 없음
  let dbError = null; // 마지막 DB 오류 메시지 (/healthz — Render 로그를 못 볼 때 원인 확인용, 키는 들어가지 않는다)
  const markDb = (err) => {
    dbOk = !err;
    dbError = err ? String(err.message ?? err).slice(0, 400) : null;
  };
  const dbReady = db
    ? Promise.resolve(db).then((c) => { client = c; }, (err) => {
      const e = new Error(`Supabase 클라이언트를 만들지 못해 메모리로 동작합니다: ${err?.message ?? err}`, { cause: err });
      markDb(e);
      onError(e);
    })
    : Promise.resolve();
  const meta = new Map(); // id → { chain, loaded, pending: [won…] } — 유저별 DB 쓰기 순서
  const inflight = new Set();
  let board = { at: -Infinity, rows: null };
  // 흔한 원인을 로그에 함께 적는다
  const HINTS = [
    [/row-level security|permission denied/i, 'SUPABASE_KEY 에 service_role(secret) 키를 넣으세요 (anon 키는 RLS 에 막힌다)'],
    [/ON CONFLICT|exclusion constraint/i, 'players.user_id 에 primary key(또는 unique)가 필요합니다'],
    [/column|relation|does not exist|schema cache/i, 'players 테이블 · 컬럼을 확인하세요 (계정 컬럼은 ACCOUNT_SQL · 프로필 컬럼은 PROFILE_SQL · 상점은 SHOP_SQL)'],
    [/fetch failed|ENOTFOUND|Invalid API key|JWT/i, 'SUPABASE_URL · SUPABASE_KEY 값을 확인하세요'],
  ];
  /** Supabase 응답 { data, error } → 오류면 code · details · hint 까지 담아 던진다 (원본은 err.cause) */
  const check = (res, op) => {
    if (!res?.error) return res;
    const e = res.error;
    const hint = HINTS.find(([re]) => re.test(`${e.message} ${e.details ?? ''}`))?.[1];
    throw new Error([`${op} 실패: ${e.message}`, e.code && `code=${e.code}`, e.details && `details=${e.details}`, e.hint && `hint=${e.hint}`, hint && `→ ${hint}`].filter(Boolean).join(' · '), { cause: e });
  };

  // 시작: players 테이블 확인 + 계정 컬럼 확인 · 계정 목록(아이디 · 닉네임) 읽기
  let accountReady = !db; // 메모리 · 파일 저장은 그대로 된다. DB 는 계정 컬럼(ACCOUNT_SQL)이 있어야 한다
  let walletReady = !db; // 서버 지갑: DB 는 지갑 컬럼(WALLET_SQL)이 있어야 한다 — 없으면 지갑 기능만 꺼지고(클라이언트는 예전처럼 이 기기에 저장) 게임 · 계정은 그대로
  let walletProbedAt = -Infinity;
  let accountsProbedAt = -Infinity;
  let profileReady = !db; // 아바타 · 한 줄 소개: DB 는 프로필 컬럼(PROFILE_SQL)이 있어야 저장된다 — 없어도 게임 · 계정은 그대로 (모두 기본 아바타)
  let profileProbedAt = -Infinity;
  let shopReady = !db; // 상점(골드 불릿 · 해금 · 프레임): DB 는 SHOP_SQL 이 있어야 한다 — 없으면 상점만 꺼진다
  let shopProbedAt = -Infinity;
  // 지갑의 장착값을 따로 옮겨 적는 컬럼 — 없어도 장착 · 대전은 그대로이고 그 칸만 적지 않는다
  const mirrors = [
    { column: 'gun_skin_id', what: '장착한 총', sql: GUN_SKIN_SQL, value: (w) => toGunSkinId(w.equipped.gun) },
    { column: 'finisher_id', what: '장착한 킬 연출', sql: FINISHER_SQL, value: (w) => w.equipped.finisher },
  ].map((m) => ({ ...m, ready: !db, probedAt: -Infinity }));
  const [gunSkinMirror, finisherMirror] = mirrors;
  const schemaReady = db
    ? dbReady.then(async () => {
      log('[DB] Supabase initialized:', Boolean(client));
      if (!client) { accountReady = true; return; } // DB 연결 실패 → 메모리로 동작
      try {
        check(await client.from(TABLE).select(COLUMNS).limit(1), 'players 테이블 확인');
        markDb(null);
        log('[DB] players 테이블 확인 완료');
      } catch (err) {
        markDb(err);
        onError(err);
        return;
      }
      await probeAccounts();
      await probeWallet();
      await probeProfile();
      await probeShop();
      if (walletReady) for (const mirror of mirrors) await probeMirror(mirror);
    })
    : Promise.resolve();
  if (!db) log('[DB] Supabase initialized:', false, `— SUPABASE_URL · SUPABASE_KEY 가 없어 ${file ? '파일' : '메모리'}에 저장합니다`);

  /** 계정 컬럼 확인 + 계정 목록 → accountReady. 서버가 뜬 뒤 ACCOUNT_SQL 을 실행해도 다음 가입 · 로그인 시도 때 다시 확인한다 */
  async function probeAccounts() {
    accountsProbedAt = now();
    try {
      check(await client.from(TABLE).select('user_id, username, password_hash').limit(1), 'players 계정 컬럼 확인');
      const res = check(await client.from(TABLE).select('user_id, username, nickname').not('username', 'is', null).limit(maxUsers), '계정 목록');
      for (const row of res.data ?? []) {
        const username = cleanUsername(row.username);
        if (!username) continue;
        byUsername.set(username, row.user_id);
        nickOwner.set(nicknameKey(row.nickname), row.user_id);
      }
      accountReady = true;
      log(`[DB] 계정 ${byUsername.size}개 확인 — 회원가입 · 로그인 사용 가능`);
    } catch (err) {
      onError(new Error(`players 에 계정 컬럼(username · password_hash)이 없어 회원가입 · 로그인을 쓸 수 없습니다. Supabase SQL Editor 에서 실행하세요:\n${ACCOUNT_SQL}`, { cause: err }));
    }
  }
  /** 지갑 컬럼 확인 → walletReady. 서버가 뜬 뒤 WALLET_SQL 을 실행해도 다음 지갑 요청 때 다시 확인한다 */
  async function probeWallet() {
    walletProbedAt = now();
    try {
      check(await client.from(TABLE).select(WALLET_COLUMNS).limit(1), 'players 지갑 컬럼 확인');
      walletReady = true;
      log('[DB] 지갑 컬럼 확인 — 서버 지갑 사용 가능');
    } catch (err) {
      walletReady = false;
      onError(new Error(`players 에 지갑 컬럼(shells · unlocked_skins …)이 없어 서버 지갑을 쓸 수 없습니다 (탄피 · 스킨은 이 기기에 저장됩니다). Supabase SQL Editor 에서 실행하세요:\n${WALLET_SQL}`, { cause: err }));
    }
  }
  /** 프로필 컬럼 확인 → profileReady. 서버가 뜬 뒤 PROFILE_SQL 을 실행해도 다음 로그인 · 저장 때 다시 확인한다 */
  async function probeProfile() {
    profileProbedAt = now();
    try {
      check(await client.from(TABLE).select(PROFILE_COLUMNS).limit(1), 'players 프로필 컬럼 확인');
      profileReady = true;
      log('[DB] 프로필 컬럼 확인 — 아바타 · 한 줄 소개 저장 가능');
    } catch (err) {
      profileReady = false;
      onError(new Error(`players 에 프로필 컬럼(avatar_id · bio)이 없어 아바타 · 한 줄 소개를 저장할 수 없습니다 (모두 기본 아바타로 보입니다). Supabase SQL Editor 에서 실행하세요:\n${PROFILE_SQL}`, { cause: err }));
    }
  }
  /** 상점 컬럼 · 함수 확인 → shopReady. 서버가 뜬 뒤 SHOP_SQL 을 실행해도 다음 로그인 · 상점 요청 때 다시 확인한다 */
  async function probeShop() {
    shopProbedAt = now();
    try {
      check(await client.from(TABLE).select(`user_id, ${SHOP_COLUMNS}`).limit(1), 'players 상점 컬럼 확인');
      check(await client.rpc('shop_buy', { p_user_id: NOBODY, p_item_id: 'probe', p_gold_price: 0, p_shells: null }), '구매 함수 확인');
      check(await client.rpc('grant_gold_bullets', { p_user_id: NOBODY, p_amount: 0 }), '지급 함수 확인');
      shopReady = true;
      log('[DB] 상점 컬럼 · 함수 확인 — 상점 · 골드 불릿 사용 가능');
    } catch (err) {
      shopReady = false;
      onError(new Error(`상점 컬럼(gold_bullets · unlocked_items · frame_id)이나 구매 함수가 없어 상점을 쓸 수 없습니다 (게임 · 계정은 그대로). Supabase SQL Editor 에서 실행하세요:\n${SHOP_SQL}`, { cause: err }));
    }
  }
  /** 복사 컬럼 확인. 서버가 뜬 뒤 SQL 을 실행해도 다음 지갑 요청 때 다시 확인한다 */
  async function probeMirror(mirror) {
    mirror.probedAt = now();
    try {
      check(await client.from(TABLE).select(`user_id, ${mirror.column}`).limit(1), `players ${mirror.column} 컬럼 확인`);
      mirror.ready = true;
      log(`[DB] ${mirror.column} 컬럼 확인 — ${mirror.what}도 함께 저장`);
    } catch (err) {
      mirror.ready = false;
      onError(new Error(`players 에 ${mirror.column} 컬럼이 없어 ${mirror.what}은(는) 지갑(equipped_skin)에만 저장합니다 (게임에는 영향 없음). Supabase SQL Editor 에서 실행하세요:\n${mirror.sql}`, { cause: err }));
    }
  }
  /** 지갑 → players 행: 지갑 컬럼들 + (컬럼이 있으면) 장착 총 · 킬 연출 */
  const walletRow = (w) => ({ ...walletToRow(w), ...Object.fromEntries(mirrors.filter((m) => m.ready).map((m) => [m.column, m.value(w)])) });
  async function ensureShop() {
    await schemaReady;
    if (!shopReady && client && now() - shopProbedAt >= accountRecheckMs) await probeShop();
    return shopReady;
  }
  async function ensureProfile() {
    await schemaReady;
    if (!profileReady && client && now() - profileProbedAt >= accountRecheckMs) await probeProfile();
    return profileReady;
  }
  async function ensureWallet() {
    await schemaReady;
    if (!walletReady && client && now() - walletProbedAt >= accountRecheckMs) await probeWallet();
    if (walletReady && client) {
      for (const mirror of mirrors) if (!mirror.ready && now() - mirror.probedAt >= accountRecheckMs) await probeMirror(mirror);
    }
    return walletReady;
  }

  /**
   * 이 계정의 서버 지갑 (없으면 불러오거나 새로 만든다) → 지갑 객체(살아 있는 것 — 바꾼 뒤 commitWallet) | null(지갑을 쓸 수 없음 · 모르는 계정).
   * 같은 계정의 여러 요청은 이 한 객체를 바꾼다 (한 프로세스 안에서 동기 구간마다 원자적).
   */
  async function getWallet(id) {
    if (!(await ensureWallet())) return null;
    const rec = users.get(id);
    if (!rec?.username) return null;
    if (!rec.wallet) {
      if (client) {
        try {
          const res = check(await client.from(TABLE).select(`user_id, ${WALLET_COLUMNS}`).eq('user_id', id).maybeSingle(), '지갑 불러오기');
          markDb(null);
          if (!rec.wallet) rec.wallet = (res.data && walletFromRow(res.data, statsOf(rec))) || defaultWallet(statsOf(rec));
        } catch (err) {
          markDb(err);
          onError(err);
          return null;
        }
      } else {
        rec.wallet = defaultWallet(statsOf(rec));
      }
    }
    return rec.wallet;
  }

  /** 지갑을 바꾼 뒤 저장 (DB 는 이 계정의 앞선 쓰기 뒤에 컬럼만 UPDATE — 전적 컬럼은 건드리지 않는다) */
  function commitWallet(id) {
    const rec = users.get(id);
    if (!rec?.wallet) return;
    rec.updatedAt = now();
    markDirty();
    const m = meta.get(id);
    if (client && walletReady && m) queue(m, async () => {
      check(await client.from(TABLE).update(walletRow(rec.wallet)).eq('user_id', id), `지갑 저장(${rec.nickname})`);
      markDb(null);
    });
  }

  async function ensureAccounts() {
    await schemaReady;
    if (!accountReady && client && now() - accountsProbedAt >= accountRecheckMs) await probeAccounts();
    return accountReady;
  }

  const upsert = async (rec) => {
    await dbReady;
    if (!client) return;
    check(await client.from(TABLE).upsert(toRow(rec), { onConflict: 'user_id' }), `players upsert(${rec.nickname})`);
    markDb(null);
    board.at = -Infinity; // 바뀐 전적 · 닉네임이 랭킹에 바로 보이게
  };

  /** 유저별 DB 쓰기를 차례로. 실패해도 게임은 계속 — 오류는 [DB ERROR] 로 알린다 */
  function queue(m, task) {
    const run = m.chain.then(task).catch((err) => { markDb(err); onError(err); });
    m.chain = run;
    inflight.add(run);
    run.finally(() => inflight.delete(run));
    return run;
  }
  const loadedMeta = () => ({ chain: Promise.resolve(), loaded: true, pending: [] });

  /** DB 에서 읽은 계정을 캐시에 올린다 (이미 있으면 캐시가 최신 — 계정 정보만 채운다) → 기록 | null(가득 참) */
  function adopt(row) {
    let rec = users.get(row.id);
    if (!rec) {
      if (users.size >= maxUsers) return null;
      const t = now();
      rec = { ...row, createdAt: t, updatedAt: t, lastSeenAt: t };
      users.set(rec.id, rec);
      if (client) meta.set(rec.id, loadedMeta()); // 방금 DB 에서 읽었다
    } else {
      rec.username ??= row.username;
      rec.passwordHash ??= row.passwordHash;
      if (profileReady) { // 프로필은 저장할 때 DB 를 먼저 고치므로 DB 값이 최신
        rec.avatarId = row.avatarId;
        rec.bio = row.bio;
      }
      if (shopReady) rec.frameId = row.frameId;
      if (row.wallet && !rec.wallet) rec.wallet = row.wallet;
    }
    index(rec);
    return rec;
  }

  const accountSelect = () => [ACCOUNT_COLUMNS, walletReady && WALLET_COLUMNS, profileReady && PROFILE_COLUMNS, shopReady && 'frame_id'].filter(Boolean).join(', ');

  async function usernameTaken(username) {
    if (!client) return byUsername.has(username);
    const res = check(await client.from(TABLE).select('user_id').eq('username', username).limit(1), `아이디 확인(${username})`);
    markDb(null);
    return (res.data ?? []).length > 0;
  }

  /** 다른 계정이 이 닉네임을 쓰는가 (대소문자 구분 없음) */
  async function nicknameTaken(nickname, exceptId) {
    const key = nicknameKey(nickname);
    if (!client) {
      const owner = nickOwner.get(key);
      return Boolean(owner && owner !== exceptId);
    }
    const pattern = nickname.replace(/[\\%_]/g, '\\$&'); // ilike 의 와일드카드를 글자 그대로
    const res = check(await client.from(TABLE).select('user_id, nickname').ilike('nickname', pattern).not('username', 'is', null).limit(5), `닉네임 확인(${nickname})`);
    markDb(null);
    return (res.data ?? []).some((row) => row.user_id !== exceptId && nicknameKey(row.nickname) === key);
  }

  /** 가입 화면의 중복 확인 → { ok: true, available } | { ok: false, error: 'ACCOUNT_SETUP_REQUIRED' } (nickname 은 검사한 값) */
  async function checkNickname(nickname) {
    if (!(await ensureAccounts())) return { ok: false, error: 'ACCOUNT_SETUP_REQUIRED' };
    return { ok: true, available: !(await nicknameTaken(nickname, null)) };
  }

  if (file) load();

  function load() {
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch (err) {
      if (err?.code !== 'ENOENT') onError(err); // 파일이 아직 없으면 빈 저장소로 시작
      return;
    }
    try {
      const data = JSON.parse(text);
      const t = now();
      for (const raw of Array.isArray(data?.users) ? data.users : []) {
        const rec = readRecord(raw, t);
        if (!rec || users.size >= maxUsers) continue;
        users.set(rec.id, rec);
        index(rec);
      }
    } catch (err) {
      onError(new Error(`유저 파일을 읽지 못해 빈 저장소로 시작합니다 (${file}): ${err.message}`));
    }
  }

  function markDirty() {
    if (!file || closed) return;
    dirty = true;
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      save();
    }, saveDelayMs);
    timer.unref?.(); // 저장 대기 때문에 프로세스가 안 끝나는 일이 없게 (종료할 때는 close 가 마저 쓴다)
  }

  function save() {
    if (!file || !dirty) return chain;
    dirty = false;
    const json = JSON.stringify({ v: 2, savedAt: now(), users: [...users.values()] });
    chain = chain.then(async () => {
      await mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await writeFile(tmp, json, 'utf8');
      await rename(tmp, file); // 바꿔치기 — 쓰는 도중에 꺼져도 기존 파일은 멀쩡하다
    }).catch((err) => {
      dirty = true; // 다음 변경 때 다시 시도
      onError(err);
    });
    return chain;
  }

  // ── 계정 ──

  /**
   * 회원가입 (아이디 · 비밀번호 · 닉네임은 이미 검사한 값) → { ok: true, user } | { ok: false, error }
   *   USERNAME_TAKEN · NICKNAME_TAKEN(대소문자 구분 없음) · ACCOUNT_SETUP_REQUIRED(DB 계정 컬럼 없음) · SERVER_BUSY(가득 참)
   */
  async function signup({ username, password, nickname }) {
    if (!(await ensureAccounts())) return { ok: false, error: 'ACCOUNT_SETUP_REQUIRED' };
    return serial(async () => { // 확인과 저장을 한 줄로 — 같은 닉네임 · 아이디로 동시에 눌러도 하나만 만들어진다
      if (await usernameTaken(username)) return { ok: false, error: 'USERNAME_TAKEN' };
      if (await nicknameTaken(nickname, null)) return { ok: false, error: 'NICKNAME_TAKEN' };
      if (users.size >= maxUsers) return { ok: false, error: 'SERVER_BUSY' };
      const t = now();
      const rec = {
        id: randomUUID(), username, nickname, passwordHash: await hashPassword(password),
        wins: 0, losses: 0, streak: 0, maxStreak: 0, mmr: MMR_RULE.start, avatarId: DEFAULT_AVATAR_ID, bio: '', frameId: DEFAULT_FRAME_ID, gold: 0, unlocked: [], createdAt: t, updatedAt: t, lastSeenAt: t,
      };
      if (walletReady) rec.wallet = defaultWallet(statsOf(rec)); // 첫 지급 탄피 · 기본 스킨
      if (client) {
        try {
          check(await client.from(TABLE).insert({ ...toRow(rec), username, password_hash: rec.passwordHash, ...(rec.wallet ? walletRow(rec.wallet) : {}) }), `회원가입(${username})`);
          markDb(null);
        } catch (err) {
          const dup = duplicateOf(err); // 그새 같은 아이디 · 닉네임이 생겼다 (unique 인덱스 — 다른 서버 인스턴스 등)
          if (dup) return { ok: false, error: dup };
          throw err;
        }
        meta.set(rec.id, loadedMeta());
      }
      users.set(rec.id, rec);
      index(rec);
      board.at = -Infinity;
      markDirty();
      return { ok: true, user: rec };
    });
  }

  let dummyHash = null; // 없는 아이디도 같은 시간을 쓰게 (아이디가 있는지 응답 시간으로 알아내지 못하게)
  /** 로그인 (아이디는 검사한 값) → { ok: true, user } | { ok: false, error: 'BAD_CREDENTIALS' | 'ACCOUNT_SETUP_REQUIRED' | 'SERVER_BUSY' } */
  async function login({ username, password }) {
    if (!(await ensureAccounts())) return { ok: false, error: 'ACCOUNT_SETUP_REQUIRED' };
    await ensureProfile();
    await ensureShop();
    let row = null;
    if (client) {
      const res = check(await client.from(TABLE).select(accountSelect()).eq('username', username).maybeSingle(), `로그인(${username})`);
      markDb(null);
      row = res.data ? fromDbRow(res.data) : null;
    } else {
      const id = byUsername.get(username);
      row = id ? users.get(id) : null;
    }
    if (!row?.passwordHash) {
      dummyHash ??= hashPassword('not-a-real-password');
      await verifyPassword(String(password), await dummyHash);
      return { ok: false, error: 'BAD_CREDENTIALS' };
    }
    if (!(await verifyPassword(password, row.passwordHash))) return { ok: false, error: 'BAD_CREDENTIALS' };
    const rec = adopt(row);
    if (!rec) return { ok: false, error: 'SERVER_BUSY' };
    rec.lastSeenAt = now();
    return { ok: true, user: rec };
  }

  const unknownIds = new Map(); // 토큰에 적힌 없는 계정 → 다시 DB 에 묻지 않을 때까지 (지어낸 토큰 도배가 DB 조회로 번지지 않게)
  /** 로그인 토큰 → 계정 | null (모양이 틀림 · 서명이 안 맞음 · 만료 · 비밀번호가 바뀜 · 없는 계정) */
  async function authenticate(token) {
    const parsed = readToken(token);
    if (!parsed) return null;
    await ensureProfile();
    await ensureShop();
    let rec = users.get(parsed.id);
    if (!rec?.passwordHash && client) {
      if ((unknownIds.get(parsed.id) ?? 0) > now()) return null;
      try {
        const res = check(await client.from(TABLE).select(accountSelect()).eq('user_id', parsed.id).maybeSingle(), '토큰 계정 조회');
        markDb(null);
        const row = res.data ? fromDbRow(res.data) : null;
        if (row?.passwordHash && row.username) rec = adopt(row);
        else {
          if (unknownIds.size >= 5000) unknownIds.clear();
          unknownIds.set(parsed.id, now() + 30_000);
        }
      } catch (err) {
        markDb(err);
        onError(err);
        return null;
      }
    }
    if (!rec?.passwordHash || !rec.username) return null;
    if (!verifyToken(parsed, rec.passwordHash, authSecret, Math.floor(now() / 1000))) return null;
    rec.lastSeenAt = now();
    return rec;
  }

  /** 닉네임 변경 → { ok: true, user, unchanged? } | { ok: false, error: 'NICKNAME_TAKEN' | 'AUTH_REQUIRED' } — DB 는 바로 UPDATE */
  async function renameAccount(id, nickname) {
    const rec = users.get(id);
    if (!rec?.username) return { ok: false, error: 'AUTH_REQUIRED' };
    if (rec.nickname === nickname) return { ok: true, user: rec, unchanged: true };
    return serial(async () => {
      if (await nicknameTaken(nickname, id)) return { ok: false, error: 'NICKNAME_TAKEN' };
      if (client) {
        try {
          const m = meta.get(id);
          if (m) await m.chain; // 이 계정의 앞선 전적 쓰기 뒤에
          check(await client.from(TABLE).update({ nickname }).eq('user_id', id), `닉네임 변경(${nickname})`);
          markDb(null);
        } catch (err) {
          if (duplicateOf(err)) return { ok: false, error: 'NICKNAME_TAKEN' };
          throw err;
        }
      }
      if (nickOwner.get(nicknameKey(rec.nickname)) === id) nickOwner.delete(nicknameKey(rec.nickname));
      rec.nickname = nickname;
      rec.updatedAt = now();
      nickOwner.set(nicknameKey(nickname), id);
      board.at = -Infinity;
      markDirty();
      return { ok: true, user: rec };
    });
  }

  /** 아바타 · 한 줄 소개 · 프레임 저장 (검사한 값 · 소유 확인은 부르는 쪽) → { ok: true, user } | { ok: false, error: 'AUTH_REQUIRED' | 'PROFILE_SETUP_REQUIRED' | 'SHOP_SETUP_REQUIRED' } */
  async function setProfile(id, { avatarId, bio, frameId }) {
    const rec = users.get(id);
    if (!rec?.username) return { ok: false, error: 'AUTH_REQUIRED' };
    if (!(await ensureProfile())) return { ok: false, error: 'PROFILE_SETUP_REQUIRED' };
    const shop = await ensureShop();
    if (!shop && frameId !== undefined && frameId !== DEFAULT_FRAME_ID) return { ok: false, error: 'SHOP_SETUP_REQUIRED' };
    return serial(async () => {
      if (client) {
        const m = meta.get(id);
        if (m) await m.chain; // 이 계정의 앞선 쓰기 뒤에
        const patch = { avatar_id: avatarId, bio, ...(shop && frameId !== undefined ? { frame_id: frameId } : {}) };
        check(await client.from(TABLE).update(patch).eq('user_id', id), `프로필 저장(${rec.nickname})`);
        markDb(null);
      }
      rec.avatarId = avatarId;
      rec.bio = bio;
      if (frameId !== undefined) rec.frameId = frameId;
      rec.updatedAt = now();
      board.at = -Infinity; // 랭킹의 아바타가 바로 바뀌게
      markDirty();
      return { ok: true, user: rec };
    });
  }

  // ── 상점 (골드 불릿 · 영구 해금) ──
  const shopChains = new Map(); // id → 상점 변경 줄 (한 계정의 구매 · 해금은 한 번에 하나씩 — 연타로 두 번 내지 않게)
  function shopSerial(id, task) {
    const run = (shopChains.get(id) ?? Promise.resolve()).then(task);
    const tail = run.then(() => {}, () => {});
    shopChains.set(id, tail);
    tail.then(() => { if (shopChains.get(id) === tail) shopChains.delete(id); });
    return run;
  }
  /** 이 계정의 DB 쓰기 줄에 세우고 결과(오류 포함)를 받는다 */
  function chained(id, task) {
    const m = meta.get(id);
    const run = (m?.chain ?? Promise.resolve()).then(task);
    const tail = run.then(() => {}, () => {});
    if (m) m.chain = tail;
    inflight.add(tail);
    tail.finally(() => inflight.delete(tail));
    return run;
  }
  const buyCall = async (args, label) => {
    const res = check(await client.rpc('shop_buy', args), label);
    markDb(null);
    return Array.isArray(res.data) ? res.data[0] ?? null : res.data ?? null; // 바뀐 행이 없으면 null
  };

  /** 지금 골드 불릿 · 해금 목록 (DB 면 항상 새로 읽는다 — 대시보드에서 고친 값도 바로 보이게) → { gold, unlocked } | null */
  async function readShop(id) {
    const rec = users.get(id);
    if (!rec?.username) return null;
    if (client) {
      await meta.get(id)?.chain;
      const res = check(await client.from(TABLE).select(`user_id, ${SHOP_COLUMNS}`).eq('user_id', id).maybeSingle(), '상점 불러오기');
      markDb(null);
      if (!res.data) return null;
      rec.gold = count(res.data.gold_bullets);
      rec.unlocked = cleanUnlocked(res.data.unlocked_items);
      rec.frameId = cleanFrameId(res.data.frame_id);
    }
    rec.gold ??= 0;
    rec.unlocked ??= [];
    return { gold: rec.gold, unlocked: [...rec.unlocked] };
  }

  /** 떨어질 수 있는 업적(승률)은 처음 달성할 때 영구 해금으로 남긴다 */
  function keepEarned(rec) {
    if (!shopReady) return Promise.resolve();
    const earned = LASTING_ACHIEVEMENTS.filter((item) => !rec.unlocked?.includes(item.id) && goalProgress(item, rec).done);
    return Promise.all(earned.map((item) => shopSerial(rec.id, async () => {
      if (rec.unlocked?.includes(item.id)) return;
      try {
        if (client) {
          const row = await chained(rec.id, () => buyCall({ p_user_id: rec.id, p_item_id: item.id, p_gold_price: 0, p_shells: null }, `업적 해금(${item.id})`));
          rec.unlocked = row ? cleanUnlocked(row.unlocked_items) : [...(rec.unlocked ?? []), item.id]; // 행이 없으면 이미 남아 있던 것
        } else {
          rec.unlocked = [...(rec.unlocked ?? []), item.id];
          markDirty();
        }
      } catch (err) {
        markDb(err);
        onError(err);
      }
    })));
  }

  /** 골드로 산 스킨(unlocked_items 의 기록)이 지갑의 보유 목록에 없으면 채운다 — 구매 직후 지갑 저장이 실패했어도 다음 상점 요청에서 복구된다 */
  function claimSkins(rec) {
    const wallet = rec.wallet;
    if (!wallet) return;
    const missing = GOLD_SKINS.filter((s) => rec.unlocked?.includes(s.id) && !wallet.owned[s.kind].includes(s.id));
    if (!missing.length) return;
    for (const s of missing) wallet.owned[s.kind].push(s.id);
    commitWallet(rec.id);
  }

  /** 상점 화면의 상태 → { gold, unlocked } | null(상점을 쓸 수 없음) */
  async function shopState(id) {
    if (!(await ensureShop())) return null;
    if (!(await readShop(id))) return null;
    const rec = users.get(id);
    await keepEarned(rec);
    if (await getWallet(id)) {
      claimSkins(rec);
      await payOwedGold(id); // 못 넣고 남은 승급 보상이 있으면 이때 마저
    }
    return { gold: rec.gold, unlocked: [...rec.unlocked] };
  }

  /**
   * 상점 구매. item 은 서버의 목록(profileRules)에서 꺼낸 것 — 가격 · 화폐를 클라이언트가 정하지 못한다.
   * → { ok: true } | { ok: false, reason: 'owned' | 'short' | 'rejected' } | { ok: false, error: 'SHOP_SETUP_REQUIRED' }
   */
  async function shopBuy(id, item) {
    if (!(await ensureShop())) return { ok: false, error: 'SHOP_SETUP_REQUIRED' };
    const wallet = await getWallet(id);
    if (!wallet) return { ok: false, error: 'SHOP_SETUP_REQUIRED' };
    return shopSerial(id, async () => {
      const state = await readShop(id);
      if (!state) return { ok: false, error: 'SHOP_SETUP_REQUIRED' };
      const rec = users.get(id);
      const gold = item.via === 'gold' ? item.price : 0;
      const shells = item.via === 'shells' ? item.price : 0;
      if (state.unlocked.includes(item.id) || wallet.owned[item.kind]?.includes(item.id)) return { ok: false, reason: 'owned' };
      if (state.gold < gold || wallet.brass < shells) return { ok: false, reason: 'short' };
      wallet.brass -= shells; // 확인과 차감 사이에 기다림이 없다 — 참가비와 겹쳐 두 번 쓰지 못한다
      const refund = () => {
        wallet.brass += shells;
        if (shells) commitWallet(id);
      };
      if (client) {
        let row = null;
        try {
          row = await chained(id, () => buyCall({ p_user_id: id, p_item_id: item.id, p_gold_price: gold, p_shells: shells ? wallet.brass : null }, `구매(${item.id})`));
        } catch (err) {
          refund();
          markDb(err);
          throw err;
        }
        if (!row) {
          refund();
          return { ok: false, reason: 'rejected' };
        }
        rec.gold = count(row.gold_bullets);
        rec.unlocked = cleanUnlocked(row.unlocked_items);
      } else {
        rec.gold -= gold;
        rec.unlocked = [...rec.unlocked, item.id];
      }
      claimSkins(rec); // 스킨이면 지갑의 보유 목록에 (장착은 지갑의 equip)
      rec.updatedAt = now();
      markDirty();
      return { ok: true };
    });
  }

  /** 관리자 지급: 아이디의 계정에 골드 불릿을 더한다 → { ok: true, username, nickname, gold } | { ok: false, error: 'SHOP_SETUP_REQUIRED' | 'USER_NOT_FOUND' } */
  async function grantGold(username, amount) {
    if (!(await ensureShop())) return { ok: false, error: 'SHOP_SETUP_REQUIRED' };
    let id = byUsername.get(username) ?? null;
    let nickname = users.get(id)?.nickname ?? null;
    if (client) {
      const res = check(await client.from(TABLE).select('user_id, username, nickname').eq('username', username).maybeSingle(), `지급 대상 확인(${username})`);
      markDb(null);
      id = res.data?.user_id ?? null;
      nickname = res.data?.nickname ?? null;
    }
    if (!id) return { ok: false, error: 'USER_NOT_FOUND' };
    return shopSerial(id, async () => {
      const res = await addGold(id, amount, username);
      return res.ok ? { ok: true, username, nickname, gold: res.gold } : res;
    });
  }

  /** 골드 계좌에 더한다 (상점 줄 안에서 부른다 — 관리자 지급 · 티어 승급 보상이 같이 쓴다) → { ok: true, gold } | { ok: false, error: 'USER_NOT_FOUND' } */
  async function addGold(id, amount, label = id) {
    const rec = users.get(id);
    let gold;
    if (client) {
      gold = await chained(id, async () => {
        const res = check(await client.rpc('grant_gold_bullets', { p_user_id: id, p_amount: amount }), `골드 지급(${label})`);
        markDb(null);
        return res.data;
      });
      if (!Number.isFinite(gold)) return { ok: false, error: 'USER_NOT_FOUND' };
    } else {
      if (!rec) return { ok: false, error: 'USER_NOT_FOUND' };
      gold = count((rec.gold ?? 0) + amount);
      markDirty();
    }
    if (rec) rec.gold = gold;
    return { ok: true, gold };
  }

  /**
   * 티어 승급으로 지갑에 적어 둔 '받을 골드 불릿'(wallet.extra.tierGold.owed)을 골드 계좌에 넣고 지갑에서 지운다.
   * 넣은 뒤에 지우므로 도중에 실패해도 금액은 지갑에 남아 다음 상점 요청 · 승급 때 다시 시도한다. 상점을 쓸 수 없으면(DB 에 SHOP_SQL 전) 그대로 둔다.
   * → 넣은 금액 (없거나 못 넣으면 0)
   */
  async function payOwedGold(id) {
    const owed = users.get(id)?.wallet?.extra?.tierGold?.owed ?? 0;
    if (!(owed > 0) || !(await ensureShop())) return 0;
    return shopSerial(id, async () => {
      const record = users.get(id)?.wallet?.extra?.tierGold;
      const amount = record?.owed ?? 0;
      if (!(amount > 0)) return 0; // 앞선 요청이 이미 넣었다
      try {
        const res = await addGold(id, amount, `티어 승급 보상(${users.get(id)?.nickname ?? id})`);
        if (!res.ok) return 0;
        record.owed = Math.max(0, record.owed - amount);
        commitWallet(id);
        return amount;
      } catch (err) {
        markDb(err);
        onError(err);
        return 0;
      }
    });
  }

  /** 판 결과 한 번 기록 (MMR_RULE) → 갱신된 기록 | null(모르는 유저). 캐시는 바로 고치고 DB 에는 차례로 쓴다 */
  function recordResult(id, won) {
    const rec = users.get(id);
    if (!rec) return null;
    applyResult(rec, won);
    rec.updatedAt = now();
    board.at = -Infinity; // 순위가 바뀌었을 수 있다
    const m = meta.get(id);
    if (m) queue(m, () => upsert(rec));
    markDirty();
    keepEarned(rec);
    return rec;
  }

  /**
   * 한 판의 결과를 승자 · 패자 두 계정에 한꺼번에 기록한다 (랭킹전 정산 — 정상 종료 · 항복 · 부전승 모두) → { winner, loser } | null(모르는 유저 · 같은 계정)
   * 메모리는 둘 다 한 번에(동기) 고치고, DB 는 두 행을 요청 하나(upsert 배열 = SQL 문 하나)로 써서 '승자만 올라가고 패자는 그대로인' 중간 상태가 남지 않게 한다.
   * 두 계정의 앞선 쓰기가 모두 끝난 뒤에 쓰고, 그 쓰기가 끝나기 전에는 두 계정 모두 다음 쓰기를 기다린다 (계정별 쓰기 순서 유지).
   */
  function recordMatch(winnerId, loserId) {
    const win = users.get(winnerId);
    const lose = users.get(loserId);
    if (!win || !lose || win === lose) return null;
    applyResult(win, true);
    applyResult(lose, false);
    win.updatedAt = lose.updatedAt = now();
    board.at = -Infinity; // 순위가 바뀌었을 수 있다
    const mw = meta.get(winnerId);
    const ml = meta.get(loserId);
    if (client && mw && ml) {
      const run = Promise.all([mw.chain, ml.chain]).then(async () => {
        await dbReady;
        check(await client.from(TABLE).upsert([toRow(win), toRow(lose)], { onConflict: 'user_id' }), `players upsert(${win.nickname} · ${lose.nickname})`);
        markDb(null);
        board.at = -Infinity; // 바뀐 전적이 랭킹에 바로 보이게
      }).catch((err) => { markDb(err); onError(err); });
      mw.chain = ml.chain = run;
      inflight.add(run);
      run.finally(() => inflight.delete(run));
    } else {
      for (const [m, rec] of [[mw, win], [ml, lose]]) if (m) queue(m, () => upsert(rec));
    }
    markDirty();
    keepEarned(win);
    keepEarned(lose);
    return { winner: win, loser: lose };
  }

  /**
   * mmr 내림차순 상위 limit 명 (기록 객체 — id 포함, 밖으로 보낼 때는 publicView). DB 가 안 되면 메모리 캐시로.
   * 계정이고 랭킹전을 1판 이상 둔 유저(wins + losses > 0)만 — 로비에만 들렀다 간 계정(1000점) · 예전 행이 순위를 채우지 않게.
   */
  async function leaderboard(limit = 10) {
    await schemaReady;
    if (client) {
      if (board.rows && now() - board.at < BOARD_CACHE_MS) return board.rows;
      try {
        let query = client.from(TABLE).select([COLUMNS, profileReady && PROFILE_COLUMNS, shopReady && 'frame_id'].filter(Boolean).join(', ')).or('wins.gt.0,losses.gt.0'); // wins + losses > 0 (둘 다 0 이상이라 같은 뜻)
        if (accountReady) query = query.not('username', 'is', null); // 계정만
        const res = check(await query.order('mmr', { ascending: false }).order('wins', { ascending: false }).limit(limit), 'players leaderboard');
        markDb(null);
        const rows = (res.data ?? []).map((row) => (meta.get(row.user_id) && users.get(row.user_id)) || { id: row.user_id, nickname: row.nickname, ...fromRow(row), ...profileFromRow(row) }); // 캐시가 더 최신
        board = { at: now(), rows: rows.filter(hasPlayed).sort(byRank) };
        return board.rows;
      } catch (err) {
        markDb(err);
        onError(err);
      }
    }
    return [...users.values()].filter((r) => r.username && hasPlayed(r)).sort(byRank).slice(0, limit);
  }

  /** 이 계정의 랭킹 순위 (1부터) | null(랭킹전 0판 · 모르는 계정) | undefined(DB 확인 실패 — 응답에서 빠져 화면은 '-'). 앞선 전적 쓰기를 기다리려면 ready(id) 뒤에 부른다 */
  async function rankOf(id) {
    await schemaReady;
    const rec = users.get(id);
    if (!rec?.username || !hasPlayed(rec)) return null;
    if (client) {
      try {
        const others = () => { // TOP 10 과 같은 대상 (나는 빼고 센다)
          const query = client.from(TABLE).select('user_id', { count: 'exact', head: true }).or('wins.gt.0,losses.gt.0').neq('user_id', id);
          return accountReady ? query.not('username', 'is', null) : query;
        };
        const [higher, tied] = await Promise.all([others().gt('mmr', rec.mmr), others().eq('mmr', rec.mmr).gt('wins', rec.wins)]);
        check(higher, '순위 확인(MMR)');
        check(tied, '순위 확인(승수)');
        markDb(null);
        return 1 + (higher.count ?? 0) + (tied.count ?? 0);
      } catch (err) {
        markDb(err);
        onError(err);
        return undefined;
      }
    }
    return 1 + [...users.values()].filter((r) => r.id !== id && r.username && hasPlayed(r) && byRank(r, rec) < 0).length;
  }

  /** 지금까지 바뀐 내용을 바로 쓴다 (파일 · DB 진행 중인 쓰기까지 기다린다) */
  async function flush() {
    clearTimeout(timer);
    timer = null;
    await save();
    await Promise.allSettled([...inflight]);
  }

  /** 서버를 닫을 때: 남은 변경을 쓰고 더는 저장하지 않는다 */
  async function close() {
    await flush();
    closed = true;
  }

  return {
    signup,
    checkNickname,
    login,
    authenticate,
    rename: renameAccount,
    setProfile,
    shopState,
    shopBuy,
    grantGold,
    payOwedGold,
    rankOf,
    ready: (id) => meta.get(id)?.chain ?? Promise.resolve(), // 그 유저의 DB 쓰기가 지금까지 줄 선 것까지 다 끝날 때 (메모리 모드면 바로)
    get: (id) => users.get(id) ?? null,
    recordResult,
    recordMatch,
    getWallet,
    commitWallet,
    walletNow: (id) => users.get(id)?.wallet ?? null, // 이미 불러온 지갑 (판 진행 중 동기로 쓴다 — 소켓 로그인 때 getWallet 으로 미리 불러 둔다)
    leaderboard,
    // /healthz — 어디에 저장 중인지 · 마지막 DB 작업 성공 여부 · 마지막 DB 오류 · 접속 중인 Supabase 주소(키 제외) · 계정 사용 가능 여부
    health: () => ({
      storage: db ? (client ? 'supabase' : 'memory') : (file ? 'file' : 'memory'),
      dbOk,
      dbError,
      dbHost: db ? (() => { try { return new URL(SUPABASE_URL).host; } catch { return `잘못된 URL: ${String(SUPABASE_URL).slice(0, 60)}`; } })() : null,
      accountReady, // 회원가입 · 로그인 가능 (DB 면 계정 컬럼 · 인덱스가 있어야 true)
      walletReady, // 서버 지갑 가능 (DB 면 지갑 컬럼(WALLET_SQL)이 있어야 true — false 면 탄피 · 스킨은 이 기기에 저장)
      profileReady, // 아바타 · 한 줄 소개 저장 가능 (DB 면 프로필 컬럼(PROFILE_SQL)이 있어야 true)
      shopReady, // 상점 · 골드 불릿 가능 (DB 면 SHOP_SQL 이 있어야 true)
      gunSkinReady: gunSkinMirror.ready, // players.gun_skin_id 에 장착 총을 적는가 (DB 면 GUN_SKIN_SQL 이 있어야 true — false 여도 장착 · 대전은 그대로)
      finisherReady: finisherMirror.ready, // players.finisher_id 에 장착 킬 연출을 적는가 (FINISHER_SQL)
      authSecret: Boolean(authSecret), // AUTH_SECRET 설정 여부 (값은 내보내지 않는다)
    }),
    publicView: publicRecord,
    size: () => users.size,
    flush,
    close,
  };
}
