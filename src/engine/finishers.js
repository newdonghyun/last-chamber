/**
 * ODD ROULETTE - 킬 연출(피니시 이펙트)의 규칙. DOM 없음 — 서버 · 화면 · 테스트가 같이 쓴다.
 *   결정타 = 상대를 맞힌 실탄 한 발로 승부(매치)가 끝나는 순간. 그때 승자가 장착한 연출을 양쪽 화면에 보여 준다.
 *   자기를 쏴서 진 판(자폭) · 항복 · 연결 끊김으로 끝난 판에는 결정타가 없다.
 *   가격은 src/engine/goldSkins.js, 이름 · 장착 칸은 src/ui/storeData.js(지갑 equipped.finisher), 화면은 src/ui/finisherFx.js, 소리는 src/ui/soundEngine.js.
 */
export const DEFAULT_FINISHER_ID = 'default';

/**
 * 이 격발이 승부를 끝냈는가.
 * @param {{ shooter: string, target: 'self'|'opponent', shell: string, log: Array<{type: string, winner?: string}> }} shot
 *   log = 이 격발의 SHOT 부터 시작하는 기록 (뒤에 다른 격발이 이어져 있어도 된다 — 다음 SHOT 앞까지만 본다)
 */
export function isKillShot({ shooter, target, shell, log }) {
  if (target === 'self' || shell !== 'LIVE' || !Array.isArray(log)) return false;
  for (let i = 0; i < log.length; i += 1) {
    if (i && log[i].type === 'SHOT') break;
    if (log[i].type === 'GAME_OVER') return log[i].winner === shooter;
  }
  return false;
}
