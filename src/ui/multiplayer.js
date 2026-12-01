/**
 * ODD ROULETTE - 대전 모드 선택 & 매칭 로비
 *
 * 타이틀의 PLAY(#btn-start)를 가로채 '대전 모드 선택' 모달을 연다. 모달은 이 파일이 직접 만들어 body 에 붙이고, 스타일은 multiplayer.css.
 *
 *   · AI 딜러 대전 (연습)   모달을 닫고, 가로챘던 PLAY 클릭을 그대로 다시 흘려보낸다 → app.js 의 기존 싱글플레이 시작 코드. 로그인 없이도 된다(손님).
 *   · 온라인 랭킹전 (MMR)   로그인한 계정만 — 승 +25 · 패 −20
 *       공개 방     로비 목록(watch_rooms → room_list)에 상대를 기다리는 방이 실시간으로 보인다 (방장 닉네임 · MMR · 1/2명).
 *                   목록에서 누르면 바로 1:1 시작(join_public_room) · [공개 방 만들기](create_public_room) → 목록에 즉시 보이고 누가 들어오면 시작
 *       빠른 매칭   join_queue('free' | 'pro' | 'vip') · 보유 탄피 < 참가비면 버튼 비활성 · 대기 중 취소(leave_queue)
 *   · 친선 비밀방 (방 코드) 로그인한 계정만 — [친선 방 만들기] create_private_room → 4자리 코드 + 복사 / [방 코드로 입장] → join_private_room
 *                          목록에 보이지 않고 MMR · 전적에 반영되지 않는다 (어뷰징 방지)
 *   · match_found     로비를 닫고 window 로 'pvp:start' 만 발생시킨다. 인게임은 pvpSession.js.
 *   손님(로그인 안 함)은 랭킹전 · 친선방 칸이 잠겨 있고, 누르면 로그인 화면(window 'lastchamber:need-login')이 뜬다.
 *
 * ── 'pvp:start' 의 detail = { match, socket, serverUrl } ──
 *   match      서버의 match_found 페이로드 그대로 { code, mode, ranked, tier, fee, prize, you, token, opponent, turnMs, graceMs, resume }
 *   socket     이 매칭을 만든 Socket.io 소켓. 이 순간부터 주인은 pvpSession 이다 — 로비는 자기 리스너를 모두 떼고 손을 놓는다
 *   serverUrl  접속한 서버 주소
 *   · 이벤트는 match_found 핸들러 안에서 동기로 발생한다 (서버가 곧바로 state_update 를 이어 보내므로 pvpSession 은 리스너를 동기로 붙인다).
 *   · 참가비 차감 · 상금 지급은 여기서 하지 않는다 (match.fee / match.prize 를 pvpSession 이 쓴다). 여기서는 탄피가 부족한 테이블을 막기만 한다.
 *
 * ── 서버 주소 ──  window.LAST_CHAMBER_SERVER → 없으면 페이지를 서빙한 서버(location.origin) → file:// 같은 비 http 에서는 Render 서버(DEFAULT_SERVER).
 *   Socket.io 클라이언트는 서버가 주는 /socket.io/socket.io.js 를 처음 필요할 때 불러온다 → 서버가 꺼져 있어도 AI 딜러 대전은 영향이 없다.
 *
 * ── 서버 지갑 (src/ui/walletClient.js) ──  로그인한 계정의 탄피 · 스킨 · 출석 · 긴급 보급은 서버가 원본. 로비 상단에서 [출석 체크](한국 시간 하루 1회 · 7일 사이클)와
 *   [긴급 보급](탄피가 가장 싼 유료 테이블 참가비 미만일 때 하루 3회 +50)을 받는다. 빠른 매칭을 15초 넘게 기다리면 [AI 연습 바로가기] / [계속 대기]를 묻는다.
 *   상단에는 접속자 수 · 매칭 대기 인원이 작게 (watch_rooms 응답 + 서버가 몇 초마다 보내는 lobby_stats).
 *
 * ── 잠든 서버 깨우기 ──  무료 호스팅은 한동안 접속이 없으면 서버가 잠들고 첫 연결에 30~60초가 걸린다. 연결 시도 하나는 30초까지 기다리고,
 *   실패하면 정해진 시간(WAKE_DEADLINE_MS) 안에서 다시 시도한다 (src/ui/wake.js). 그동안 '서버를 깨우는 중입니다…' 안내가 뜬다 — 바로 에러로 접지 않는다.
 *
 * ── 초대 링크 (src/ui/invite.js) ──  친선 방을 만들면 [초대 링크 복사] → '<서버 주소>/?room=코드'. 링크로 들어온 사람은 로그인(자동 · 가입 · 수동)과
 *   소켓 연결이 모두 된 순간 그 비밀방에 입장한다 ('초대 방(코드)에 입장하는 중' 화면). 손님은 로그인 화면부터. 방이 없거나 가득 차면 안내창.
 *   방장이 링크를 보내러 다른 창 · 앱에 다녀와도 연결과 방은 그대로다 (blur · visibilitychange 에는 아무것도 하지 않는다).
 *   연결이 끊기면 서버가 방을 5분 남겨 두고, 다시 붙은 방장은 resume_room 으로 자리를 되찾는다. 끊긴 동안 들어오려는 친구는 HOST_AWAY 를 받고 기다린다.
 *
 * ── 로그인 (src/ui/session.js) ──
 *   소켓을 열 때 handshake auth 로 { token } (로그인 토큰)을 보낸다 → 서버가 확인해 이 소켓을 그 계정으로 기록한다
 *   (auth 는 함수라서 pvpSession 의 자동 재연결 때도 다시 간다). 연결 직후 register_player { token } → 내 전적 + TOP 10.
 *   서버가 토큰을 거절하면(AUTH_REQUIRED · 만료 등) 로그아웃하고 로그인 화면을 다시 연다.
 */

import { PlayerProfile, MMR as RANKED_MMR } from './storeData.js';
import { myLook, rememberLook, LOOK_CHANGED } from './myCard.js';
import { avatarNode, paintAvatar } from './avatarArt.js';
import { openOnTap } from './rankerCard.js';
import { myStanding, rememberStanding, rankText, rateText, topRank, STANDING_CHANGED } from './myStanding.js';
import { userSession } from './session.js';
import { requireLogin } from './accountApi.js';
import { retryUntil } from './wake.js';
import { sharedWallet, WALLET_CHANGED } from './walletClient.js';
import { captureInvite, peekInvite, clearInvite, cleanInviteUrl, buildInviteLink } from './invite.js';

const START_BUTTON_ID = 'btn-start';
// 예비 주소 — 보통은 serverConfig.js 가 먼저 window.LAST_CHAMBER_SERVER 를 정한다 (웹 = 지금 도메인 · 앱 = 같은 Render 주소). localhost 로 고정하지 않는다
const DEFAULT_SERVER = 'https://last-chamber-aaz9.onrender.com';
const CONNECT_TIMEOUT_MS = 30_000; // 연결 시도 하나가 기다리는 시간 — 잠든 서버가 깨어나는 동안 (예전 6초는 콜드스타트보다 짧아 에러로 끝났다)
const WAKE_DEADLINE_MS = 100_000; // 이 안에서는 실패해도 다시 시도한다
const WAKE_RETRY_GAP_MS = 2000;
const WAKE_SLOW_MS = 4000; // 이만큼 지나도 연결이 안 되면 '서버를 깨우는 중입니다…' 안내
const WAKE_TEXT = '서버를 깨우는 중입니다… (잠들어 있었다면 최대 1분쯤 걸려요)';
const ACK_TIMEOUT_MS = 8000;
const CODE_LENGTH = 4;
const COPY_RESET_MS = 1800;
const QUEUE_PROMPT_S = 15; // 빠른 매칭을 이만큼(초) 기다리면 AI 연습을 권한다

/** 빠른 매칭 테이블 — 참가비 · 상금은 server/matchmaker.js 의 QUEUE_TIERS 와 같은 값 (화면 표시와 탄피 부족 판정용, 최종 값은 서버 응답을 따른다) */
const TABLES = Object.freeze([
  Object.freeze({ tier: 'free', name: '일반 테이블', fee: 0, prize: 0 }),
  Object.freeze({ tier: 'pro', name: '프로 테이블', fee: 200, prize: 360 }),
  Object.freeze({ tier: 'vip', name: 'VIP 데스매치', fee: 1000, prize: 1800 }),
]);

const HEADINGS = Object.freeze({
  menu: ['SELECT MODE', '대전 모드 선택'],
  public: ['PUBLIC ROOM', '공개 방 — 상대를 기다리는 중'],
  room: ['FRIENDLY ROOM', '친선 비밀방 (랭킹 MMR 미반영)'],
  invite: ['INVITATION', '초대받은 비밀방'],
  queue: ['RANKED MATCH', '빠른 매칭 — 상대를 찾는 중'],
});

