// 모험 진행: 전설 고르기, 덱 짜기, 맵에서 만나는 일, 보상. 카드 모음과 도감은 져도 남는다.
import type { Battle, BattleRecap } from './battle.ts';
import { startBattle, recap } from './battle.ts';
import type { Content, MapNode } from './content.ts';
import { near } from './field.ts';
import { random, shuffle } from './rng.ts';

export type Phase = 'partner' | 'deck' | 'map' | 'battle' | 'reward' | 'legend' | 'camp' | 'defeat' | 'clear' | 'event';
export interface DeckSlot { name: string; cards: string[] }
export interface Adventure {
  rng: number; phase: Phase;
  owned: string[];              // 가진 카드 종류. 일반 카드는 종류마다 덱에 두 장까지 넣는다
  deck: string[];               // 현재 편집 중인 덱
  deckSlots: DeckSlot[]; activeDeck: number;
  lead: string | null;          // 맵에서 뒤따르는 대표 전설
  known: string[];              // 도감: 겪어 본 기술 "괴물.기술"
  met: string[];                // 만나 본 괴물
  bag: string[];                // 보상 봉지
  offer: string[]; picks: number; // 지금 고를 보상과 남은 횟수
  relics: string[]; relicBag: string[]; relicOffer: string[];
  eventBag: string[]; trailEvent: string | null; discounts: Record<string, number>;
  hp: number; maxHp: number;
  pos: { x: number; y: number };     // 맵에서 서 있는 곳(칸 단위)
  at: string | null; done: string[]; // 지금 겪는 자리와 끝난 자리
  battle: Battle | null; lastFoe: string | null; killer: string | null;
  lastRecap: BattleRecap | null;
  walks: number; clears: number;
}

export function newAdventure(c: Content, seed: number): Adventure {
  return {
    rng: seed | 0, phase: 'partner',
    owned: Object.values(c.cards).filter((k) => k.tier === 'start').map((k) => k.id),
    deck: [], deckSlots: [{ name: '덱 1', cards: [] }], activeDeck: 0, lead: null, known: [], met: [], bag: [], offer: [], picks: 0,
    relics: [], relicBag: [], relicOffer: [],
    eventBag: [], trailEvent: null, discounts: {},
    hp: c.rules.heroHp, maxHp: c.rules.heroHp, pos: { x: c.field.start.x + 0.5, y: c.field.start.y + 0.5 }, at: null, done: [],
    battle: null, lastFoe: null, killer: null, lastRecap: null, walks: 0, clears: 0,
  };
}

const isLegend = (c: Content, id: string) => c.cards[id].type === 'legend';
export const legendsOwned = (c: Content, a: Adventure): string[] => a.owned.filter((id) => isLegend(c, id));
export const legendsLeft = (c: Content, a: Adventure): string[] =>
  Object.values(c.cards).filter((k) => k.type === 'legend' && !a.owned.includes(k.id)).map((k) => k.id);

export function choosePartner(c: Content, a: Adventure, id: string): void {
  if (a.phase !== 'partner' || !isLegend(c, id)) return;
  a.owned.push(id);
  a.lead = id;
  a.deck = [id]; saveDeck(a);
  a.phase = 'deck';
}

// ── 덱 짜기 ──
export const MAX_DECKS = 5;
export function saveDeck(a: Adventure): void { a.deckSlots[a.activeDeck].cards = [...a.deck]; }
export function switchDeck(a: Adventure, index: number): boolean {
  if (a.phase !== 'deck' || !a.deckSlots[index]) return false;
  saveDeck(a);
  a.activeDeck = index;
  a.deck = [...a.deckSlots[index].cards];
  return true;
}
export function newDeck(a: Adventure): boolean {
  if (a.phase !== 'deck' || a.deckSlots.length >= MAX_DECKS) return false;
  saveDeck(a);
  a.deckSlots.push({ name: `덱 ${a.deckSlots.length + 1}`, cards: [] });
  return switchDeck(a, a.deckSlots.length - 1);
}
export function renameDeck(a: Adventure, name: string): boolean {
  const value = name.trim().slice(0, 24);
  if (a.phase !== 'deck' || !value) return false;
  a.deckSlots[a.activeDeck].name = value;
  return true;
}
export function clearDeck(a: Adventure): void { a.deck = []; saveDeck(a); }

