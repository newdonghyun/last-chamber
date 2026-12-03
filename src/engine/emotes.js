/**
 * ODD ROULETTE - 대전 중 도발 이모티콘(말풍선)의 목록 — 서버(보낼 자격 확인 · 구매)와 화면이 같이 쓴다. DOM 없음.
 *
 *   기본 2종은 누구나. 유료 이모티콘은 골드 불릿으로 한 개씩 산다 (players.unlocked_items 에 그 이모티콘의 id) — 예전에 산 팩(pack id)이 있으면 팩의 4종 모두 쓴다.
 *   그림은 src/ui/emoteArt.js, 소리는 src/ui/soundEngine.js playEmote(sound), 대전 화면의 동작은 src/ui/emoteUi.js.
 *   (테이블 구석의 [도발 액션]은 별개 — 탄피 상품, src/ui/storeData.js TAUNTS)
 */
export const EMOTE_SHOW_MS = 2500; // 말풍선이 떠 있는 시간
export const EMOTE_COOLDOWN_MS = 3000; // 한 번 쓰고 다시 쓰기까지

export const EMOTE_PRICE = 70; // 유료 이모티콘 한 개 (골드 불릿)
/** 예전에 팩으로 팔던 것 — 이미 산 계정을 위해 남겨 둔다 (지금은 한 개씩 판다) */
export const EMOTE_PACKS = Object.freeze([
  Object.freeze({ id: 'emote_pack_devil', name: '악마의 속삭임', price: 250, via: 'gold' }),
]);
export const EMOTES = Object.freeze([
  { id: 'sweat', name: '식은땀', pack: null, sound: 'sweat' },
  { id: 'nod', name: '고개 끄덕임', pack: null, sound: 'nod' },
  { id: 'devil_mask', name: '비웃는 가면', pack: 'emote_pack_devil', sound: 'sneer' },
  { id: 'devil_live', name: '"실탄일걸?"', pack: 'emote_pack_devil', text: '실탄일걸?', sound: 'whisper' },
  { id: 'devil_pull', name: '"그냥 당겨"', pack: 'emote_pack_devil', text: '그냥 당겨', sound: 'dare' },
  { id: 'devil_clap', name: '박수 치는 해골', pack: 'emote_pack_devil', sound: 'slowclap' },
].map((e) => Object.freeze(e)));

export const findEmote = (id) => EMOTES.find((e) => e.id === id) ?? null;
export const findEmotePack = (id) => EMOTE_PACKS.find((p) => p.id === id) ?? null;
/** 낱개로 파는 유료 이모티콘 하나의 상품 { id(= 이모티콘 id), name, price, via } | null (기본 이모티콘 · 모르는 id) */
export const findPaidEmote = (id) => {
  const emote = findEmote(id);
  return emote?.pack ? Object.freeze({ id: emote.id, name: emote.name, price: EMOTE_PRICE, via: 'gold' }) : null;
};
/** unlocked = 계정의 해금 목록 → 이 이모티콘을 쓸 수 있는가 (그 이모티콘을 샀거나, 예전에 팩을 샀거나) */
export const ownsEmote = (id, unlocked = []) => {
  const emote = findEmote(id);
  return Boolean(emote) && (emote.pack === null || unlocked.includes(emote.id) || unlocked.includes(emote.pack));
};