const ERROR_TEXT = Object.freeze({
  CONNECT_FAILED: '서버에 연결할 수 없습니다. 네트워크나 서버 상태를 확인해 주세요.',
  TIMEOUT: '서버 응답이 없습니다. 잠시 후 다시 시도해 주세요.',
  INSUFFICIENT_BRASS: '보유 탄피가 부족합니다.',
  BAD_REQUEST: '요청 형식이 올바르지 않습니다.',
  RATE_LIMITED: '요청이 너무 빠릅니다. 잠시 후 다시 시도해 주세요.',
  AUTH_REQUIRED: '로그인한 계정만 참여할 수 있어요.',
  ALREADY_IN_ROOM: '이미 다른 방에 참가 중입니다.',
  ROOM_NOT_FOUND: '방을 찾을 수 없어요 — 이미 시작됐거나 닫혔을 수 있어요.',
  ROOM_FULL: '이미 가득 찬 방이에요.',
  OWN_ROOM: '내가 만든 방이에요.',
  ACCOUNT_BUSY: '이 계정은 다른 창이나 기기에서 이미 방에 참가 중이에요. 그쪽을 먼저 닫아 주세요.',
  HOST_AWAY: '방장이 잠시 자리를 비웠어요 — 잠시 후 다시 입장해 주세요.',
  INVALID_TIER: '알 수 없는 테이블입니다.',
  SERVER_BUSY: '서버가 혼잡합니다. 잠시 후 다시 시도해 주세요.',
  SERVER_ERROR: '서버 오류가 발생했습니다.',
});

const fmt = (n) => Number(n).toLocaleString('ko-KR');
const errorText = (code) => ERROR_TEXT[code] ?? (code ? `요청을 처리하지 못했습니다. (${code})` : '알 수 없는 오류가 발생했습니다.');

// ───────── 상태 ─────────

const profile = new PlayerProfile(); // app.js · monetization.js 와 같은 localStorage 키 — 탄피 표시 · 서버 랭킹 기록으로 랭킹 전적을 맞출 때(syncRanked)만 쓴다
const PROFILE_CHANGED = 'lastchamber:profile-changed'; // monetization.js 의 PROFILE_CHANGED 와 같은 이름 — app.js 가 미니 카드 · 프로필을 다시 그린다

let sock = null; // 이번 로비 세션의 소켓 (매칭이 성사되면 pvp:start 로 넘기고 null 로 돌린다)
let session = 0; // 로비 세션 번호 — 닫히거나 끊길 때마다 올려서, 늦게 도착한 비동기 결과를 버린다
const wallet = sharedWallet();
let lastStats = null; // { online, queued } — 서버가 알려 준 접속자 수 · 매칭 대기 인원
let slowDismissed = false; // 이번 매칭 대기에서 [계속 대기]를 눌렀다
let dailyBusy = false;
const INVITE_RETRY_MS = 2000; // 방장이 자리를 비운 초대 방: 이 간격으로 다시 두드린다
const INVITE_WAIT_MS = 5 * 60_000; // 이만큼 기다려도 방장이 안 오면 그만둔다 (서버가 방을 남겨 두는 시간과 같다)
let inviteTimer = 0;
let inviteUntil = 0;
let hostedCode = null; // 내가 만들고 기다리는 친선 방 코드
let phase = 'menu'; // 'menu' | 'public'(공개 방 대기) | 'room'(비밀방 대기) | 'queue'(빠른 매칭 대기)
let busy = false; // 요청이 오가는 동안 버튼 잠금
let passThrough = false; // AI 딜러 대전이 PLAY 클릭을 다시 흘려보내는 동안만 true
let tickTimer = 0;
let tickFrom = 0;
let copyTimer = 0;
let serverRecord = null; // 서버에 기록된 내 전적 { mmr, wins, losses, streak } — register_player · get_leaderboard 응답 (이번 방문 동안 기억)
let connecting = null; // { session, promise } — 로비를 열 때의 연결과 버튼 동작이 겹쳐도 소켓은 하나만
let registered = Promise.resolve(null); // 지금 소켓의 register_player 응답 { ok, user, me, top }
let myPublicCode = null; // 내가 열어 둔 공개 방 코드 (목록에서 '내 방' 표시)
let lastRooms = []; // 마지막으로 받은 공개 방 목록

/** 로비 랭킹 티어 (서버 MMR 기준) */
const RANK_TIERS = Object.freeze([[1500, 'MASTER'], [1300, 'DIAMOND'], [1150, 'GOLD'], [1000, 'SILVER'], [0, 'BRONZE']]);
const rankTier = (mmr) => (RANK_TIERS.find(([min]) => mmr >= min) ?? RANK_TIERS.at(-1))[1];
/** 서버가 준 전적 → { mmr, wins, losses, streak, maxStreak } | null */
const asRecord = (r) => (r && ['mmr', 'wins', 'losses'].every((k) => Number.isFinite(r[k]))
  ? { mmr: r.mmr, wins: r.wins, losses: r.losses, streak: Number.isFinite(r.streak) ? r.streak : 0, maxStreak: Number.isFinite(r.maxStreak) ? r.maxStreak : 0 }
  : null);

/** 서버(Supabase players)의 내 랭킹 기록을 받았다 → 로비에 그리고, 이 기기의 랭킹 기록(티어 · 미니 카드 · 프로필)도 서버 값으로 맞춘다 */
function takeServerRecord(record) {
  serverRecord = record;
  paintMe();
  if (profile.syncRanked(record)) document.dispatchEvent(new CustomEvent(PROFILE_CHANGED));
}

// ───────── 화면 (모달을 직접 만든다) ─────────

