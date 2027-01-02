// 난이도 확인용 봇. '초행'은 낌새의 뜻을 모르고, '경험자'는 다음 기술을 알고 대비한다.
import { attack, attackOf, canAttack, canPlay, card, currentMove, endTurn, isHidden, play, type Battle, type Target } from './battle.ts';
import type { Content } from './content.ts';

export type BotKind = 'random' | 'novice' | 'expert';

function value(c: Content, b: Battle): number {
  if (b.result === 'won') return 10000 + b.hp;
  if (b.result === 'lost') return -10000;
  let v = b.hp * 1.6 - b.foe.hp * 1.5 + b.embers * 1.7 + b.hand.length * 1.6;
  if (b.foe.dizzy) v += 6;
  b.line.forEach((u, i) => {
    v += attackOf(c, b, i) * 1.8 + Math.min(u.hp, 9) * 0.8 + (card(c, u.id).grow ?? 0) * 2 + (card(c, u.id).passive ? 1.5 : 0) + (card(c, u.id).end ? 2 : 0);
    if (isHidden(c, b, i)) v += 0.3;
    if (u.bound) v -= attackOf(c, b, i);
  });
  for (const m of b.minions) v -= c.minions[m.id].atk * 3 + m.hp;
  for (const h of b.hand) v += h.discount * 0.8;
  return v;
}

/** 초행 봇이 내다보는 괴물 차례: 늘 '맨 앞을 조금 때린다'고만 여긴다 */
function guess(c: Content): Content {
  const act = [{ do: 'strike' as const, n: 4 }];
  const monsters = Object.fromEntries(Object.entries(c.monsters).map(([id, m]) => [id, {
    ...m, moves: Object.fromEntries(Object.entries(m.moves).map(([k, v]) => [k, { ...v, stance: undefined, act }])),
  }]));
  return { ...c, monsters };
}
const guessed = new WeakMap<Content, Content>();

export type Action = { do: 'play'; uid: number; at: number } | { do: 'attack'; uid: number; target: Target };
export const act = (c: Content, b: Battle, a: Action): boolean => (a.do === 'play' ? play(c, b, a.uid, a.at) : attack(c, b, a.uid, a.target));

function options(c: Content, b: Battle): Action[] {
  const out: Action[] = [];
  const seen = new Set<string>();
  for (const i of b.hand) {
    const key = `${i.id}/${i.discount}`;
    if (seen.has(key) || canPlay(c, b, i.uid)) continue;
    seen.add(key);
    const k = card(c, i.id);
    const spots = k.type !== 'spell' ? b.line.length + 1 : k.target ? b.line.length : 1;
    for (let at = 0; at < spots; at++) out.push({ do: 'play', uid: i.uid, at });
  }
  for (const u of b.line) if (canAttack(b, u.uid)) {
    out.push({ do: 'attack', uid: u.uid, target: 'foe' });
    if (b.minions.length) out.push({ do: 'attack', uid: u.uid, target: b.minions[0].uid });
  }
  return out;
}

/** 지금 가장 나은 한 수. 턴을 끝내는 편이 나으면 null */
export function bestAction(c: Content, b: Battle, kind: BotKind): Action | null {
  if (!guessed.has(c)) guessed.set(c, guess(c));
  const view = kind === 'expert' ? c : guessed.get(c)!;
  const look = (acts: Action[]): number => {
    const y = structuredClone(b);
    const cards = y.deck.length;
    // 뽑을 카드를 미리 알지 못하게, 내다볼 때는 덱을 모두 같은 카드로 바꾼다
    y.deck = y.deck.map((d) => ({ ...d, id: 'shield', discount: 0 }));
    for (const a of acts) act(view, y, a);
    const drew = cards - y.deck.length;
    endTurn(view, y);
    let v = value(c, y) + drew * 0.5;
    // 들숨처럼 두 차례에 걸친 기술은 경험자가 한 차례 더 내다본다
    if (kind === 'expert' && !y.result && currentMove(c, b).act.length === 0) { endTurn(view, y); v = v * 0.4 + value(c, y) * 0.6; }
    return v;
  };
  let best = look([]) + 1e-6;
  let pick: Action | null = null;
  for (const a of options(c, b)) {
    const y = structuredClone(b);
    act(view, y, a);
    // 한 수 더: 이어지는 공격까지 묶어 본다(선봉, 한 번 더 공격)
    const v = Math.max(look([a]), ...y.line.filter((u) => canAttack(y, u.uid)).map((u) => look([a, { do: 'attack', uid: u.uid, target: 'foe' }])));
    if (v > best) { best = v; pick = a; }
  }
  return pick;
}

export function botTurn(c: Content, b: Battle, kind: BotKind, rand: () => number): void {
  for (let i = 0; i < 30 && !b.result; i++) {
    let pick: Action | null;
    if (kind === 'random') {
      const o = options(c, b);
      pick = !o.length || i >= 12 || rand() < 0.1 ? null : o[Math.floor(rand() * o.length)];
    } else pick = bestAction(c, b, kind);
    if (!pick) break;
    act(c, b, pick);
  }
  endTurn(c, b);
}

export function botBattle(c: Content, b: Battle, kind: BotKind, rand: () => number): Battle {
  while (!b.result && b.turn < 60) botTurn(c, b, kind, rand);
  return b;
}
