// 밤 하나(꿈 세 번)의 규칙. 화면을 모른다. 규칙의 말뜻은 docs/기획서.md를 따른다.
import type { Content, Effect, EffectKind } from './content.ts';
import { shuffle } from './rng.ts';

/** 이불·손·덱에 있는 인형. id가 null이면 솜뭉치다. */
export interface Doll { uid: number; id: string | null; power: number }
export interface Foe { uid: number; power: number; hit?: number }
export interface DreamRecord { mine: number; foe: number; won: boolean; used: number }

export interface Night {
  enemy: string;
  rng: number;
  nextUid: number;
  deck: Doll[]; // 마지막 장이 다음에 뽑을 카드
  hand: Doll[];
  mine: Doll[];
  foe: Foe[];
  queue: Foe[]; // 첫 장만 플레이어에게 보여 준다
  dream: number;
  used: number; // 이번 꿈에 놓은 카드 수
  records: DreamRecord[];
  result: 'won' | 'lost' | null;
}

export type NightAction = { type: 'place'; uid: number; pos: number } | { type: 'pass' };

/** 연출용 기록. 규칙은 이 목록을 다시 읽지 않는다. */
export type NightEvent =
  | { type: 'place'; uid: number }
  | { type: 'grow'; uids: number[]; n: number }
  | { type: 'hit'; by: 'doll' | 'foe'; uids: number[]; n: number }
  | { type: 'token'; uids: number[] }
  | { type: 'draw'; uids: number[] }
  | { type: 'foe'; uid: number }
  | { type: 'pass'; auto: boolean }
  | { type: 'dreamEnd'; dream: number; mine: number; foe: number; won: boolean }
  | { type: 'oversleep'; uids: number[] }
  | { type: 'comfort'; uids: number[]; n: number }
  | { type: 'dreamStart'; dream: number }
  | { type: 'nightEnd'; won: boolean };

/** 일이 일어난 직후 불린다. s는 계속 바뀌므로 남겨 두려면 복사해야 한다. */
export type Listener = (e: NightEvent, s: Night) => void;
const silent: Listener = () => {};

export const total = (list: readonly { power: number }[]): number => {
  let n = 0;
  for (const c of list) n += c.power;
  return n;
};
export const strongest = <T extends { power: number }>(list: readonly T[]): T | undefined => {
  let best: T | undefined;
  for (const c of list) if (!best || c.power > best.power) best = c;
  return best;
};
export const effectOf = (c: Content, d: Doll, kind: EffectKind): Effect | undefined =>
  d.id === null ? undefined : c.cards[d.id].effects.find((e) => e.do === kind);

const copy = <T extends object>(list: readonly T[]): T[] => list.map((x) => ({ ...x }));
export const cloneNight = (s: Night): Night => ({
  ...s, deck: copy(s.deck), hand: copy(s.hand), mine: copy(s.mine), foe: copy(s.foe), queue: copy(s.queue), records: copy(s.records),
});

export function newNight(c: Content, deck: readonly string[], enemy: string, seed: number): Night {
  const s: Night = {
    enemy, rng: seed | 0, nextUid: deck.length, deck: [], hand: [], mine: [], foe: [], queue: [],
    dream: 0, used: 0, records: [], result: null,
  };
  s.deck = shuffle(s, deck.map((id, uid) => ({ uid, id, power: c.cards[id].power })));
  draw(s, c.rules.openingHand);
  dealNightmares(c, s);
  return s;
}

function draw(s: Night, n: number): number[] {
  const got: number[] = [];
  for (let i = 0; i < n && s.deck.length; i++) {
    const d = s.deck.pop()!;
    s.hand.push(d);
    got.push(d.uid);
  }
  return got;
}

function dealNightmares(c: Content, s: Night): void {
  s.foe = [];
  s.used = 0;
  s.queue = shuffle(s, c.enemies[s.enemy].rounds[s.dream]).map((f) => ({ ...f, uid: s.nextUid++ }));
}