const dialog = document.createElement('dialog');
dialog.className = 'mp-modal';
dialog.id = 'mp-lobby';
dialog.setAttribute('aria-labelledby', 'mp-title');
dialog.innerHTML = `
  <div class="mp-card">
    <header class="mp-head">
      <div>
        <p class="mp-eyebrow" data-ui="eyebrow">SELECT MODE</p>
        <h2 class="mp-title" id="mp-title" data-ui="title">대전 모드 선택</h2>
      </div>
      <button class="mp-daily-open" type="button" data-act="open-daily" hidden>출석</button>
      <button class="mp-sound" type="button" data-sound-toggle aria-pressed="false" aria-label="소리 끄기" title="소리 끄기"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-sound"></use></svg></button>
      <button class="mp-close" type="button" data-act="close" aria-label="닫기">&#10005;</button>
    </header>
    <p class="mp-online" data-ui="online" aria-live="off">접속자 수를 불러오는 중…</p>
    <!-- 내 프로필 카드: 아바타 · 닉네임 · 한 줄 소개 · 랭킹 전적 · [프로필 꾸미기] (src/ui/profileEditor.js) -->
    <section class="mp-me" aria-label="내 프로필">
      <span class="avatar mp-me-avatar" data-ui="me-avatar" aria-hidden="true"></span>
      <div class="mp-me-who">
        <p class="mp-me-line"><span class="mp-tier" data-ui="me-tier">—</span><b data-ui="me-name"></b><button class="mp-edit" type="button" data-act="edit-nick" data-ui="me-btn" aria-label="닉네임 변경">닉네임</button></p>
        <p class="mp-me-bio" data-ui="me-bio"></p>
      </div>
      <!-- 랭킹 순위 · 승률(전적)을 따로 (순위는 서버가 TOP 10 과 같은 기준으로 센다) -->
      <dl class="mp-stats" data-ui="me-stats">
        <div class="mp-stat is-rank"><dt>랭킹</dt><dd class="rank-no" data-ui="me-rank">-</dd></div>
        <div class="mp-stat"><dt>승률</dt><dd data-ui="me-rate">-</dd></div>
      </dl>
      <small data-ui="me-record"></small>
      <button class="mp-me-edit" type="button" data-act="edit-profile">프로필 꾸미기 · 상점</button>
    </section>
    <p class="mp-wallet">
      <span class="mp-cash">보유 탄피<b data-ui="brass">0</b></span>
      <!-- 유료 재화는 치장 전용 (src/ui/goldShop.js 가 서버 값으로 그린다) -->
      <span class="mp-cash is-gold" data-ui="gold-wrap" hidden>골드 불릿<b data-ui="gold">0</b><button class="gold-plus" type="button" data-act="gold-charge" aria-label="골드 불릿 충전소">+</button></span>
    </p>

    <div class="mp-view" data-ui="menu">
      <!-- 모드: AI 딜러 대전(연습 · 손님도) · 온라인 랭킹전(공개 방 · 빠른 매칭 — MMR) · 친선 비밀방(방 코드 — MMR 미반영) -->
      <!-- 평소에는 접혀 있다: 탄피가 모자랄 때의 긴급 보급 · 서버 지갑을 못 불러왔을 때의 안내만 (출석 보상은 팝업 — src/ui/attendance.js) -->
      <section class="mp-sec mp-daily" data-ui="daily" aria-label="긴급 보급 · 서버 지갑 안내" hidden>
        <button class="mp-btn mp-btn--soft" type="button" data-act="emergency" data-ui="emergency" hidden><span class="mp-btn-main" data-ui="emergency-label">긴급 보급</span></button>
        <p class="mp-hint" data-ui="daily-note"></p>
        <button class="mp-btn mp-btn--soft" type="button" data-act="wallet-retry" data-ui="wallet-retry" hidden><span class="mp-btn-main">다시 불러오기</span></button>
      </section>

      <section class="mp-sec" aria-labelledby="mp-h-solo">
        <h3 class="mp-sec-title" id="mp-h-solo">AI 딜러 대전 (연습) <small>PRACTICE</small></h3>
        <button class="mp-btn mp-btn--solo" type="button" data-act="solo" data-ui="solo" autofocus>
          <span class="mp-btn-main">딜러와 승부하기</span><span class="mp-btn-sub">즉시 시작 · 랭킹 MMR 미반영</span>
        </button>
      </section>

      <section class="mp-sec" aria-labelledby="mp-h-ranked">
        <h3 class="mp-sec-title" id="mp-h-ranked">온라인 랭킹전 (MMR) <small>RANKED</small></h3>
        <p class="mp-hint">공개 방 · 빠른 매칭 결과가 랭킹에 반영돼요 — 승리 MMR +${RANKED_MMR.win} · 패배 −${RANKED_MMR.loss}</p>
        <div class="mp-lock" data-ui="lock-ranked" hidden>
          <span>로그인한 계정만 참여할 수 있어요</span>
          <button class="mp-btn mp-btn--login" type="button" data-act="login">로그인 · 회원가입</button>
        </div>
        <h4 class="mp-sub">공개 방 <small data-ui="rooms-count">대기 중 0</small></h4>
        <ul class="mp-rooms" data-ui="rooms" aria-live="polite"></ul>
        <p class="mp-hint" data-ui="rooms-note">방 목록을 불러오는 중…</p>
        <button class="mp-btn" type="button" data-act="create-public" data-ui="create-public" data-online>
          <span class="mp-btn-main">공개 방 만들기</span><span class="mp-btn-sub">목록에 바로 보여요</span>
        </button>
        <h4 class="mp-sub">빠른 매칭 <small>RANDOM</small></h4>
        <div class="mp-tables">
          ${TABLES.map((t) => `
          <button class="mp-table" type="button" data-act="table" data-tier="${t.tier}" data-online>
            <span class="mp-table-name">${t.name}</span>
            <span class="mp-table-fee">${t.fee > 0 ? `${fmt(t.fee)} 탄피` : '무료'}</span>
            <span class="mp-table-note"></span>
          </button>`).join('')}
        </div>
      </section>

      <section class="mp-sec" aria-labelledby="mp-h-friend">
        <h3 class="mp-sec-title" id="mp-h-friend">친선 비밀방 (방 코드) <small>FRIENDLY</small></h3>
        <p class="mp-hint">목록에 보이지 않는 방 — 친구에게 코드를 알려 주세요 · 랭킹 MMR · 전적에 반영되지 않아요</p>
        <div class="mp-lock" data-ui="lock-friend" hidden>
          <span>로그인한 계정만 참여할 수 있어요</span>
          <button class="mp-btn mp-btn--login" type="button" data-act="login">로그인 · 회원가입</button>
        </div>
        <button class="mp-btn" type="button" data-act="create" data-ui="create" data-online>
          <span class="mp-btn-main">친선 방 만들기 (비밀방)</span><span class="mp-btn-sub">4자리 코드 발급</span>
        </button>
        <form class="mp-join" data-ui="join-form" autocomplete="off">
          <label class="mp-join-label" for="mp-code">방 코드로 입장</label>
          <div class="mp-join-row">
            <input id="mp-code" class="mp-code-input" data-ui="code-input" type="text" maxlength="${CODE_LENGTH}" inputmode="text" lang="en"
              autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="A7K9"
              aria-describedby="mp-code-hint" />
            <button class="mp-btn mp-btn--join" type="submit" data-ui="join-btn" disabled>입장</button>
          </div>
          <p class="mp-hint" id="mp-code-hint">영문 대문자 · 숫자 ${CODE_LENGTH}자리</p>
        </form>
      </section>

      <section class="mp-sec" aria-labelledby="mp-h-board">
        <h3 class="mp-sec-title" id="mp-h-board">TOP 10 랭킹 <small>LEADERBOARD</small></h3>
        <ol class="mp-board" data-ui="board"></ol>
        <p class="mp-hint" data-ui="board-note">랭킹을 불러오는 중…</p>
        <p class="mp-hint">온라인 랭킹전을 1판 이상 둔 계정만 순위에 올라요</p>
      </section>

      <p class="mp-disclaimer" data-ui="disclaimer">본 게임 내 탄피는 무상 재화이며 현금 결제·환전 및 유저 간 거래가 불가능합니다<br />골드 불릿은 치장 아이템 전용이며 대전 참가비 · 보상에 쓰거나 탄피로 바꿀 수 없습니다</p>
    </div>

    <div class="mp-view mp-wait" data-ui="public" hidden>
      <div class="mp-radar" aria-hidden="true"><i></i><i></i><i></i></div>
      <p class="mp-wait-label">공개 방을 열었어요</p>
      <p class="mp-elapsed" data-ui="public-elapsed">0:00</p>
      <p class="mp-wait-note"><span class="mp-pulse" aria-hidden="true"></span>로비 목록에서 상대가 누르면 바로 랭킹전이 시작됩니다</p>
      <button class="mp-btn mp-btn--ghost" type="button" data-act="cancel"><span class="mp-btn-main">방 닫기</span></button>
    </div>

    <div class="mp-view mp-wait" data-ui="room" hidden>
      <p class="mp-wait-label">친구에게 이 코드를 알려 주세요</p>
      <p class="mp-room-code" data-ui="room-code">----</p>
      <button class="mp-btn mp-btn--copy" type="button" data-act="copy-invite" data-ui="copy-invite">
        <span class="mp-btn-main" data-ui="copy-invite-label">초대 링크 복사</span>
      </button>
      <button class="mp-btn mp-btn--copy" type="button" data-act="copy" data-ui="copy">
        <span class="mp-btn-main" data-ui="copy-label">코드 복사</span>
      </button>
      <p class="mp-wait-note"><span class="mp-pulse" aria-hidden="true"></span>친구가 링크를 열거나 코드로 입장하면 바로 친선전이 시작됩니다 (랭킹 MMR 미반영)</p>
      <p class="mp-hint">링크를 보내러 다른 앱에 다녀와도 방은 5분 동안 유지돼요 · 이 화면으로 돌아와야 친구가 들어올 수 있어요</p>
      <button class="mp-btn mp-btn--ghost" type="button" data-act="cancel"><span class="mp-btn-main">방 닫기</span></button>
    </div>

    <!-- 초대 링크(?room=코드)로 들어온 친구: 로그인 + 서버 연결이 되면 저절로 입장한다 -->
    <div class="mp-view mp-wait" data-ui="invite" hidden>
      <div class="mp-radar" aria-hidden="true"><i></i><i></i><i></i></div>
      <p class="mp-wait-label mp-invite-text" data-ui="invite-text" role="status" aria-live="polite"></p>
      <p class="mp-hint" data-ui="invite-note"></p>
      <button class="mp-btn" type="button" data-act="invite-retry" data-ui="invite-retry" hidden><span class="mp-btn-main">다시 시도</span></button>
      <button class="mp-btn mp-btn--ghost" type="button" data-act="invite-cancel"><span class="mp-btn-main">초대 취소</span></button>
    </div>

    <div class="mp-view mp-wait" data-ui="queue" hidden>
      <div class="mp-radar" aria-hidden="true"><i></i><i></i><i></i></div>
      <p class="mp-wait-label" data-ui="queue-name">매칭 중</p>
      <p class="mp-elapsed" data-ui="elapsed">0:00</p>
      <p class="mp-wait-note" data-ui="queue-meta"></p>
      <div class="mp-slow" data-ui="slow" role="alert" hidden>
        <p>현재 대기 인원이 적습니다. AI 딜러와 바로 연습하시겠습니까?</p>
        <div class="mp-slow-row">
          <button class="mp-btn" type="button" data-act="queue-ai"><span class="mp-btn-main">AI 연습 바로가기</span></button>
          <button class="mp-btn mp-btn--ghost" type="button" data-act="queue-wait"><span class="mp-btn-main">계속 대기</span></button>
        </div>
      </div>
      <button class="mp-btn mp-btn--ghost" type="button" data-act="cancel"><span class="mp-btn-main">매칭 취소</span></button>
    </div>

    <p class="mp-status" data-ui="status" role="status" aria-live="polite"></p>
  </div>`;
document.body.append(dialog);

// 초대 방이 사라졌거나 가득 찼을 때의 안내창
const inviteFail = document.createElement('dialog');
inviteFail.id = 'invite-fail';
inviteFail.className = 'mp-alert';
inviteFail.setAttribute('role', 'alertdialog');
inviteFail.setAttribute('aria-labelledby', 'invite-fail-text');
inviteFail.innerHTML = `
  <p class="mp-alert-text" id="invite-fail-text"></p>
  <p class="mp-alert-sub">친구에게 새 초대 링크를 보내 달라고 해 주세요</p>
  <button class="mp-btn" type="button"><span class="mp-btn-main">확인</span></button>`;
inviteFail.querySelector('button').addEventListener('click', () => inviteFail.close());
document.body.append(inviteFail);

