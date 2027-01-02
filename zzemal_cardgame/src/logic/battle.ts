// 싸움 하나의 규칙. 화면을 모른다. 상태를 직접 바꾸고, 일어난 일을 onEvent로 알린다.
import type { Bond, Card, CardEffect, Content, FoeEffect, Monster, Move, Passive, RelicRule } from './content.ts';
import { shuffle } from './rng.ts';

export interface Inst { uid: number; id: string; discount: number; trailDiscount?: number }
export interface Unit extends Inst {
  atk: number; hp: number; maxHp: number;
  attacks: number;   // 이번 턴에 남은 공격 횟수
  struck: boolean;   // 이번 턴에 공격했는지(자람 판정)
  bound: boolean;    // 다음 내 턴에 공격할 수 없음
}
export interface FoeMinion { uid: number; id: string; hp: number; maxHp: number }
export interface BattleStats {
  damage: Record<string, number>; received: Record<string, number>;
  growth: Record<number, { id: string; n: number }>; maxBurst: number;
}
export interface BattleRecap {
  damage: {id:string; n:number} | null; growth: {id:string; n:number} | null;
  maxBurst: number; received: {id:string; n:number} | null; result: 'won'|'lost';
}
export function recap(b: Battle): BattleRecap | null {
  if (!b.stats || !b.result) return null;
  const biggest = (xs: {id:string; n:number}[]) => xs.reduce<{id:string; n:number}|null>((best,x)=>!best||x.n>best.n?x:best,null);
  return {
    damage: biggest(Object.entries(b.stats.damage).map(([id,n])=>({id,n}))),
    growth: biggest(Object.values(b.stats.growth)),
    maxBurst: b.stats.maxBurst,
    received: b.result==='lost' ? biggest(Object.entries(b.stats.received).map(([id,n])=>({id,n}))) : null,
    result: b.result,
  };
}
const countDamage = (table: Record<string,number> | undefined, id:string | undefined, n:number) => {
  if(table && id && n>0) table[id]=(table[id]??0)+n;
};
export interface Battle {
  rng: number; nextUid: number; turn: number; mana: number; manaMax: number;
  hp: number; maxHp: number; ward: number;
  deck: Inst[]; hand: Inst[]; line: Unit[];
  foe: { id: string; hp: number; maxHp: number; step: number; phase: 1 | 2; dizzy: boolean };
  minions: FoeMinion[]; embers: number; attacked: boolean;
  seen: string[];    // 이 싸움에서 실제로 겪은 기술 "괴물.기술"
  result: null | 'won' | 'lost'; killer: string | null;
  relics?: string[]; // 이번 모험에서 가진 유물
  bonds?: Record<string, number>; // 전설마다 열린 유대 단계 수
  stats?: BattleStats;
  mulliganOpen?: boolean; // 첫 행동 전 한 번만
  practiceDamage?: number[]; // 연습 전용 턴별 피해
  strikes?: number;  // 이번 턴에 공격한 횟수
}

export type Target = 'foe' | number;
/** 화면이 연출에 쓰는 사건. who는 'foe', 'me', 또는 카드·졸개의 uid */
export type Event =
  | { t: 'play' | 'legend'; id: string; uid: number }
  | { t: 'attack'; uid: number; target: Target | 'me' }
  | { t: 'hit' | 'heal'; who: Target | 'me'; n: number }
  | { t: 'embers' | 'burst'; n: number }
  | { t: 'grow' | 'buff' | 'die' | 'recall' | 'bind' | 'draw'; uid: number }
  | { t: 'move'; key: string }
  | { t: 'summon' | 'douse' | 'dizzy' | 'line' | 'turn' };
export type OnEvent = (e: Event, b: Battle) => void;

const NONE: OnEvent = () => {};

