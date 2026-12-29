import cardFile from '../data/cards.json';
import enemyFile from '../data/enemies.json';
import { parseContent, type EffectKind } from '../src/logic/content.ts';
import type { Doll, Foe, Night } from '../src/logic/night.ts';

export { cardFile, enemyFile };
export const content = parseContent(cardFile, enemyFile);

/** 그 효과를 가진 첫 카드와 수치. 수치는 언제나 data/에서 읽는다. */
export function cardWith(kind: EffectKind) {
  const def = Object.values(content.cards).find((c) => c.effects.some((e) => e.do === kind))!;
  const effect = def.effects.find((e) => e.do === kind)!;
  return { id: def.id, power: def.power, n: effect.n ?? 0, tokenPower: effect.power ?? 0 };
}
export const plain = Object.values(content.cards).find((c) => c.effects.length === 0)!;

/** 원하는 판을 직접 차린다. 손·이불·덱은 카드 id 또는 [id, 힘], 악몽은 힘으로 적는다. */
export function table(o: {
  hand?: (string | [string, number])[]; mine?: (string | [string, number])[]; deck?: string[];
  foe?: number[]; queue?: (number | { power: number; hit: number })[]; dream?: number; enemy?: string; records?: boolean[];
}): Night {
  let uid = 0;
  const doll = (d: string | [string, number]): Doll =>
    typeof d === 'string' ? { uid: uid++, id: d, power: content.cards[d].power } : { uid: uid++, id: d[0], power: d[1] };
  const foe = (f: number | { power: number; hit: number }): Foe => ({ uid: uid++, ...(typeof f === 'number' ? { power: f } : f) });
  const s: Night = {
    enemy: o.enemy ?? Object.keys(content.enemies)[0], rng: 1, nextUid: 0,
    hand: (o.hand ?? []).map(doll), mine: (o.mine ?? []).map(doll), deck: (o.deck ?? []).map(doll),
    foe: (o.foe ?? []).map(foe), queue: (o.queue ?? []).map(foe),
    dream: o.dream ?? 0, used: 0, records: (o.records ?? []).map((won) => ({ mine: 0, foe: 0, won, used: 0 })), result: null,
  };
  s.nextUid = uid;
  return s;
}
export const powers = (list: { power: number }[]) => list.map((c) => c.power);