const q = (name) => dialog.querySelector(`[data-ui="${name}"]`);
const ui = {
  eyebrow: q('eyebrow'),
  title: q('title'),
  meTier: q('me-tier'),
  meName: q('me-name'),
  meBtn: q('me-btn'),
  meAvatar: q('me-avatar'),
  meBio: q('me-bio'),
  meStats: q('me-stats'),
  meRank: q('me-rank'),
  meRate: q('me-rate'),
  meRecord: q('me-record'),
  board: q('board'),
  boardNote: q('board-note'),
  brass: q('brass'),
  menu: q('menu'),
  public: q('public'),
  room: q('room'),
  queue: q('queue'),
  solo: q('solo'),
  lockRanked: q('lock-ranked'),
  lockFriend: q('lock-friend'),
  rooms: q('rooms'),
  roomsCount: q('rooms-count'),
  roomsNote: q('rooms-note'),
  createPublic: q('create-public'),
  create: q('create'),
  joinForm: q('join-form'),
  codeInput: q('code-input'),
  joinBtn: q('join-btn'),
  roomCode: q('room-code'),
  copyBtn: q('copy'),
  copyLabel: q('copy-label'),
  inviteBtn: q('copy-invite'),
  inviteLabel: q('copy-invite-label'),
  queueName: q('queue-name'),
  queueMeta: q('queue-meta'),
  slow: q('slow'),
  invite: q('invite'),
  inviteText: q('invite-text'),
  inviteNote: q('invite-note'),
  inviteRetry: q('invite-retry'),
  online: q('online'),
  daily: q('daily'),
  emergency: q('emergency'),
  emergencyLabel: q('emergency-label'),
  dailyNote: q('daily-note'),
  walletRetry: q('wallet-retry'),
  elapsed: q('elapsed'),
  publicElapsed: q('public-elapsed'),
  status: q('status'),
  tables: [...dialog.querySelectorAll('[data-tier]')].map((btn) => ({
    btn,
    table: TABLES.find((t) => t.tier === btn.dataset.tier),
    note: btn.querySelector('.mp-table-note'),
  })),
};

function say(text, tone = 'info') {
  ui.status.textContent = text;
  ui.status.dataset.tone = tone;
}

const loggedIn = () => userSession.isLoggedIn;

/** 로비 맨 위 내 프로필 카드: 아바타 · 티어 · 닉네임 · 한 줄 소개 / 랭킹 순위 | 승률(전적) / MMR · 연승 (손님이면 로그인 안내) */
function paintMe() {
  const user = userSession.user;
  const standing = user ? myStanding() : null;
  const r = user ? (standing ?? serverRecord) : null;
  const tier = r ? rankTier(r.mmr) : null;
  const look = myLook();
  paintAvatar(ui.meAvatar, look.avatarId, look.frameId);
  ui.meTier.textContent = tier ?? '—';
  ui.meTier.dataset.tier = tier?.toLowerCase() ?? '';
  ui.meName.textContent = user?.nickname ?? '손님';
  ui.meBio.textContent = !user ? '' : look.bio ? `“${look.bio}”` : '한 줄 소개를 적어 보세요';
  ui.meBtn.textContent = user ? '닉네임' : '로그인';
  ui.meBtn.dataset.act = user ? 'edit-nick' : 'login';
  ui.meBtn.setAttribute('aria-label', user ? '닉네임 변경' : '로그인 · 회원가입');
  ui.meStats.hidden = !user;
  ui.meRank.textContent = rankText(standing);
  ui.meRank.dataset.top = topRank(standing?.rank);
  ui.meRate.textContent = r ? rateText(r.wins, r.losses) : '-';
  ui.meRecord.textContent = !user ? '로그인하면 랭킹전 · 공개 방 · 친선 비밀방에 참여할 수 있어요 (AI 딜러 연습은 그대로)'
    : !r ? '대전 서버에 연결되면 랭킹전 전적이 표시돼요'
      : r.wins + r.losses > 0 ? `랭킹 MMR ${fmt(r.mmr)} · ${fmt(r.streak)}연승`
        : `랭킹 MMR ${fmt(r.mmr)} · 랭킹전을 1판 두면 순위가 생겨요`;
}

/** 손님이면 온라인 칸을 잠근다 (누르면 로그인 화면) */
function paintAccess() {
  const guest = !loggedIn();
  dialog.classList.toggle('is-guest', guest);
  ui.lockRanked.hidden = !guest;
  ui.lockFriend.hidden = !guest;
  syncControls();
}

const cell = (tag, cls, text) => {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
};

/** TOP 10 리스트: 아바타 · 닉네임 (닉네임은 사용자 입력이라 textContent 로만) */
function paintBoard(top) {
  ui.board.replaceChildren(...top.slice(0, 10).map((r) => {
    const li = document.createElement('li');
    li.className = r.isMe ? 'mp-row is-me' : 'mp-row';
    const tier = rankTier(r.mmr);
    const pill = cell('span', 'mp-tier', tier);
    pill.dataset.tier = tier.toLowerCase();
    const who = cell('span', 'mp-row-who', '');
    who.append(avatarNode(r.avatarId, 'is-sm', document, r.frameId), cell('span', 'mp-row-name', String(r.nickname ?? '')));
    const rank = cell('span', 'mp-row-rank rank-no', String(r.rank));
    rank.dataset.top = topRank(r.rank);
    li.append(rank, pill, who, cell('span', 'mp-row-mmr', fmt(r.mmr)),
      cell('span', 'mp-row-wl', `${fmt(r.wins)}승 ${fmt(r.losses)}패 · ${fmt(r.streak ?? 0)}연승`));
    openOnTap(li, r);
    return li;
  }));
  ui.boardNote.textContent = top.length ? '' : '아직 랭킹전 기록이 없어요 — 첫 승리의 주인공이 되어 보세요';
}

/** 공개 방 목록: 방장 닉네임 · 티어 · MMR · 1/2명 · [입장] — 누르면 바로 시작 (닉네임은 textContent 로만) */
function paintRooms(rooms) {
  lastRooms = Array.isArray(rooms) ? rooms.filter((r) => r && typeof r.code === 'string') : [];
  ui.roomsCount.textContent = `대기 중 ${lastRooms.length}`;
  paintOnline();
  ui.rooms.replaceChildren(...lastRooms.map((r) => {
    const mine = r.code === myPublicCode;
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = mine ? 'mp-room is-mine' : 'mp-room';
    btn.dataset.act = 'join-public';
    btn.dataset.code = r.code;
    btn.dataset.online = '';
    const mmr = Number.isFinite(r.mmr) ? r.mmr : 1000;
    const tier = rankTier(mmr);
    const pill = cell('span', 'mp-tier', tier);
    pill.dataset.tier = tier.toLowerCase();
    btn.append(
      pill,
      cell('span', 'mp-room-host', String(r.host ?? '')),
      cell('span', 'mp-room-mmr', `MMR ${fmt(mmr)}`),
      cell('span', 'mp-room-count', `${r.players ?? 1}/${r.capacity ?? 2}명 대기 중`),
      cell('span', 'mp-room-go', mine ? '내 방' : '입장'),
    );
    btn.setAttribute('aria-label', `${r.host} 님의 공개 방 · MMR ${fmt(mmr)} · ${r.players ?? 1}/${r.capacity ?? 2}명 — ${mine ? '내 방' : '눌러서 입장'}`);
    li.append(btn);
    return li;
  }));
  ui.roomsNote.textContent = lastRooms.length ? '' : '기다리는 공개 방이 없어요 — 직접 만들어 보세요';
  syncControls();
}

/** 로비를 열면 서버에 붙어 공개 방 목록 · TOP 10 · 내 전적을 가져온다. 실패해도 AI 딜러 대전은 그대로 */
async function refreshLobby() {
  const mine = session;
  ui.boardNote.textContent = '랭킹을 불러오는 중…';
  ui.roomsNote.textContent = '방 목록을 불러오는 중…';
  try {
    await ensureSocket();
    if (mine !== session) return;
    const watched = await request('watch_rooms'); // 이 소켓을 로비 채널에 — 이후 room_list 가 바뀔 때마다 온다
    if (mine !== session) return;
    if (watched.ok) {
      lastStats = { online: watched.online, queued: watched.queued };
      paintRooms(watched.rooms);
    }
    let res = await registered; // 연결 즉시 보낸 register_player 의 응답 = 내 전적 + TOP 10
    if (mine !== session) return;
    if (!res?.top) res = await request('get_leaderboard'); // 손님이거나 등록이 실패했으면 랭킹만
    if (mine !== session) return;
    if (!res.ok || !Array.isArray(res.top)) throw new Error(res.error ?? 'BAD_RESPONSE');
    const me = asRecord(res.me);
    if (loggedIn()) {
      rememberLook(res.me);
      rememberStanding(res.me);
    }
    if (me && loggedIn()) takeServerRecord(me);
    paintBoard(res.top);
  } catch (err) {
    if (mine !== session || err?.message === 'CANCELLED') return;
    ui.board.replaceChildren();
    ui.boardNote.textContent = '랭킹을 불러오지 못했어요 · 서버 연결을 확인해 주세요';
    ui.roomsNote.textContent = '방 목록을 불러오지 못했어요 · 서버 연결을 확인해 주세요';
  }
}

/** 요청 중이거나 탄피가 모자란 버튼을 잠근다 (AI 딜러 · 닫기는 언제나 열어 둔다 — 빠져나갈 길). 손님이면 온라인 버튼은 눌러도 로그인 화면으로 */
function syncControls() {
  const brass = profile.brass;
  ui.brass.textContent = fmt(brass);
  for (const { btn, table, note } of ui.tables) {
    const short = brass < table.fee;
    btn.disabled = busy || (loggedIn() && short);
    btn.classList.toggle('is-short', short);
    note.textContent = short ? `탄피 ${fmt(table.fee - brass)} 부족` : table.prize > 0 ? `승자 상금 ${fmt(table.prize)}` : '참가비 없음';
  }
  ui.createPublic.disabled = busy;
  ui.create.disabled = busy;
  ui.codeInput.disabled = busy || !loggedIn();
  ui.joinBtn.disabled = busy || !loggedIn() || ui.codeInput.value.length !== CODE_LENGTH;
  for (const btn of ui.rooms.querySelectorAll('button')) btn.disabled = busy || btn.classList.contains('is-mine');
}