export const card = (c: Content, id: string): Card => c.cards[id];
export const costOf = (c: Content, i: Inst): number => Math.max(1, c.cards[i.id].cost - i.discount - (i.trailDiscount ?? 0));
export const monsterOf = (c: Content, b: Battle): Monster => b.foe.id === c.practice.id ? c.practice : c.monsters[b.foe.id];
export function moveKey(c: Content, b: Battle): string {
  const m = monsterOf(c, b);
  const p = b.foe.phase === 2 && m.pattern2 ? m.pattern2 : m.pattern;
  return p[b.foe.step % p.length];
}
export const currentMove = (c: Content, b: Battle): Move => monsterOf(c, b).moves[moveKey(c, b)];
/** 이긴 횟수로 열린 유대 단계 수(0이면 아직 없음) */
export const bondLevel = (c: Content, wins: number): number => c.bondSteps.filter((s) => wins >= s.wins).length;
const bondsOf = (c: Content, b: Battle, id: string): Bond[] => (c.cards[id].bonds ?? []).slice(0, b.bonds?.[id] ?? 0);
/** 카드와 열린 유대 단계가 함께 주는 특성의 수치 */
const trait = (c: Content, b: Battle, id: string, key: keyof Passive): number =>
  bondsOf(c, b, id).reduce((n, x) => n + (x.passive?.[key] ?? 0), c.cards[id].passive?.[key] ?? 0);
const has = (c: Content, b: Battle, key: keyof Passive) => b.line.some((u) => trait(c, b, u.id, key) > 0);
const effects = (c: Content, b: Battle, id: string, when: 'play' | 'rest'): CardEffect[] =>
  [c.cards[id], ...bondsOf(c, b, id)].flatMap((x) => x[when] ?? []);
/** 수풀: 둘 이상이면 맨 뒤 동료가 숨는다. 그늘과 가까워지면 셋 이상일 때 맨 뒤 둘이 숨는다 */
export const isHidden = (c: Content, b: Battle, i: number): boolean =>
  b.line.length >= 2 && i >= b.line.length - (b.line.length >= 3 && has(c, b, 'hideTwo') ? 2 : 1);
/** 가진 유물이 주는 규칙의 수치. 없으면 0 */
export const relic = (c: Content, b: Battle, key: keyof RelicRule): number =>
  (b.relics ?? []).reduce((n, id) => n + (c.relics[id].rule[key] ?? 0), 0);
export const lineLimit = (c: Content, b: Battle): number => relic(c, b, 'lineMax') || c.rules.lineSize;
export const rageOf = (c: Content, b: Battle): number => b.practiceDamage ? 0 : Math.max(0, b.turn - c.rules.rageTurn + 1);

/** 자리와 특성을 모두 셈한 지금 공격력 */
export function attackOf(c: Content, b: Battle, i: number): number {
  const u = b.line[i];
  const p = c.cards[u.id].passive;
  let n = p?.hpAttack ? u.hp : u.atk;
  if (p?.solo && b.line.length === 1) n += p.solo;
  if (i > 0) n += c.cards[b.line[0].id].passive?.leadAura ?? 0;
  n += relic(c, b, 'lineAtk');
  return n;
}

function draw(c: Content, b: Battle, n: number, on: OnEvent): void {
  for (; n > 0 && b.deck.length && b.hand.length < c.rules.maxHand; n--) {
    const i = b.deck.shift()!;
    b.hand.push(i);
    on({ t: 'draw', uid: i.uid }, b);
  }
}

export function startBattle(c: Content, foe: string, deck: readonly string[], hp: number, maxHp: number, seed: number, relics: string[] = [], discounts: Record<string, number> = {}, bonds: Record<string, number> = {}): Battle {
  const m = foe === c.practice.id ? c.practice : c.monsters[foe];
  const b: Battle = {
    rng: seed | 0, nextUid: 1, turn: 0, mana: 0, manaMax: 0, hp, maxHp, ward: 0, deck: [], hand: [], line: [],
    foe: { id: foe, hp: m.hp, maxHp: m.hp, step: 0, phase: 1, dizzy: false },
    minions: [], embers: 0, attacked: false, seen: [], result: null, killer: null, relics, bonds, strikes: 0, mulliganOpen: true, stats: { damage:{},received:{},growth:{},maxBurst:0 },
  };
  if (foe === c.practice.id) b.practiceDamage = [];
  const applied = new Set<string>();
  b.deck = shuffle(b, deck.map((id) => {
    const discount = applied.has(id) ? 0 : discounts[id] ?? 0;
    applied.add(id);
    return { uid: b.nextUid++, id, discount: 0, ...(discount ? {trailDiscount: discount} : {}) };
  }));
  // 첫 손패에 비용 2 이하 동료가 한 장은 들어오게 한다(첫 턴부터 막히는 극단을 없앤다)
  const cheap = (i: Inst) => c.cards[i.id].type === 'ally' && costOf(c, i) <= 2;
  if (!b.deck.slice(0, c.rules.startHand).some(cheap)) {
    const at = b.deck.findIndex(cheap);
    if (at >= 0) [b.deck[0], b.deck[at]] = [b.deck[at], b.deck[0]];
  }
  draw(c, b, c.rules.startHand, NONE);
  beginTurn(c, b, NONE);
  return b;
}