export function whyNotAdd(c: Content, a: Adventure, id: string): string | null {
  const k = c.cards[id];
  if (!a.owned.includes(id)) return '아직 얻지 못한 카드예요';
  if (a.deck.length >= c.rules.deckSize) return `덱은 ${c.rules.deckSize}장까지예요`;
  const n = a.deck.filter((x) => x === id).length;
  if (k.type === 'legend') {
    if (n) return '같은 전설은 한 장만 넣어요';
    if (a.deck.filter((x) => isLegend(c, x)).length >= c.rules.maxLegends) return `전설은 ${c.rules.maxLegends}장까지예요`;
  } else if (n >= c.rules.maxCopies) return `같은 카드는 ${c.rules.maxCopies}장까지예요`;
  return null;
}
export function addCard(c: Content, a: Adventure, id: string): boolean {
  if (whyNotAdd(c, a, id)) return false;
  a.deck.push(id); saveDeck(a);
  return true;
}
export function removeCard(a: Adventure, id: string): boolean {
  const at = a.deck.lastIndexOf(id);
  if (at < 0) return false;
  a.deck.splice(at, 1); saveDeck(a);
  return true;
}
export function useRecipe(c: Content, a: Adventure, clan: string): void {
  const r = c.recipes.find((x) => x.clan === clan);
  if (!r) return;
  a.deck = a.lead ? [a.lead] : []; saveDeck(a);
  for (const [id, n] of Object.entries(r.deck)) for (let i = 0; i < n; i++) addCard(c, a, id);
}
export function setLead(c: Content, a: Adventure, id: string): void {
  if (a.owned.includes(id) && isLegend(c, id)) a.lead = id;
}
export const deckReady = (c: Content, a: Adventure): boolean => a.deck.length === c.rules.deckSize;
export function closeDeck(c: Content, a: Adventure): boolean {
  if (a.phase !== 'deck' || !deckReady(c, a)) return false;
  a.phase = 'map';
  return true;
}
export function startPractice(c: Content, a: Adventure): Battle | null {
  if (a.phase !== 'deck' || !deckReady(c, a)) return null;
  return startBattle(c, c.practice.id, a.deck, a.maxHp, a.maxHp, a.rng, [...a.relics], a.discounts);
}
export function openDeck(a: Adventure): void { if (a.phase === 'map') a.phase = 'deck'; }

// ── 맵에서 만나는 일 ──
export function whyNotEnter(c: Content, a: Adventure, id: string): string | null {
  const n = c.nodes[id];
  if (n.type === 'bridge' || n.type === 'trace') return '들어갈 수 있는 곳이 아니에요';
  if (a.done.includes(id)) return '이미 지나온 곳이에요';
  if (!near(a, n)) return '더 가까이 가야 해요';
  if (n.type === 'gate' && a.lead !== n.legend) return `${c.cards[n.legend!].name}와 함께 걸을 때만 열려요`;
  return null;
}

export function enter(c: Content, a: Adventure, id: string): boolean {
  if (a.phase !== 'map' || !deckReady(c, a) || whyNotEnter(c, a, id)) return false;
  const n: MapNode = c.nodes[id];
  if (n.type !== 'gate') a.at = id;
  if (n.type !== 'fight' && n.type !== 'camp') a.done.push(id);
  switch (n.type) {
    case 'fight':
      if (!a.met.includes(n.foe!)) a.met.push(n.foe!);
      a.battle = startBattle(c, n.foe!, a.deck, a.hp, a.maxHp, Math.floor(random(a) * 2 ** 31), [...a.relics], a.discounts);
      a.phase = 'battle';
      break;
    case 'event': {
      if (!a.eventBag.length) a.eventBag = shuffle(a, Object.keys(c.events));
      a.trailEvent = a.eventBag.shift()!;
      if (c.events[a.trailEvent].choices.some((q) => q.reward)) offer(c, a, 1);
      else { a.offer = []; a.picks = 0; }
      a.phase = 'event';
      break;
    }
    case 'chest': offer(c, a, 1, true); break;
    case 'legendPath': offer(c, a, 2, true); break;
    case 'camp': a.phase = 'camp'; break;
    case 'footprint': offerLegend(c, a); break;
  }
  return true;
}

export function chooseTrail(c: Content, a: Adventure, index: number | null, cardId?: string): boolean {
  if (a.phase !== 'event' || !a.trailEvent) return false;
  const q = index === null ? null : c.events[a.trailEvent].choices[index];
  if (index !== null && (!q || (q.lead && q.lead !== a.lead) || a.hp <= (q.costHp ?? 0) ||
    (q.discount && (!cardId || !a.deck.includes(cardId) || c.cards[cardId].cost - (a.discounts[cardId] ?? 0) < 2)) ||
    (q.reward && !a.offer.length))) return false;
  if (q) {
    a.hp = Math.min(a.maxHp, a.hp - (q.costHp ?? 0) + (q.heal ?? 0));
    if (q.discount && cardId) a.discounts[cardId] = (a.discounts[cardId] ?? 0) + q.discount;
  }
  a.trailEvent = null;
  if (q?.reward && a.offer.length) a.phase = 'reward';
  else { a.offer = []; a.picks = 0; a.phase = 'map'; }
  return true;
}