function setBusy(on) {
  busy = on;
  dialog.classList.toggle('is-busy', on);
  syncControls();
}

function setPhase(next) {
  phase = next;
  ui.menu.hidden = next !== 'menu';
  ui.public.hidden = next !== 'public';
  ui.room.hidden = next !== 'room';
  ui.queue.hidden = next !== 'queue';
  ui.invite.hidden = next !== 'invite';
  if (next !== 'invite') clearTimeout(inviteTimer);
  if (next !== 'room') hostedCode = null;
  [ui.eyebrow.textContent, ui.title.textContent] = HEADINGS[next];
  if (next === 'queue') { slowDismissed = false; ui.slow.hidden = true; } // 새 대기: 안내를 처음부터
  if (next !== 'queue' && next !== 'public') stopTicker();
  if (next !== 'public') myPublicCode = null;
}

/** 메뉴로 돌아간다 (message 가 있으면 상태줄에 표시) */
function toMenu(message = '', tone = 'info') {
  setPhase('menu');
  busy = false;
  dialog.classList.remove('is-busy');
  profile.reload(); // 그새 바뀐 탄피 반영
  paintRooms(lastRooms);
  syncControls();
  say(message, tone);
  if (dialog.open) ui.solo.focus();
}

function resetUi() {
  ui.codeInput.value = '';
  ui.copyLabel.textContent = '코드 복사';
  ui.copyBtn.classList.remove('is-done');
  ui.inviteLabel.textContent = '초대 링크 복사';
  ui.inviteBtn.classList.remove('is-done');
  lastRooms = [];
  paintMe();
  paintAccess();
  toMenu();
}

function closeDialog() {
  if (dialog.open) dialog.close();
}

function startTicker(node, onSecond = null) {
  stopTicker();
  tickFrom = Date.now();
  const paint = () => {
    const s = Math.floor((Date.now() - tickFrom) / 1000);
    node.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    onSecond?.(s);
  };
  paint();
  tickTimer = setInterval(paint, 1000);
}

function stopTicker() {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = 0;
}

// ───────── 서버 연결 ─────────

function serverUrl() {
  const custom = typeof window.LAST_CHAMBER_SERVER === 'string' ? window.LAST_CHAMBER_SERVER.trim() : '';
  if (custom) return custom.replace(/\/+$/, '');
  return /^https?:$/.test(location.protocol) ? location.origin : DEFAULT_SERVER;
}

let clientLoading = null;
/** 서버가 내주는 Socket.io 클라이언트(전역 io)를 처음 필요할 때 한 번 불러온다 */
function loadSocketIoClient(base) {
  if (typeof window.io === 'function') return Promise.resolve(window.io);
  if (!clientLoading) {
    clientLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `${base}/socket.io/socket.io.js`;
      script.async = true;
      script.onload = () => (typeof window.io === 'function' ? resolve(window.io) : reject(new Error('NO_IO')));
      script.onerror = () => {
        script.remove();
        reject(new Error('LOAD_FAILED'));
      };
      document.head.append(script);
    }).catch((err) => {
      clientLoading = null; // 다음 시도에서 다시 불러온다
      throw err;
    });
  }
  return clientLoading;
}

/** handshake auth 로 보내는 로그인 토큰 — 손님이면 빈 객체 (서버는 손님 소켓으로 받는다: 목록 · 랭킹만) */
function identity() {
  const token = userSession.token;
  return token ? { token } : {};
}

/** 접속 즉시 register_player { token } → 내 전적 + TOP 10. 토큰이 거절되면 로그아웃하고 로그인 화면으로. 손님 · 실패 → null */
function registerPlayer(s) {
  const token = userSession.token;
  if (!token) return Promise.resolve(null);
  return new Promise((resolve) => {
    s.timeout(ACK_TIMEOUT_MS).emit('register_player', { token }, (err, res) => {
      if (!err && res?.error === 'AUTH_REQUIRED') { // 토큰 만료 · 서버 비밀 변경 등 → 다시 로그인
        resolve(null);
        closeDialog();
        requireLogin(userSession, '로그인이 만료됐어요. 다시 로그인해 주세요.');
        return;
      }
      if (err || !res?.ok) {
        console.warn('[ODD ROULETTE] register_player 실패', err?.message ?? res?.error);
        resolve(null);
        return;
      }
      rememberLook(res.me);
      rememberStanding(res.me);
      const record = asRecord(res.me ?? res.user);
      if (record) takeServerRecord(record);
      if (typeof res.hostedRoom === 'string' && s === sock) restoreHostedRoom(res.hostedRoom);
      resolve(res);
    });
  });
}

/** 소켓을 열고 첫 connect 까지 기다린다. 첫 시도가 실패하면 재시도 없이 접는다 (CONNECT_FAILED) */
function openSocket(io, mine) {
  return new Promise((resolve, reject) => {
    // auth 를 함수로 주면 (재)연결할 때마다 다시 읽는다 → 매칭 뒤 pvpSession 이 자동 재연결해도 지금 토큰으로 다시 인증된다
    const s = io(serverUrl(), { forceNew: true, timeout: CONNECT_TIMEOUT_MS, auth: (cb) => cb(identity()) });
    const onFail = () => {
      s.off('connect', onOk);
      s.disconnect();
      reject(new Error('CONNECT_FAILED'));
    };
    const onOk = () => {
      s.off('connect_error', onFail);
      if (mine !== session) { // 기다리는 사이 로비가 닫혔다
        s.disconnect();
        reject(new Error('CANCELLED'));
        return;
      }
      resolve(s);
    };
    s.once('connect', onOk);
    s.once('connect_error', onFail);
  });
}

/** 이 로비 세션의 소켓 — 연결 중이면 그 연결을 같이 기다린다 (동시에 불려도 소켓을 둘 만들지 않는다) */
function ensureSocket() {
  if (sock) return Promise.resolve(sock);
  if (connecting?.session !== session) {
    const mine = session;
    const promise = connectSocket(mine).finally(() => { if (connecting?.promise === promise) connecting = null; });
    connecting = { session: mine, promise };
  }
  return connecting.promise;
}

async function connectSocket(mine) {
  let woke = false;
  const s = await retryUntil(async () => { // 소켓 클라이언트 스크립트도 서버가 내려 주므로 잠든 서버에서는 이것부터 실패할 수 있다 — 둘을 한 시도로 묶어 다시 시도
    let io;
    try {
      io = await loadSocketIoClient(serverUrl());
    } catch {
      throw new Error('CONNECT_FAILED');
    }
    if (mine !== session) throw new Error('CANCELLED');
    return openSocket(io, mine);
  }, {
    deadlineMs: WAKE_DEADLINE_MS,
    gapMs: WAKE_RETRY_GAP_MS,
    slowMs: WAKE_SLOW_MS,
    shouldStop: () => mine !== session, // 로비를 닫았으면 더 시도하지 않는다
    onSlow: () => {
      if (mine !== session) return;
      woke = true;
      say(WAKE_TEXT);
      ui.roomsNote.textContent = WAKE_TEXT;
      ui.boardNote.textContent = WAKE_TEXT;
    },
  });
  if (woke && mine === session) say(''); // 깨어났다 — 안내를 거둔다 (이어지는 동작이 자기 문구를 쓴다)
  sock = s;
  s.on('match_found', onMatchFound);
  s.on('room_closed', onRoomClosed);
  s.on('room_list', onRoomList);
  s.on('lobby_stats', onLobbyStats);
  s.on('disconnect', onDisconnect);
  registered = registerPlayer(s); // 연결 즉시 로그인 확인 — 방 만들기 · 매칭 요청은 서버가 토큰 확인을 기다렸다 처리한다
  return s;
}

function detach(s) {
  s.off('match_found', onMatchFound);
  s.off('room_closed', onRoomClosed);
  s.off('room_list', onRoomList);
  s.off('lobby_stats', onLobbyStats);
  s.off('disconnect', onDisconnect);
}

/** 로비 세션을 끝낸다 — 소켓을 끊으면 서버가 대기열 · 기다리던 방(공개 방은 목록에서도)을 알아서 정리한다 */
function disposeSocket() {
  session += 1;
  const s = sock;
  sock = null;
  if (!s) return;
  detach(s);
  if (phase === 'room' && s.connected) s.emit('leave_room'); // 연결만 끊으면 서버는 방장이 잠깐 비운 줄 알고 방을 남겨 둔다
  s.disconnect();
}

/** 이벤트 한 번 보내고 ack 를 기다린다. 항상 resolve 한다: { ok: true, ... } | { ok: false, error } */
function request(event, payload) {
  return new Promise((resolve) => {
    if (!sock) {
      resolve({ ok: false, error: 'CONNECT_FAILED' });
      return;
    }
    const args = payload === undefined ? [] : [payload];
    sock.timeout(ACK_TIMEOUT_MS).emit(event, ...args, (err, res) => {
      resolve(err ? { ok: false, error: 'TIMEOUT' } : (res ?? { ok: false, error: 'SERVER_ERROR' }));
    });
  });
}

/**
 * 서버에 보내는 내 프로필 (서버가 같은 모양으로 다시 걸러 낸다 — cleanProfile). 코스메틱은 지금 화면에 적용되는 조합이다.
 * 닉네임 · MMR 은 서버가 계정 값으로 덮어쓴다 → 상대 화면의 이름표와 서버 기록이 같은 이름 · 점수가 된다.
 */