/** 바꿀 손패를 먼저 뽑고, 돌려보낸 카드와 남은 덱을 시드로 섞는다.
 * 가능한 덱이라면 비용 2 이하 동료는 계속 보장한다. */
export function mulligan(c: Content, b: Battle, uids: readonly number[]): boolean {
  if (!b.mulliganOpen || b.turn !== 1 || b.result) return false;
  if (new Set(uids).size !== uids.length || uids.some((uid) => !b.hand.some((i) => i.uid === uid))) return false;
  b.mulliganOpen = false;
  if (!uids.length) return true;
  const returned = b.hand.filter((i) => uids.includes(i.uid));
  const kept = b.hand.filter((i) => !uids.includes(i.uid));
  const drawn = b.deck.splice(0, returned.length);
  while (drawn.length < returned.length) drawn.push(returned.shift()!);
  const cheap = (i: Inst) => c.cards[i.id].type === 'ally' && costOf(c, i) <= 2;
  const pool = [...b.deck, ...returned];
  if (![...kept, ...drawn].some(cheap)) {
    const at = pool.findIndex(cheap);
    if (at >= 0) [drawn[drawn.length - 1], pool[at]] = [pool[at], drawn[drawn.length - 1]];
  }
  b.hand = [...kept, ...drawn];
  b.deck = shuffle(b, pool);
  return true;
}

function beginTurn(c: Content, b: Battle, on: OnEvent): void {
  b.turn++;
  b.manaMax = Math.min(c.rules.maxMana, b.turn);
  b.mana = b.manaMax;
  b.ward = 0;
  b.attacked = false;
  b.strikes = 0;
  for (const u of b.line) {
    u.attacks = u.bound ? 0 : 1;
    u.bound = false;
    u.struck = false;
  }
  on({ t: 'turn' }, b);
  draw(c, b, 1, on);
}

// ── 피해와 자리 ──
function hurtFoe(b: Battle, n: number, on: OnEvent, source?: string): void {
  if (n <= 0 || b.result) return;
  const real = b.foe.dizzy ? Math.ceil(n * 1.5) : n;
  countDamage(b.stats?.damage, source, b.practiceDamage ? real : Math.min(b.foe.hp, real));
  if (b.practiceDamage) b.practiceDamage[b.turn - 1] = (b.practiceDamage[b.turn - 1] ?? 0) + real;
  else b.foe.hp = Math.max(0, b.foe.hp - real);
  on({ t: 'hit', who: 'foe', n: real }, b);
  if (b.foe.hp === 0) b.result = 'won';
}

function hurtMinion(b: Battle, m: FoeMinion, n: number, on: OnEvent, source: string): void {
  countDamage(b.stats?.damage, source, Math.min(m.hp, n));
  m.hp -= n;
  on({ t: 'hit', who: m.uid, n }, b);
  if (m.hp <= 0) {
    on({ t: 'die', uid: m.uid }, b);
    b.minions = b.minions.filter((x) => x !== m);
  }
}

function hurtMe(b: Battle, n: number, by: string, on: OnEvent): void {
  const real = Math.max(0, n - b.ward);
  if (real === 0 || b.result) return;
  countDamage(b.stats?.received, by, Math.min(b.hp,real));
  b.hp = Math.max(0, b.hp - real);
  on({ t: 'hit', who: 'me', n: real }, b);
  if (b.hp === 0) { b.result = 'lost'; b.killer = by; }
}

function healMe(b: Battle, n: number, on: OnEvent): void {
  const real = Math.min(n, b.maxHp - b.hp);
  if (real <= 0) return;
  b.hp += real;
  on({ t: 'heal', who: 'me', n: real }, b);
}

