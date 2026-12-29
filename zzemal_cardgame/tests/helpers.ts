import { content as c } from '../src/data.ts';
import { startBattle, type Battle, type Unit } from '../src/logic/battle.ts';

export { c };
/** 손패와 대열을 마음대로 꾸민 싸움. 첫 번째 동료가 맨 앞이다 */
export function setup(foe: string, line: string[] = [], hand: string[] = [], mana = 7): Battle {
  const b = startBattle(c, foe, Array(20).fill('newt'), 30, 30, 1);
  b.mana = b.manaMax = mana;
  b.hand = hand.map((id) => ({ uid: b.nextUid++, id, discount: 0 }));
  b.line = line.map((id): Unit => {
    const k = c.cards[id];
    return { uid: b.nextUid++, id, discount: 0, atk: k.atk!, hp: k.hp!, maxHp: k.hp!, attacks: 1, struck: false, bound: false };
  });
  return b;
}
/** 괴물이 이 기술을 할 차례로 맞춘다 */
export function about(b: Battle, move: string): Battle {
  const m = c.monsters[b.foe.id];
  b.foe.step = m.pattern.indexOf(move);
  if (b.foe.step < 0) { b.foe.phase = 2; b.foe.step = m.pattern2!.indexOf(move); }
  return b;
}
export const ids = (b: Battle) => b.line.map((u) => u.id);