export const campHeal = (c: Content, a: Adventure): number => c.rules.campHeal + (a.lead === 'stump' ? c.rules.bearCampBonus : 0);
export function rest(c: Content, a: Adventure): void {
  if (a.phase !== 'camp') return;
  a.hp = Math.min(a.maxHp, a.hp + campHeal(c, a));
  a.done.push(a.at!);
  a.phase = 'map';
}
/** 쉬지 않고 돌아선다. 불은 그대로 남아 나중에 쉴 수 있다 */
export function leaveCamp(a: Adventure): void { if (a.phase === 'camp') a.phase = 'map'; }

/** 봉지 방식: 아직 없는 카드를 섞어 담고, 다 쓸 때까지 같은 카드는 다시 나오지 않는다 */
function offer(c: Content, a: Adventure, picks: number, withRelics = false): void {
  a.relicOffer = [];
  a.offer = [];
  a.picks = picks;
  const missing = () => Object.values(c.cards).filter((k) => k.tier === 'find' && !a.owned.includes(k.id) && !a.offer.includes(k.id)).map((k) => k.id);
  while (a.offer.length < 3) {
    a.bag = a.bag.filter((id) => !a.owned.includes(id) && !a.offer.includes(id));
    if (!a.bag.length) a.bag = shuffle(a, missing());
    if (!a.bag.length) break;
    a.offer.push(a.bag.shift()!);
  }
  if (withRelics) {
    const missingRelics = () => Object.keys(c.relics).filter(id=>!a.relics.includes(id)&&!a.relicOffer.includes(id));
    while (a.relicOffer.length < 2) {
      a.relicBag = a.relicBag.filter(id=>!a.relics.includes(id)&&!a.relicOffer.includes(id));
      if (!a.relicBag.length) a.relicBag = shuffle(a, missingRelics());
      if (!a.relicBag.length) break;
      a.relicOffer.push(a.relicBag.shift()!);
    }
  }
  a.phase = a.offer.length || a.relicOffer.length ? 'reward' : 'map';
}
function offerLegend(c: Content, a: Adventure): void {
  a.relicOffer = [];
  a.offer = legendsLeft(c, a);
  a.picks = 1;
  if (a.offer.length) a.phase = 'legend'; else offer(c, a, 1);
}

const atBoss = (c: Content, a: Adventure): boolean => { const n = c.nodes[a.at ?? '']; return n?.type === 'fight' && !!c.monsters[n.foe!].boss; };

/** 카드 고르기. null이면 받지 않고 지나간다 */
export function take(c: Content, a: Adventure, id: string | null): boolean {
  if (a.phase !== 'reward' && a.phase !== 'legend') return false;
  const isRelic = id !== null && a.phase === 'reward' && a.relicOffer.includes(id);
  if (id !== null && !a.offer.includes(id) && !isRelic) return false;
  const picks = id === null ? 0 : a.picks - 1;
  if (id) { if (isRelic) a.relics.push(id); else a.owned.push(id); }
  const boss = atBoss(c, a);
  a.offer = []; a.relicOffer = [];
  const kind = c.nodes[a.at ?? '']?.type;
  if (picks > 0) offer(c, a, picks, kind === 'chest' || kind === 'legendPath'); else a.phase = boss ? 'clear' : 'map';
  a.picks = picks;
  return true;
}

/** 싸움이 끝난 뒤 결과를 모험에 반영한다 */
export function settle(c: Content, a: Adventure): void {
  const b = a.battle;
  if (a.phase !== 'battle' || !b?.result) return;
  for (const k of b.seen) if (!a.known.includes(k)) a.known.push(k);
  a.lastRecap = recap(b);
  a.battle = null;
  a.lastFoe = b.foe.id;
  a.walks++;
  if (b.result === 'lost') { a.hp = 0; a.killer = b.killer; a.phase = 'defeat'; return; }
  a.hp = Math.min(a.maxHp, b.hp + c.rules.winHeal);
  a.done.push(a.at!);
  if (atBoss(c, a)) {
    a.clears++;
    offerLegend(c, a);
    if ((a.phase as Phase) === 'map') a.phase = 'clear';
  } else offer(c, a, 1);
}

/** 챕터 처음으로. 카드, 덱, 도감은 그대로 남는다 */
export function restart(c: Content, a: Adventure): void {
  a.hp = a.maxHp = c.rules.heroHp;
  a.trailEvent = null; a.discounts = {};
  a.relics = []; a.relicBag = []; a.relicOffer = [];
  a.at = null; a.done = []; a.pos = { x: c.field.start.x + 0.5, y: c.field.start.y + 0.5 }; a.battle = null; a.killer = null; a.offer = []; a.picks = 0;
  a.phase = 'deck';
}