/** 대열을 바꾸고, 자리가 달라진 동료의 '자리가 바뀔 때' 특성을 푼다 */
function setLine(c: Content, b: Battle, next: Unit[], on: OnEvent): void {
  const before = new Map(b.line.map((u, i) => [u.uid, i]));
  b.line = next;
  next.forEach((u, i) => {
    const k = c.cards[u.id].passive?.moveBuff;
    if (k && before.has(u.uid) && before.get(u.uid) !== i) { u.atk += k; on({ t: 'buff', uid: u.uid }, b); }
  });
  on({ t: 'line' }, b);
}

/** 동료에게 피해. 막고 남은 피해를 돌려준다 */
function hurtUnit(c: Content, b: Battle, u: Unit, n: number, on: OnEvent): number {
  const at = b.line.indexOf(u);
  if (at < 0) return n;
  const ahead = b.line[at - 1];
  const who = ahead && ahead.hp > 0 && c.cards[ahead.id].passive?.coverBehind ? ahead : u;
  const real = Math.max(0, n - b.ward);
  if (real === 0) return 0;
  const over = Math.max(0, real - who.hp);
  who.hp -= real;
  on({ t: 'hit', who: who.uid, n: real }, b);
  const spikes = c.cards[who.id].passive?.spikes;
  if (spikes && b.line[0] === who) hurtFoe(b, spikes, on, who.id);
  const sparks = b.line[0] === who ? trait(c, b, who.id, 'frontEmber') : 0;
  if (sparks) addEmbers(b, sparks, on);
  return over;
}

function bury(c: Content, b: Battle, on: OnEvent): void {
  const dead = b.line.filter((u) => u.hp <= 0);
  if (!dead.length) return;
  for (const u of dead) {
    on({ t: 'die', uid: u.uid }, b);
    const gained = u.atk - c.cards[u.id].atk!;
    const heir = b.line.slice(b.line.indexOf(u) + 1).find((x) => x.hp > 0);
    if (gained > 0 && relic(c, b, 'heir')) buff(b, heir, gained, 0, on);
  }
  setLine(c, b, b.line.filter((u) => u.hp > 0), on);
  const ash = relic(c, b, 'fallEmber') * dead.length;
  if (ash) addEmbers(b, ash, on);
}

function recall(c: Content, b: Battle, u: Unit, on: OnEvent): void {
  if (b.hand.length >= c.rules.maxHand) return; // 손이 가득하면 대열에 남는다
  on({ t: 'recall', uid: u.uid }, b);
  const cheaper = has(c, b, 'recallCheaper') ? 1 : 0;
  b.hand.push({ uid: u.uid, id: u.id, discount: u.discount + 1 + cheaper, ...(u.trailDiscount ? {trailDiscount: u.trailDiscount} : {}) });
  setLine(c, b, b.line.filter((x) => x !== u), on);
}

function buff(b: Battle, u: Unit | undefined, atk: number, hp: number, on: OnEvent, t: 'buff' | 'grow' = 'buff'): void {
  if (!u) return;
  u.atk += atk; u.hp += hp; u.maxHp += hp;
  if (t==='grow' && b.stats) { const old=b.stats.growth[u.uid]; b.stats.growth[u.uid]={id:u.id,n:(old?.n??0)+atk}; }
  on({ t, uid: u.uid }, b);
}

function addEmbers(b: Battle, n: number, on: OnEvent): void {
  b.embers += n;
  on({ t: 'embers', n }, b);
}