function weaken(list: { power: number }[], n: number): void {
  for (const x of list) x.power = Math.max(0, x.power - n);
}

/** 카드 한 장을 놓고 적힌 효과까지 푼다. 악몽의 차례는 넣지 않는다. s를 바꾼다. */
export function placeInto(c: Content, s: Night, uid: number, pos: number, on: Listener = silent): void {
  const at = s.hand.findIndex((d) => d.uid === uid);
  if (at < 0) throw new Error(`손에 없는 카드: ${uid}`);
  if (s.mine.length >= c.rules.boardLimit) throw new Error('이불에 자리가 없음');
  if (!Number.isInteger(pos) || pos < 0 || pos > s.mine.length) throw new Error(`없는 자리: ${pos}`);

  const others = [...s.mine];
  const behind = total(s.mine) < total(s.foe);
  const [doll] = s.hand.splice(at, 1);
  s.mine.splice(pos, 0, doll);
  s.used++;
  on({ type: 'place', uid }, s);

  const grow = (list: Doll[], n: number) => {
    if (!list.length || !n) return;
    for (const d of list) d.power += n;
    on({ type: 'grow', uids: list.map((d) => d.uid), n }, s);
  };
  const hit = (list: Foe[], n: number) => {
    if (!list.length) return;
    weaken(list, n);
    on({ type: 'hit', by: 'doll', uids: list.map((f) => f.uid), n }, s);
  };

  for (const e of c.cards[doll.id!].effects) {
    const n = e.n ?? 0;
    switch (e.do) {
      case 'selfIfBehind': if (behind) grow([doll], n); break;
      case 'buffAdjacent': grow([s.mine[pos - 1], s.mine[pos + 1]].filter(Boolean), n); break;
      case 'buffAll': grow(others, n); break;
      case 'selfPerAlly': grow([doll], others.length * n); break;
      case 'hitStrongest': hit([strongest(s.foe)].filter((f) => f !== undefined), n); break;
      case 'hitAll': hit(s.foe, n); break;
      case 'hitNext': hit(s.queue.slice(0, 1), n); break;
      case 'draw': {
        const uids = draw(s, n);
        if (uids.length) on({ type: 'draw', uids }, s);
        break;
      }
      case 'token': {
        const uids: number[] = [];
        for (let i = 0; i < n && s.mine.length < c.rules.boardLimit; i++) {
          uids.push(s.nextUid);
          s.mine.splice(pos + 1, 0, { uid: s.nextUid++, id: null, power: e.power! });
        }
        if (uids.length) on({ type: 'token', uids }, s);
        break;
      }
      case 'hold': case 'stay': case 'loseBuffHand': break; // 꿈이 끝날 때 푼다
      default: throw new Error(`처리하지 않은 효과: ${e.do satisfies never}`);
    }
  }
}

function foeTurn(s: Night, on: Listener): void {
  const f = s.queue.shift();
  if (!f) return;
  s.foe.push(f);
  on({ type: 'foe', uid: f.uid }, s);
  const target = f.hit ? strongest(s.mine) : undefined;
  if (target) {
    weaken([target], f.hit!);
    on({ type: 'hit', by: 'foe', uids: [target.uid], n: f.hit! }, s);
  }
}

