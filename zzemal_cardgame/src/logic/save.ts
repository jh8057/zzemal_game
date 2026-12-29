// 저장 형식과 검사. 데이터가 바뀌어 없는 카드·괴물이 든 저장은 버린다.
import type { Adventure } from './adventure.ts';
import type { Content } from './content.ts';

export const SAVE_VERSION = 1;
export const encodeSave = (a: Adventure): string => JSON.stringify({ version: SAVE_VERSION, adventure: a });

const PHASES = ['partner', 'deck', 'map', 'battle', 'reward', 'legend', 'camp', 'defeat', 'clear'];
const int = (n: unknown) => Number.isInteger(n);
const list = (v: unknown, ok: (x: any) => boolean) => Array.isArray(v) && v.every(ok);

export function decodeSave(c: Content, text: string): Adventure | null {
  try {
    const d = JSON.parse(text);
    const a = d.adventure;
    const known = (table: object) => (id: unknown) => typeof id === 'string' && Object.hasOwn(table, id);
    const card = known(c.cards), node = known(c.nodes), foe = known(c.monsters);
    const inst = (i: any) => int(i?.uid) && card(i.id) && int(i.discount);
    const battle = (b: any) =>
      foe(b?.foe?.id) && [b.rng, b.nextUid, b.turn, b.mana, b.manaMax, b.hp, b.maxHp, b.ward, b.embers, b.foe.hp, b.foe.step].every(int) &&
      [1, 2].includes(b.foe.phase) && list(b.deck, inst) && list(b.hand, inst) &&
      list(b.line, (u) => inst(u) && [u.atk, u.hp, u.maxHp, u.attacks].every(int)) &&
      list(b.minions, (m) => known(c.minions)(m?.id) && int(m.hp)) && Array.isArray(b.seen);
    const ok = d.version === SAVE_VERSION && PHASES.includes(a.phase) && [a.rng, a.hp, a.maxHp, a.picks].every(int) &&
      list(a.owned, card) && list(a.deck, card) && list(a.bag, card) && list(a.offer, card) && list(a.path, node) &&
      list(a.known, (k) => typeof k === 'string') && list(a.met, foe) &&
      (a.lead === null ? a.phase === 'partner' : card(a.lead)) && (a.at === null || node(a.at)) &&
      (a.phase === 'battle' ? battle(a.battle) : a.battle === null) && (a.phase !== 'defeat' || foe(a.lastFoe));
    return ok ? a : null;
  } catch {
    return null;
  }
}