function apply(c: Content, b: Battle, e: CardEffect, self: Unit | undefined, target: Unit | undefined, on: OnEvent, source: string): void {
  if (b.result) return;
  const at = self ? b.line.indexOf(self) : -1;
  switch (e.do) {
    case 'ember': return addEmbers(b, e.n, on);
    case 'emberDouble': return addEmbers(b, Math.min(b.embers, e.n), on);
    case 'emberHit': return hurtFoe(b, b.embers * e.n, on, source);
    case 'burst': {
      const n = b.embers * e.n;
      if (b.stats) b.stats.maxBurst = Math.max(b.stats.maxBurst,b.embers);
      b.embers = Math.max(Math.min(b.embers, relic(c, b, 'emberKeep')), has(c, b, 'burstHalf') ? Math.floor(b.embers / 2) : 0);
      on({ t: 'burst', n }, b);
      return hurtFoe(b, n, on, source);
    }
    case 'draw': return draw(c, b, e.n, on);
    case 'heal': return healMe(b, e.n, on);
    case 'ward': b.ward += e.n; return;
    case 'buff': return buff(b, target, e.atk, e.hp, on);
    case 'buffAll': return b.line.forEach((u) => buff(b, u, e.atk, e.hp, on));
    case 'buffOthers': return b.line.forEach((u) => u !== self && buff(b, u, e.atk, e.hp, on));
    case 'buffAdjacent': return [b.line[at - 1], b.line[at + 1]].forEach((u) => buff(b, u, e.atk, e.hp, on));
    case 'buffAhead': if (at > 0) buff(b, b.line[at - 1], e.atk, e.hp, on); return;
    case 'recall': if (target) recall(c, b, target, on); return;
    case 'recallAhead': if (at > 0) recall(c, b, b.line[at - 1], on); return;
    case 'returnSelf': if (self && self.hp > 0) recall(c, b, self, on); return;
    case 'rushFront':
      if (!target) return;
      target.attacks++;
      return setLine(c, b, [target, ...b.line.filter((u) => u !== target)], on);
    case 'toBack': if (self && self.hp > 0) setLine(c, b, [...b.line.filter((u) => u !== self), self], on); return;
    case 'againAhead': if (at > 0) b.line[at - 1].attacks++; return;
    case 'reverse':
      for (const u of b.line) u.attacks++;
      return setLine(c, b, [...b.line].reverse(), on);
    case 'harvest': return hurtFoe(b, Math.max(0, ...b.line.map((_, i) => attackOf(c, b, i))), on, source);
  }
}

// ── 플레이어가 하는 일 ──
export function canPlay(c: Content, b: Battle, uid: number): string | null {
  const i = b.hand.find((x) => x.uid === uid);
  if (!i || b.result) return '지금은 낼 수 없어요';
  const k = c.cards[i.id];
  if (costOf(c, i) > b.mana) return `마나가 ${costOf(c, i) - b.mana} 모자라요`;
  if (k.type !== 'spell' && b.line.length >= lineLimit(c, b)) return '대열이 가득 찼어요';
  if (k.target && !b.line.length) return '고를 동료가 없어요';
  return null;
}

/** at: 동료는 끼워 넣을 자리(0이 맨 앞), 동료를 고르는 주문은 그 동료의 자리 */
export function play(c: Content, b: Battle, uid: number, at: number, on: OnEvent = NONE): boolean {
  if (canPlay(c, b, uid)) return false;
  const i = b.hand.find((x) => x.uid === uid)!;
  const k = c.cards[i.id];
  const target = k.target ? b.line[at] : undefined;
  if (k.target && !target) return false;
  b.mulliganOpen = false;
  b.mana -= costOf(c, i);
  b.hand = b.hand.filter((x) => x !== i);
  let self: Unit | undefined;
  if (k.type !== 'spell') {
    at = Math.max(0, Math.min(at, b.line.length));
    const spot = at === 0 || (at === b.line.length && relic(c, b, 'backVanguard') > 0);
    const quick = (k.vanguard && spot) || has(c, b, 'allVanguard') || !!k.passive?.allVanguard || (i.discount > 0 && relic(c, b, 'backQuick') > 0);
    self = { ...i, atk: k.atk!, hp: k.hp!, maxHp: k.hp!, attacks: quick ? 1 : 0, struck: false, bound: false };
    setLine(c, b, [...b.line.slice(0, at), self, ...b.line.slice(at)], NONE);
  }
  on({ t: k.type === 'legend' ? 'legend' : 'play', id: i.id, uid }, b);
  for (const e of effects(c, b, i.id, 'play')) apply(c, b, e, self, target, on, i.id);
  return true;
}