function buildProfile() {
  profile.reload();
  const loadout = profile.activeLoadout();
  return {
    nickname: userSession.user?.nickname ?? profile.nickname,
    mmr: profile.mmr,
    tier: profile.tier.id,
    cosmetics: { gun: loadout.gun, table: loadout.table, flame: loadout.flame, taunt: profile.equippedTaunt },
  };
}

// ───────── 서버 이벤트 ─────────

function onMatchFound(match) {
  const s = sock;
  if (!s || !match || typeof match !== 'object') return;
  // 화면이 어느 단계였든 서버가 매칭을 확정했으면 따른다 (취소를 누른 바로 그 순간에 성사된 경우 포함)
  if (match.code === peekInvite()) finishInvite(); // 초대 방에 들어갔다 (ack 보다 match_found 가 먼저 온다)
  if (inviteFail.open) inviteFail.close();
  detach(s);
  sock = null;
  session += 1;
  stopTicker();
  closeDialog();
  window.dispatchEvent(new CustomEvent('pvp:start', { detail: { match, socket: s, serverUrl: serverUrl() } }));
}

function onRoomList(payload) {
  if (dialog.open) paintRooms(payload?.rooms);
}

function onRoomClosed(info) {
  if (phase !== 'room' && phase !== 'public') return;
  toMenu(info?.reason === 'EXPIRED' ? '방이 만료되어 닫혔습니다. 다시 만들어 주세요.' : '방이 닫혔습니다.', 'error');
}

function onDisconnect(reason) {
  if (reason === 'io client disconnect') return; // 우리가 끊은 것
  if (phase === 'room' && hostedCode && sock) { // 친선 대기 방의 방장: 서버가 방을 잠시 남겨 둔다 → 다시 연결해 받는다
    const s = sock;
    say('연결이 잠시 끊겼어요 — 방을 다시 잇는 중…');
    s.once('connect', () => { if (s === sock) resumeHostRoom(); });
    if (reason === 'io server disconnect') s.connect(); // 서버가 끊은 경우는 저절로 다시 붙지 않는다
    return;
  }
  disposeSocket(); // 끊긴 사이 서버가 대기열 · 방을 이미 정리했다 → 처음부터
  toMenu('서버와 연결이 끊어졌습니다. 다시 시도해 주세요.', 'error');
}

// ───────── 동작 ─────────

// ───────── 접속자 · 출석 체크 · 긴급 보급 · 대기 안내 ─────────

function onLobbyStats(stats) {
  if (!stats || typeof stats !== 'object') return;
  lastStats = { online: stats.online, queued: stats.queued };
  paintOnline();
}

/** 상단의 작은 한 줄: 온라인 접속자 · 매칭 대기 · 기다리는 공개 방 */
function paintOnline() {
  if (!lastStats || !Number.isFinite(lastStats.online)) return;
  const queued = Number.isFinite(lastStats.queued) ? ` · 매칭 대기 ${fmt(lastStats.queued)}명` : '';
  ui.online.textContent = `온라인 ${fmt(lastStats.online)}명${queued} · 공개 방 ${fmt(lastRooms.length)}개`;
}

/** 긴급 보급(탄피가 가장 싼 참가비보다 적을 때) · 서버 지갑 오류 안내. 손님이거나 알릴 것이 없으면 접어 둔다 */
function paintDaily() {
  const state = wallet.state;
  const failed = loggedIn() && !state ? wallet.lastError : null; // 로그인했는데 서버 지갑을 못 불러왔다 — 말없이 넘어가지 않고 이유를 보인다
  profile.reload();
  const em = loggedIn() ? state?.emergency : null;
  const needs = Boolean(em) && profile.brass < em.minFee;
  ui.daily.hidden = !needs && !failed;
  ui.emergency.hidden = !needs;
  ui.walletRetry.hidden = !failed;
  ui.dailyNote.textContent = failed ? `출석 · 보급 정보를 불러오지 못했어요 (${failed}) — 잠시 뒤에 다시 불러와 주세요` : '';
  if (!needs) return;
  ui.emergency.disabled = dailyBusy || em.left <= 0;
  ui.emergencyLabel.textContent = em.left > 0 ? `긴급 보급 +${em.amount} 탄피 · 오늘 ${em.left}/${em.perDay}회 남음` : '오늘 긴급 보급을 모두 받았어요';
}

/** 로비를 열 때 서버 지갑으로 거울을 맞추고(탄피 · 스킨 · 오늘의 출석 상태) 화면을 그린다 */
function refreshWallet() {
  if (!loggedIn()) return;
  wallet.sync().then(() => {
    if (!dialog.open) return;
    profile.reload();
    syncControls();
    paintDaily();
  });
}

async function onEmergency() {
  if (dailyBusy || needLogin()) return;
  dailyBusy = true;
  paintDaily();
  const res = await wallet.emergency();
  dailyBusy = false;
  if (res.ok) say(`긴급 보급 +${res.amount} 탄피 — 오늘 ${res.left}번 더 받을 수 있어요`, 'ok');
  else if (res.error === 'LIMIT_REACHED') say('오늘 긴급 보급을 모두 받았어요', 'error');
  else if (res.error === 'NOT_ELIGIBLE') say('탄피가 충분하면 긴급 보급을 받을 수 없어요', 'error');
  else say('서버에 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요', 'error');
  profile.reload();
  syncControls();
  paintDaily();
}

/** 빠른 매칭을 QUEUE_PROMPT_S 초 넘게 기다리면 AI 연습을 권한다 (한 번 거절하면 이번 대기에서는 다시 묻지 않는다) */
function promptSlowQueue(seconds) {
  if (phase !== 'queue' || slowDismissed || seconds < QUEUE_PROMPT_S || !ui.slow.hidden) return;
  ui.slow.hidden = false;
  ui.slow.querySelector('[data-act="queue-ai"]')?.focus({ preventScroll: true });
}

document.addEventListener(WALLET_CHANGED, () => {
  profile.reload();
  if (dialog.open) {
    syncControls();
    paintDaily();
  }
});

/** 로비를 연다 (이미 열려 있으면 그대로) — PLAY 가로채기 · 가입 직후 · 초대 입장이 같이 쓴다 */
function openLobby() {
  if (dialog.open) return;
  resetUi();
  dialog.showModal();
  refreshLobby();
  refreshWallet();
  rulesFirst(); // 처음 하는 사람에게는 로비 위에 룰 팝업 (대전을 고르기 전에)
}

/** 처음 하는 사람의 룰 팝업(app.js)을 거쳐 next 를 부른다 — 이미 본 사람은 곧바로 */
function rulesFirst(next) {
  window.dispatchEvent(new CustomEvent('lastchamber:rules-first', { detail: { next } }));
}

// ───────── 초대 링크로 입장 ─────────
// 조건 두 가지가 모두 갖춰진 순간에만 입장한다: ① 로그인 완료(자동 로그인 · 가입 · 로그인) ② 소켓 연결(socket.connected).
// 보관한 코드(sessionStorage 'pending_invite_room')는 입장에 성공했거나 · 방이 없다고 확인됐거나 · 사용자가 그만뒀을 때에만 지운다.

/** 지금이 초대 입장을 시작해도 되는 때인가 (게임 중 · 결과 화면이 아니라 타이틀이나 로비) */
function inviteScreenReady() {
  const title = document.getElementById('start-modal');
  return dialog.open || Boolean(title?.open); // 판 결과 오버레이가 떠 있는 동안에는 타이틀이 닫혀 있다
}

/** 보관해 둔 초대 코드가 있으면 그 친선 비밀방 입장을 시작한다 → 맡았으면 true */
function joinInvite() {
  const code = peekInvite();
  if (!code || !loggedIn() || !inviteScreenReady()) return false;
  openLobby();
  if (phase === 'invite') return true; // 이미 시도 중
  if (phase !== 'menu' || busy) return false;
  setPhase('invite');
  say('');
  paintInviteState(`초대 방(코드: ${code})에 입장하는 중...`);
  rulesFirst(() => { // 들어가면 바로 판이 시작된다 → 처음 하는 사람은 룰을 읽은 뒤에 입장
    if (phase !== 'invite') return; // 그새 그만뒀다
    inviteUntil = Date.now() + INVITE_WAIT_MS;
    attemptInvite(code);
  });
  return true;
}

function paintInviteState(text, note = '', canRetry = false) {
  ui.inviteText.textContent = text;
  ui.inviteNote.textContent = note;
  ui.inviteRetry.hidden = !canRetry;
}