function endDream(c: Content, s: Night, on: Listener): void {
  const mine = total(s.mine), foe = total(s.foe);
  const won = mine >= foe; // 같으면 플레이어가 이긴다
  s.records.push({ mine, foe, won, used: s.used });
  on({ type: 'dreamEnd', dream: s.dream, mine, foe, won }, s);

  const wins = s.records.filter((r) => r.won).length;
  if (wins >= c.rules.roundsToWin || s.records.length - wins >= c.rules.roundsToWin) {
    s.result = wins >= c.rules.roundsToWin ? 'won' : 'lost';
    on({ type: 'nightEnd', won: s.result === 'won' }, s);
    return;
  }

  const sleepers = s.hand.filter((d) => effectOf(c, d, 'hold'));
  for (const d of sleepers) d.power += effectOf(c, d, 'hold')!.n!;
  if (sleepers.length) on({ type: 'oversleep', uids: sleepers.map((d) => d.uid) }, s);
  if (!won) {
    let n = 0;
    for (const d of s.mine) n += effectOf(c, d, 'loseBuffHand')?.n ?? 0;
    if (n && s.hand.length) {
      for (const d of s.hand) d.power += n;
      on({ type: 'comfort', uids: s.hand.map((d) => d.uid), n }, s);
    }
  }

  s.mine = s.mine.filter((d) => effectOf(c, d, 'stay')).map((d) => ({ ...d, power: Math.floor(d.power / 2) }));
  const drawn = c.rules.drawAfterRound[s.dream];
  s.dream++;
  dealNightmares(c, s);
  on({ type: 'dreamStart', dream: s.dream }, s);
  const uids = draw(s, drawn);
  if (uids.length) on({ type: 'draw', uids }, s);
}

export const canPlace = (c: Content, s: Night): boolean =>
  s.result === null && s.hand.length > 0 && s.mine.length < c.rules.boardLimit;

function pass(c: Content, s: Night, auto: boolean, on: Listener): void {
  on({ type: 'pass', auto }, s);
  while (s.queue.length && total(s.foe) <= total(s.mine)) foeTurn(s, on);
  endDream(c, s, on);
}

/** 행동 하나와 그 뒤에 저절로 이어지는 일을 모두 처리한다. s를 바꾼다. */
export function actInto(c: Content, s: Night, a: NightAction, on: Listener = silent): void {
  if (s.result) throw new Error('이미 끝난 밤');
  if (a.type === 'pass') pass(c, s, false, on);
  else {
    placeInto(c, s, a.uid, a.pos, on);
    foeTurn(s, on);
  }
  // 손패나 자리가 없으면 저절로 그만이 된다
  while (!s.result && !canPlace(c, s)) pass(c, s, true, on);
}

export interface Frame { event: NightEvent; view: Night }

/** 원래 상태를 건드리지 않고 새 상태와 일어난 일 목록을 돌려준다. */
export function act(c: Content, s: Night, a: NightAction): { state: Night; frames: Frame[] } {
  const state = cloneNight(s);
  const frames: Frame[] = [];
  actInto(c, state, a, (event, now) => frames.push({ event, view: cloneNight(now) }));
  return { state, frames };
}

export interface Preview {
  mine: number; foe: number;
  changes: Record<number, number>; // uid → 힘이 바뀌는 양(이불, 나온 악몽, 다음 악몽)
  tokens: number[]; // 새로 생길 솜뭉치의 힘
  draws: number; // 뽑는 장수. 무엇이 나올지는 알리지 않는다
}

/** 실제 규칙을 복사본에서 돌려, 놓은 직후 어떻게 될지 구한다. */
export function preview(c: Content, s: Night, uid: number, pos: number): Preview {
  const t = cloneNight(s);
  let draws = 0;
  placeInto(c, t, uid, pos, (e) => { if (e.type === 'draw') draws += e.uids.length; });
  const powers = (n: Night) => new Map([...n.hand.filter((d) => d.uid === uid), ...n.mine, ...n.foe, ...n.queue.slice(0, 1)].map((d) => [d.uid, d.power]));
  const before = powers(s);
  const changes: Record<number, number> = {};
  for (const [id, p] of powers(t)) if (before.has(id) && before.get(id) !== p) changes[id] = p - before.get(id)!;
  return {
    mine: total(t.mine), foe: total(t.foe), changes, draws,
    tokens: t.mine.filter((d) => d.uid >= s.nextUid).map((d) => d.power),
  };
}