export interface PlayPreview {
  line: { id: string; atk: number; hp: number }[];
  embers: number; mana: number; hp: number; ward: number;
}
/** 미리보기는 공개된 값만 돌려준다. 되돌린/뽑힌 손패나 괴물 기술은 포함하지 않는다. */
export function publicAfterPlay(c: Content, b: Battle): PlayPreview {
  return { line: b.line.map((u,i) => ({id:u.id, atk:attackOf(c,b,i), hp:u.hp})), embers:b.embers, mana:b.mana, hp:b.hp, ward:b.ward };
}
export function previewPlay(c: Content, b: Battle, uid: number, at: number): PlayPreview | null {
  const copy = structuredClone(b);
  return play(c, copy, uid, at) ? publicAfterPlay(c, copy) : null;
}

export function canAttack(b: Battle, uid: number): boolean {
  const u = b.line.find((x) => x.uid === uid);
  return !!u && !b.result && u.attacks > 0;
}

export function attack(c: Content, b: Battle, uid: number, target: Target, on: OnEvent = NONE): boolean {
  if (!canAttack(b, uid)) return false;
  const minion = target === 'foe' ? undefined : b.minions.find((m) => m.uid === target);
  if (target !== 'foe' && !minion) return false;
  const at = b.line.findIndex((x) => x.uid === uid);
  const u = b.line[at];
  const k = c.cards[u.id];
  const n = attackOf(c, b, at);
  b.mulliganOpen = false;
  u.attacks--;
  u.struck = true;
  b.attacked = true;
  b.strikes = (b.strikes ?? 0) + 1;
  on({ t: 'attack', uid, target }, b);
  if (minion) hurtMinion(b, minion, n, on, u.id); else hurtFoe(b, n, on, u.id);
  if (b.result) return true;
  for (const near of [b.line[at - 1], b.line[at + 1]]) {
    const s = near && c.cards[near.id].passive?.sparkAdjacent;
    if (s) addEmbers(b, s, on);
  }
  const thorns = currentMove(c, b).stance?.thorns;
  if (thorns && target === 'foe') {
    remember(c, b, moveKey(c, b));
    u.hp -= thorns; // 가시는 스스로 찔린 것이라 대신 맞아 줄 수 없다
    on({ t: 'hit', who: u.uid, n: thorns }, b);
  }
  if (u.hp > 0) for (const e of k.hit ?? []) apply(c, b, e, u, undefined, on, u.id);
  bury(c, b, on);
  if (b.strikes === 3) draw(c, b, relic(c, b, 'thirdDraw'), on);
  return true;
}

/** 기술의 주인. 사나운 괴물이 물려받은 기술은 원래 괴물의 것이라, 도감과 소리가 이어진다 */
export function moveOwner(c: Content, foe: string, key: string): string {
  const base = c.monsters[foe]?.base;
  return base && c.monsters[base].moves[key] ? base : foe;
}
function remember(c: Content, b: Battle, key: string): void {
  const full = `${moveOwner(c, b.foe.id, key)}.${key}`;
  if (!b.seen.includes(full)) b.seen.push(full);
}

export function endTurn(c: Content, b: Battle, on: OnEvent = NONE): boolean {
  if (b.result) return false;
  b.mulliganOpen = false;
  for (const u of [...b.line]) {
    const k = c.cards[u.id];
    for (const e of [...(k.end ?? []), ...(u.struck ? [] : effects(c, b, u.id, 'rest'))]) apply(c, b, e, u, undefined, on, u.id);
  }
  if (b.result) return true;
  const anyway = has(c, b, 'growAnyway');
  for (const u of b.line) {
    const k = c.cards[u.id];
    if (k.grow && (!u.struck || anyway)) buff(b, u, k.grow, k.grow, on, 'grow');
  }
  const calm = !b.attacked && b.line.some((u) => u.attacks > 0);
  if (calm) b.ward += relic(c, b, 'calmWard');
  b.foe.dizzy = false;
  if (b.practiceDamage) {
    b.practiceDamage[b.turn - 1] ??= 0;
    if (b.turn >= c.practice.turns) b.result = 'won';
  } else foeTurn(c, b, on);
  if (!b.result) beginTurn(c, b, on);
  if (calm) for (const u of b.line) if (u.attacks > 0 && trait(c, b, u.id, 'calmAgain')) u.attacks++;
  return true;
}