async function attemptInvite(code) {
  const mine = session;
  const alive = () => mine === session && phase === 'invite';
  clearTimeout(inviteTimer);
  paintInviteState(`초대 방(코드: ${code})에 입장하는 중...`);
  try {
    await ensureSocket(); // 'connect' 가 올 때까지 기다린다 (잠든 서버면 깨우며 다시 시도)
  } catch {
    if (alive()) paintInviteState(`초대 방(코드: ${code})에 아직 들어가지 못했어요`, '서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.', true);
    return;
  }
  if (!alive()) return;
  const s = sock;
  if (!s.connected) { // 그새 끊겼다 → 다시 붙는 즉시
    s.once('connect', () => { if (s === sock && phase === 'invite') attemptInvite(code); });
    return;
  }
  const res = await request('join_private_room', { code, profile: buildProfile() });
  if (!alive()) return; // match_found 가 먼저 왔거나 그만뒀다
  if (res.ok) {
    finishInvite();
    paintInviteState('입장했습니다. 친선전을 시작합니다…'); // match_found 가 곧 도착해 로비가 닫힌다
    return;
  }
  if (res.error === 'HOST_AWAY' && Date.now() < inviteUntil) {
    paintInviteState(`초대 방(코드: ${code})에 입장하는 중...`, '방장이 잠시 자리를 비웠어요 — 돌아오는 대로 저절로 입장해요');
    inviteTimer = setTimeout(() => { if (alive()) attemptInvite(code); }, INVITE_RETRY_MS);
    return;
  }
  if (['ROOM_NOT_FOUND', 'ROOM_FULL', 'OWN_ROOM', 'HOST_AWAY'].includes(res.error)) {
    failInvite(res.error);
    return;
  }
  if (res.error === 'AUTH_REQUIRED') { // 토큰이 만료됐다 → 다시 로그인하면 이어서 입장 (코드는 그대로)
    closeDialog();
    requireLogin(userSession, '로그인이 만료됐어요. 다시 로그인하면 초대 방에 입장해요.');
    return;
  }
  paintInviteState(`초대 방(코드: ${code})에 아직 들어가지 못했어요`, errorText(res.error), true);
}

/** 초대를 마쳤다 (입장 · 실패 확인 · 취소): 보관한 코드와 주소창의 ?room= 을 지운다 */
function finishInvite() {
  clearTimeout(inviteTimer);
  clearInvite();
  cleanInviteUrl();
}

function failInvite(error) {
  finishInvite();
  toMenu();
  inviteFail.querySelector('.mp-alert-text').textContent = error === 'OWN_ROOM' ? '내가 만든 초대 방이에요 — 이 링크는 친구에게 보내 주세요.' : '이미 종료되었거나 존재하지 않는 초대 방입니다.';
  inviteFail.querySelector('.mp-alert-sub').hidden = error === 'OWN_ROOM';
  if (!inviteFail.open) inviteFail.showModal();
}

function cancelInvite() {
  finishInvite();
  toMenu('초대 입장을 취소했어요.');
}

// ───────── 친선 방 방장이 자리를 비웠다 돌아옴 ─────────

/** 서버가 '이 계정이 만들어 두고 끊긴 방' 을 알려 줬다 → 대기 화면을 다시 열고 자리를 받는다 */
function restoreHostedRoom(code) {
  if (phase !== 'menu' || busy || !dialog.open || peekInvite()) return;
  ui.roomCode.textContent = code;
  ui.copyLabel.textContent = '코드 복사';
  ui.inviteLabel.textContent = '초대 링크 복사';
  setPhase('room');
  hostedCode = code;
  say('만들어 둔 방으로 돌아왔어요', 'ok');
  resumeHostRoom();
}

/**
 * 방장이 자리를 되찾는다 — 연결이 끊겼다 다시 붙었을 때, 또는 같은 계정으로 다시 들어와 기존 방이 있을 때 (서버의 resume_room 은 여러 번 불러도 안전).
 * 대기 방이면 그대로, 그새 판이 시작됐으면 서버가 match_found 를 다시 보내 게임 화면으로 넘어간다.
 * 방을 접는 근거는 resume_room 의 '없는 방' 답 하나뿐이다 — 시간 초과 · 끊김이면 다음 연결 때 다시 한다.
 */
async function resumeHostRoom() {
  const code = hostedCode;
  if (!code || phase !== 'room' || !sock?.connected) return; // 끊겨 있으면 'connect' 가 다시 부른다
  const res = await request('resume_room', { code });
  if (phase !== 'room' || hostedCode !== code || !sock) return; // 그새 match_found 로 게임이 시작됐거나 방을 닫았다
  if (res.ok) {
    if (res.status === 'over') { toMenu('자리를 비운 사이 판이 끝났어요.', 'error'); return; }
    say('');
    return;
  }
  if (res.error === 'ROOM_NOT_FOUND') toMenu('방이 만료되어 닫혔습니다. 다시 만들어 주세요.', 'error');
}

/** 가입 · 로그인 직후 (loginGate.js): 초대 링크가 있으면 그 방으로, 새로 가입했다면 로비로 */
window.addEventListener('lastchamber:signed-in', (e) => {
  if (!loggedIn()) return;
  if (joinInvite()) return;
  if (e?.detail?.created) openLobby();
});

/** 시작 화면의 [바로 해 보기] (loginGate.js): 로비를 거치지 않고 AI 딜러 판 */
window.addEventListener('lastchamber:play-solo', () => startSolo());

/** 온라인 대전은 로그인한 계정만 — 손님이면 로그인 화면을 부르고 false */
function needLogin() {
  if (loggedIn()) return false;
  window.dispatchEvent(new CustomEvent('lastchamber:need-login', { detail: { message: '랭킹전 · 공개 방 · 친선 비밀방은 로그인한 계정으로 참여할 수 있어요' } }));
  return true;
}

/**
 * 서버가 필요한 동작을 한 번에 하나씩 돌린다 (연결 → action). action 이 true 를 돌려주면 버튼 잠금을 유지한다.
 * 로비가 도중에 닫히면(session 변경) 결과는 화면에 반영하지 않는다.
 */
async function run(action) {
  if (busy || needLogin()) return;
  const mine = session;
  let keepBusy = false;
  setBusy(true);
  if (!sock) say('서버에 연결하는 중…');
  try {
    await ensureSocket();
    if (mine !== session) return;
    keepBusy = (await action()) === true;
  } catch (err) {
    if (mine !== session) return;
    const code = err instanceof Error ? err.message : '';
    if (code === 'AUTH_REQUIRED') { // 토큰이 서버에서 거절됐다 → 다시 로그인
      closeDialog();
      requireLogin(userSession, '로그인이 만료됐어요. 다시 로그인해 주세요.');
      return;
    }
    say(errorText(code), 'error');
  } finally {
    if (mine === session && !keepBusy) setBusy(false);
  }
}

function startSolo() {
  closeDialog();
  disposeSocket();
  passThrough = true; // 우리가 가로챈 PLAY 를 그대로 다시 누른다 → app.js 의 기존 시작 코드
  try {
    document.getElementById(START_BUTTON_ID)?.click();
  } finally {
    passThrough = false;
  }
}

/** [공개 방 만들기] → 로비 목록에 즉시 보이고, 누가 들어오면 match_found 로 시작 */
function createPublicRoom() {
  run(async () => {
    say('공개 방을 여는 중…');
    const res = await request('create_public_room', { profile: buildProfile() });
    if (!res.ok) throw new Error(res.error);
    setPhase('public');
    myPublicCode = res.code;
    startTicker(ui.publicElapsed);
    say('');
    ui.public.querySelector('[data-act="cancel"]').focus();
  });
}

/** 목록에서 공개 방을 눌렀다 → 바로 1:1 시작 */
function joinPublicRoom(code) {
  run(async () => {
    say('공개 방에 입장하는 중…');
    const res = await request('join_public_room', { code, profile: buildProfile() });
    if (!res.ok) {
      if (res.error === 'ROOM_NOT_FOUND' || res.error === 'ROOM_FULL') paintRooms(lastRooms.filter((r) => r.code !== code)); // 그새 시작됐거나 닫힌 방
      throw new Error(res.error);
    }
    say('입장했습니다. 랭킹전을 시작합니다…', 'ok');
    return true; // match_found 가 곧 도착해 로비가 닫힌다 — 그때까지 잠금 유지
  });
}

/** [친선 방 만들기 (비밀방)] → 4자리 코드 (목록에 안 보임) */
function createFriendlyRoom() {
  run(async () => {
    say('비밀방을 만드는 중…');
    const res = await request('create_private_room', { profile: buildProfile() });
    if (!res.ok) throw new Error(res.error);
    ui.roomCode.textContent = res.code;
    ui.copyLabel.textContent = '코드 복사';
    ui.copyBtn.classList.remove('is-done');
    ui.inviteLabel.textContent = '초대 링크 복사';
    ui.inviteBtn.classList.remove('is-done');
    setPhase('room');
    hostedCode = res.code;
    say('');
    ui.inviteBtn.focus(); // 친구에게 보내는 가장 쉬운 방법이 링크 — 먼저 눌리게
  });
}

/** [방 코드로 입장] → 친선전 바로 시작 */
function joinFriendlyRoom(code) {
  run(async () => {
    say('방에 입장하는 중…');
    const res = await request('join_private_room', { code, profile: buildProfile() });
    if (!res.ok) throw new Error(res.error);
    say('입장했습니다. 친선전을 시작합니다…', 'ok');
    return true; // match_found 가 곧 도착해 로비가 닫힌다 — 그때까지 잠금 유지
  });
}

function startQueue(table) {
  if (needLogin()) return;
  profile.reload();
  if (profile.brass < table.fee) {
    syncControls();
    say(errorText('INSUFFICIENT_BRASS'), 'error');
    return;
  }
  run(async () => {
    say(`${table.name} 매칭을 요청하는 중…`);
    const res = await request('join_queue', { tier: table.tier, profile: buildProfile() });
    if (!res.ok) throw new Error(res.error);
    const fee = Number.isFinite(res.fee) ? res.fee : table.fee;
    const prize = Number.isFinite(res.prize) ? res.prize : table.prize;
    if (fee > profile.brass) { // 서버의 참가비가 화면 표보다 커졌다면 되돌린다
      request('leave_queue');
      throw new Error('INSUFFICIENT_BRASS');
    }
    ui.queueName.textContent = `${table.name} · ${fee > 0 ? `${fmt(fee)} 탄피` : '무료'}`;
    ui.queueMeta.textContent = `${prize > 0 ? `승자 상금 ${fmt(prize)} 탄피` : '참가비 · 상금 없음'} · 랭킹 MMR 승 +${RANKED_MMR.win} / 패 −${RANKED_MMR.loss}`;
    setPhase('queue');
    startTicker(ui.elapsed, promptSlowQueue);
    say('');
    ui.queue.querySelector('[data-act="cancel"]').focus();
  });
}

