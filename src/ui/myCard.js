/**
 * ODD ROULETTE - 내 프로필의 아바타 · 한 줄 소개 (이 기기의 거울). 원본은 서버(Supabase players.avatar_id · bio)다.
 *
 *   myLook()          지금 계정의 { avatarId, frameId, bio } — 손님 · 아직 받은 적 없는 계정은 기본 아바타 · 기본 프레임 · 빈 소개
 *   rememberLook(r)   서버가 준 내 기록(로그인 · register_player · 저장 응답의 me)을 이 기기에 → 바뀌었으면 true (document 'lastchamber:look-changed')
 */

import { userSession } from './session.js';
import { cleanAvatarId, cleanBio, cleanFrameId, DEFAULT_AVATAR_ID, DEFAULT_FRAME_ID } from '../engine/profileRules.js';

export const LOOK_KEY = 'lastchamber.look';
export const LOOK_CHANGED = 'lastchamber:look-changed';

let memory = null; // 저장소를 못 쓰는 환경 — 이번 접속에서만

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(storage) {
  try {
    return JSON.parse(storage?.getItem(LOOK_KEY) ?? 'null') ?? memory;
  } catch {
    return memory;
  }
}

export function myLook({ session = userSession, storage = defaultStorage() } = {}) {
  const id = session.userId;
  const saved = read(storage);
  return id && saved?.id === id
    ? { avatarId: cleanAvatarId(saved.avatarId), frameId: cleanFrameId(saved.frameId), bio: cleanBio(saved.bio) }
    : { avatarId: DEFAULT_AVATAR_ID, frameId: DEFAULT_FRAME_ID, bio: '' };
}

export function rememberLook(record, { session = userSession, storage = defaultStorage() } = {}) {
  const id = session.userId;
  if (!id || !record || typeof record.avatarId !== 'string') return false; // 프로필을 모르는 예전 서버 응답은 무시
  const next = { id, avatarId: cleanAvatarId(record.avatarId), frameId: cleanFrameId(record.frameId), bio: cleanBio(record.bio) };
  const now = myLook({ session, storage });
  const saved = read(storage);
  if (saved?.id === id && now.avatarId === next.avatarId && now.frameId === next.frameId && now.bio === next.bio) return false;
  memory = next;
  try {
    storage?.setItem(LOOK_KEY, JSON.stringify(next));
  } catch {
    /* 저장 실패 → 이번 접속에서만 */
  }
  globalThis.document?.dispatchEvent(new CustomEvent(LOOK_CHANGED, { detail: next }));
  return true;
}