// ── 괴물 차례 ──
function foeTurn(c: Content, b: Battle, on: OnEvent): void {
  const key = moveKey(c, b);
  const settled = new Set(b.minions.map((m) => m.uid)); // 이번 차례에 막 나온 졸개는 물지 않는다
  on({ t: 'move', key }, b);
  const name = c.monsters[b.foe.id].moves[key].name;
  for (const e of currentMove(c, b).act) foeAct(c, b, e, name, on);
  remember(c, b, key);
  bury(c, b, on);
  for (const m of [...b.minions]) {
    if (b.result || !b.minions.includes(m) || !settled.has(m.uid)) continue;
    on({ t: 'attack', uid: m.uid, target: 'me' }, b);
    hurtMe(b, c.minions[m.id].atk, c.minions[m.id].name, on);
  }
  if (rageOf(c, b)) hurtMe(b, rageOf(c, b), '사나워진 기세', on);
  // 새 순서로 넘어가는 것은 괴물 차례가 끝날 때뿐이다. 이미 보여 준 낌새는 바뀌지 않는다
  const m = monsterOf(c, b);
  if (b.foe.phase === 1 && m.pattern2 && b.foe.hp <= m.hp * (m.below ?? 0)) { b.foe.phase = 2; b.foe.step = 0; }
  else b.foe.step++;
}

function foeAct(c: Content, b: Battle, e: FoeEffect, name: string, on: OnEvent): void {
  if (b.result) return;
  switch (e.do) {
    case 'strike': {
      const wall = b.line.length > 0 && trait(c, b, b.line[0].id, 'frontWall') > 0;
      const over = b.line.length ? hurtUnit(c, b, b.line[0], e.n, on) : e.n;
      if (wall) return bury(c, b, on);
      // 넘친 피해는 이미 방패를 거쳤으니 다시 줄이지 않는다
      if (over > 0) hurtMe(b, b.line.length ? over + b.ward : over, name, on);
      return bury(c, b, on);
    }
    case 'direct': return hurtMe(b, e.n, name, on);
    case 'sweep':
      b.line.filter((_, i) => !isHidden(c, b, i)).forEach((u) => hurtUnit(c, b, u, e.n, on));
      return bury(c, b, on);
    case 'snipe':
      if (b.line.length) hurtUnit(c, b, b.line[b.line.length - 1], e.n, on); else hurtMe(b, e.n, name, on);
      return bury(c, b, on);
    case 'mend': {
      const n = Math.min(e.n, b.foe.maxHp - b.foe.hp);
      b.foe.hp += n;
      if (n) on({ t: 'heal', who: 'foe', n }, b);
      return;
    }
    case 'bind': if (b.line[0]) { b.line[0].bound = true; on({ t: 'bind', uid: b.line[0].uid }, b); } return;
    case 'douse': b.embers = Math.floor(b.embers / 2); return on({ t: 'douse' }, b);
    case 'dizzy': b.foe.dizzy = true; return on({ t: 'dizzy' }, b);
    case 'summon': {
      const k = c.minions[e.id];
      for (let i = 0; i < e.count && b.minions.length < 3; i++) {
        b.minions.push({ uid: b.nextUid++, id: e.id, hp: k.hp, maxHp: k.hp });
      }
      return on({ t: 'summon' }, b);
    }
    case 'ifCrowd': return (b.line.length >= e.min ? e.then : e.else ?? []).forEach((x) => foeAct(c, b, x, name, on));
    case 'ifAttacked': return (b.attacked ? e.then : e.else ?? []).forEach((x) => foeAct(c, b, x, name, on));
    case 'cull': {
      // 체력이 같으면 앞에 선 동료를 노린다
      const weak = b.line.reduce<Unit | undefined>((w, u) => (!w || u.hp < w.hp ? u : w), undefined);
      const over = weak ? hurtUnit(c, b, weak, e.n, on) : e.n;
      if (over > 0) hurtMe(b, weak ? over + b.ward : over, name, on);
      return bury(c, b, on);
    }
    case 'drag': if (b.line.length > 1) setLine(c, b, [b.line[b.line.length - 1], ...b.line.slice(0, -1)], on); return;
    case 'perHand': return hurtMe(b, b.hand.length * e.n, name, on);
  }
}