/** 대기 중 취소 — 응답은 기다리지 않는다 (같은 소켓의 이벤트는 순서대로 처리되므로 바로 다음 요청을 해도 안전) */
function cancelWait() {
  const inQueue = phase === 'queue';
  request(inQueue ? 'leave_queue' : 'leave_room');
  toMenu(inQueue ? '매칭을 취소했습니다.' : '방을 닫았습니다.');
}

/** 클립보드에 복사. 비보안 컨텍스트(http · file)에서는 구식 방식으로 한 번 더 시도한다 */
async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 권한 없음 · 비보안 컨텍스트 → 아래 방식으로 */
  }
  const prev = document.activeElement;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.className = 'mp-copy-buffer';
  dialog.append(area); // 모달이 열려 있는 동안 바깥 요소는 inert 라서 모달 안에 둬야 select · copy 가 먹는다
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  if (prev instanceof HTMLElement) prev.focus();
  return ok;
}

async function onCopyInvite() {
  const link = buildInviteLink(ui.roomCode.textContent.trim(), serverUrl());
  const ok = link !== '' && (await copyText(link));
  ui.inviteLabel.textContent = ok ? '초대 링크 복사됨 ✓' : '복사 실패 · 코드를 직접 알려 주세요';
  ui.inviteBtn.classList.toggle('is-done', ok);
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    ui.inviteLabel.textContent = '초대 링크 복사';
    ui.inviteBtn.classList.remove('is-done');
  }, COPY_RESET_MS);
}

async function onCopy() {
  const ok = await copyText(ui.roomCode.textContent.trim());
  ui.copyLabel.textContent = ok ? '복사됨 ✓' : '복사 실패 · 코드를 직접 알려 주세요';
  ui.copyBtn.classList.toggle('is-done', ok);
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    ui.copyLabel.textContent = '코드 복사';
    ui.copyBtn.classList.remove('is-done');
  }, COPY_RESET_MS);
}

// ───────── 이벤트 연결 ─────────

dialog.addEventListener('click', (e) => {
  const el = e.target instanceof Element ? e.target.closest('[data-act]') : null;
  if (!el || el.disabled) return;
  switch (el.dataset.act) {
    case 'close':
      if (phase === 'invite') finishInvite(); // 스스로 닫았다 → 초대를 그만둔다
      closeDialog();
      break;
    case 'invite-retry':
      inviteUntil = Date.now() + INVITE_WAIT_MS;
      attemptInvite(peekInvite());
      break;
    case 'invite-cancel': cancelInvite(); break;
    case 'edit-nick': window.dispatchEvent(new CustomEvent('lastchamber:open-account', { detail: { edit: true } })); break; // 닉네임 옆 [변경] → 계정 창의 변경 칸
    case 'login': needLogin(); break;
    case 'solo': startSolo(); break;
    case 'create-public': createPublicRoom(); break;
    case 'join-public': joinPublicRoom(el.dataset.code); break;
    case 'create': createFriendlyRoom(); break;
    case 'copy': onCopy(); break;
    case 'copy-invite': onCopyInvite(); break;
    case 'gold-charge':
      window.dispatchEvent(new CustomEvent('lastchamber:gold-charge'));
      break;
    case 'edit-profile': // 손님이면 편집 창이 로그인 화면을 부른다
      window.dispatchEvent(new CustomEvent('lastchamber:edit-profile'));
      break;
    case 'open-daily': window.dispatchEvent(new CustomEvent('lastchamber:open-daily')); break; // 출석 팝업 (attendance.js)
    case 'wallet-retry': refreshWallet(); break;
    case 'emergency': onEmergency(); break;
    case 'queue-ai': // 대기를 그만두고(서버가 참가비를 돌려준다) 바로 AI 연습
      request('leave_queue');
      startSolo();
      break;
    case 'queue-wait':
      slowDismissed = true;
      ui.slow.hidden = true;
      break;
    case 'cancel': cancelWait(); break;
    case 'table': {
      const table = TABLES.find((t) => t.tier === el.dataset.tier);
      if (table) startQueue(table);
      break;
    }
    default: break;
  }
});

// 코드 입력: 영문 대문자 · 숫자만, 4자리까지 (한글 조합 중에는 건드리지 않고 조합이 끝나면 정리)
function cleanCode() {
  const v = ui.codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
  if (v !== ui.codeInput.value) ui.codeInput.value = v;
  syncControls();
}
ui.codeInput.addEventListener('input', (e) => { if (!e.isComposing) cleanCode(); });
ui.codeInput.addEventListener('compositionend', cleanCode);
ui.joinForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const code = ui.codeInput.value;
  if (!busy && code.length === CODE_LENGTH) joinFriendlyRoom(code);
});

// 닫히는 모든 경로(✕ · Esc · AI 딜러 · 매칭 성사)에서: 소켓 정리 + 화면 초기화. 소켓을 끊으면 서버가 대기열 · 대기 방 · 로비 채널을 정리한다
dialog.addEventListener('close', () => {
  disposeSocket();
  resetUi();
});

// 페이지를 떠날 때(창 닫기 · 뒤로 가기 · 새로고침): 로비를 닫아 소켓 리스너를 떼고 연결을 끊는다 (대기 경과 시간 타이머는 resetUi → 메뉴 전환에서 멈춘다)
function leavePage() {
  clearTimeout(copyTimer);
  disposeSocket(); // 먼저, 곧바로 — close 이벤트는 나중에 오므로 창을 닫는 중이면 leave_room 이 못 나간다 (연결 중이던 랭킹 조회 소켓도 여기서 정리)
  if (dialog.open) dialog.close(); // → close 이벤트에서 resetUi
}
// 소켓을 끊고 방에서 나가는 것은 두 가지뿐: 스스로 누른 [방 닫기] · ✕, 그리고 페이지가 실제로 닫힐 때(pagehide — bfcache 보관 아님).
// 창이 비활성화되는 것(다른 창 클릭 blur · 탭 전환 visibilitychange · 앱 전환)에는 아무것도 하지 않는다 — 소리만 app.js 가 멈춘다.
window.addEventListener('pagehide', (e) => { if (!e.persisted) leavePage(); });

// PLAY 가로채기: document 캡처 단계라 app.js 의 클릭 핸들러(타깃/버블 단계)보다 항상 먼저 돌고, 로드 순서에도 영향받지 않는다
// 손님도 로비는 연다 (AI 딜러 연습 · 방 목록 · TOP 10 보기) — 온라인 대전 버튼만 로그인 화면으로
document.addEventListener('click', (e) => {
  if (passThrough) return;
  const btn = e.target instanceof Element ? e.target.closest(`#${START_BUTTON_ID}`) : null;
  if (!btn) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!loggedIn() && !userSession.isGuest) { // 로그인도 둘러보기도 안 했다 (보통은 시작 화면이 이미 가리고 있다)
    window.dispatchEvent(new CustomEvent('lastchamber:need-login'));
    return;
  }
  openLobby();
}, true);

// 아바타 · 한 줄 소개를 바꿨다 (profileEditor.js 저장 · 서버가 알려 준 값) → 로비 카드를 다시, 랭킹의 내 아바타도
document.addEventListener(LOOK_CHANGED, () => {
  paintMe();
  if (dialog.open && sock?.connected) request('get_leaderboard').then((res) => { if (res.ok && dialog.open) paintBoard(res.top); });
});

// 순위 · 전적이 새로 왔다 (판이 끝난 뒤 app.js 가 받은 값 포함) → 로비 카드를 바로
document.addEventListener(STANDING_CHANGED, () => paintMe());

// 로그인 · 닉네임 변경 · 로그아웃: 로비의 내 이름 · 잠금을 바로 고치고, 연결 중이면 새 토큰으로 다시 확인한다. 로그아웃이면 로비를 닫는다(소켓도 정리)
userSession.subscribe((user) => {
  if (!user) {
    serverRecord = null;
    if (!userSession.isGuest) closeDialog();
  } else if (sock?.connected) {
    registered = registerPlayer(sock);
    registered.then((res) => { if (res?.top && dialog.open) paintBoard(res.top); });
  }
  paintMe();
  paintAccess();
  paintDaily();
  if (user) refreshWallet();
  if (user && peekInvite()) setTimeout(joinInvite, 0); // 어떤 길로 로그인했든 초대가 남아 있으면 이어서
});

// 초대 링크로 접속했다: 주소의 ?room=코드 를 보관한다. 이미 로그인한 사람이면 곧바로 입장, 아니면 가입 · 로그인 직후 위의 signed-in 이벤트가 입장시킨다.
// 예전에 [둘러보기]를 고른 손님은 로그인 화면이 저절로 뜨지 않으므로 불러 준다 (온라인 대전은 로그인한 계정만)
captureInvite();
if (peekInvite()) {
  if (loggedIn()) setTimeout(joinInvite, 0);
  else if (userSession.isGuest) setTimeout(() => window.dispatchEvent(new CustomEvent('lastchamber:need-login')), 0);
}
