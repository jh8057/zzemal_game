// 저장 형식과 검사. 데이터가 바뀌어 없는 카드·괴물이 든 저장은 버린다.
import type { Adventure } from './adventure.ts';
import { newAdventure } from './adventure.ts';
import type { Content } from './content.ts';

export const SAVE_VERSION = 6;
export const encodeSave = (a: Adventure): string => JSON.stringify({ version: SAVE_VERSION, adventure: a });

const PHASES = ['partner', 'deck', 'map', 'battle', 'reward', 'legend', 'camp', 'defeat', 'clear', 'event'];
const int = (n: unknown) => Number.isInteger(n);
const list = (v: unknown, ok: (x: any) => boolean) => Array.isArray(v) && v.every(ok);

/** 갈림길 지도 때의 저장. 카드, 덱, 도감은 살리고 숲은 처음부터 걷는다 */
function fromFirst(c: Content, old: any): Adventure {
  const a = newAdventure(c, old.rng);
  for (const k of ['owned', 'deck', 'lead', 'known', 'met', 'walks', 'clears'] as const) (a as any)[k] = old[k];
  a.phase = old.lead === null ? 'partner' : 'deck';
  return a;
}

export function decodeSave(c: Content, text: string): Adventure | null {
  try {
    const d = JSON.parse(text);
    const a = d.version === 1 ? fromFirst(c, d.adventure) : d.adventure;
    if (d.version === 1 || d.version === 2) { a.deckSlots = [{ name: '덱 1', cards: [...a.deck] }]; a.activeDeck = 0; }
    if (d.version <= 3) { a.eventBag = []; a.trailEvent = null; a.discounts = {}; }
    if (d.version <= 4) { a.relics = []; a.relicBag = []; a.relicOffer = []; }
    if (d.version <= 5) a.lastRecap = null;
    const known = (table: object) => (id: unknown) => typeof id === 'string' && Object.hasOwn(table, id);
    const card = known(c.cards), node = known(c.nodes), foe = known(c.monsters);
    const inField = (p: any) => Number.isFinite(p?.x) && Number.isFinite(p?.y) && '.,:='.includes(c.field.rows[Math.floor(p.y)]?.[Math.floor(p.x)] ?? '#');
    const inst = (i: any) => int(i?.uid) && card(i.id) && int(i.discount) && (i.trailDiscount === undefined || (int(i.trailDiscount) && i.trailDiscount > 0 && i.trailDiscount < c.cards[i.id].cost));
    const countTable = (r:any, check:(id:string)=>boolean) => r && typeof r==='object' && !Array.isArray(r) && Object.entries(r).every(([id,n])=>check(id)&&int(n)&&Number(n)>=0);
    const stats = (s:any) => s===undefined || (s && countTable(s.damage,card) && countTable(s.received,()=>true) && int(s.maxBurst) && s.maxBurst>=0 && s.growth && typeof s.growth==='object' && Object.values(s.growth).every((g:any)=>g&&card(g.id)&&int(g.n)&&g.n>=0));
    const battle = (b: any) =>
      foe(b?.foe?.id) && [b.rng, b.nextUid, b.turn, b.mana, b.manaMax, b.hp, b.maxHp, b.ward, b.embers, b.foe.hp, b.foe.step].every(int) &&
      [1, 2].includes(b.foe.phase) && list(b.deck, inst) && list(b.hand, inst) &&
      list(b.line, (u) => inst(u) && [u.atk, u.hp, u.maxHp, u.attacks].every(int)) &&
      list(b.minions, (m) => known(c.minions)(m?.id) && int(m.hp)) && Array.isArray(b.seen) && stats(b.stats) && (b.mulliganOpen===undefined || typeof b.mulliganOpen==='boolean') && (b.relics === undefined || list(b.relics, known(c.relics)));
    const record = (r:any, check:(id:unknown)=>boolean) => r===null || (r && check(r.id) && int(r.n) && r.n>=0);
    const recap = (r:any) => r===null || (r && ['won','lost'].includes(r.result) && int(r.maxBurst) && r.maxBurst>=0 && record(r.damage,card) && record(r.growth,card) && record(r.received,k=>typeof k==='string'));
    const ok = [1, 2, 3, 4, 5, SAVE_VERSION].includes(d.version) && PHASES.includes(a.phase) && recap(a.lastRecap) && [a.rng, a.hp, a.maxHp, a.picks].every(int) &&
      list(a.owned, card) && list(a.deck, card) && list(a.deckSlots, (s) => typeof s?.name === 'string' && s.name.trim().length > 0 && s.name.length <= 24 && list(s.cards, card)) && a.deckSlots.length > 0 && a.deckSlots.length <= 5 && int(a.activeDeck) && a.activeDeck >= 0 && a.activeDeck < a.deckSlots.length && list(a.bag, card) && list(a.offer, card) && list(a.done, node) && inField(a.pos) &&
      list(a.relics, known(c.relics)) && new Set(a.relics).size === a.relics.length && list(a.relicBag, known(c.relics)) && list(a.relicOffer, known(c.relics)) && a.relicOffer.every((id:string)=>!a.relics.includes(id)) &&
      list(a.eventBag, known(c.events)) && (a.phase === 'event' ? known(c.events)(a.trailEvent) : a.trailEvent === null) &&
      a.discounts && typeof a.discounts === 'object' && !Array.isArray(a.discounts) && Object.entries(a.discounts).every(([id,n]) => card(id) && int(n) && Number(n) > 0 && Number(n) < c.cards[id].cost) &&
      list(a.known, (k) => typeof k === 'string') && list(a.met, foe) &&
      (a.lead === null ? a.phase === 'partner' : card(a.lead)) && (a.at === null || node(a.at)) &&
      (a.phase === 'battle' ? battle(a.battle) : a.battle === null) && (a.phase !== 'defeat' || foe(a.lastFoe));
    return ok ? a : null;
  } catch {
    return null;
  }
}
