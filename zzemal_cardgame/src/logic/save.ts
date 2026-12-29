// 저장 형식과 검사. 어디에 저장할지는 화면 쪽이 정한다.
import type { Content } from './content.ts';
import type { Journey } from './journey.ts';

export const SAVE_VERSION = 1;

export const encodeSave = (j: Journey): string => JSON.stringify({ version: SAVE_VERSION, journey: j });

/** 읽을 수 없는 저장이면 null. 데이터가 바뀌어 없는 카드가 든 저장도 버린다. */
export function decodeSave(c: Content, text: string): Journey | null {
  try {
    const data = JSON.parse(text);
    return data.version === SAVE_VERSION && isJourney(c, data.journey) ? data.journey : null;
  } catch {
    return null;
  }
}

const int = (n: unknown): n is number => Number.isInteger(n);
const list = (v: unknown, ok: (x: any) => boolean): boolean => Array.isArray(v) && v.every(ok);

function isJourney(c: Content, j: any): j is Journey {
  const card = (id: unknown) => typeof id === 'string' && Object.hasOwn(c.cards, id);
  const enemy = (id: unknown) => typeof id === 'string' && Object.hasOwn(c.enemies, id);
  const doll = (d: any) => int(d?.uid) && int(d.power) && (d.id === null || card(d.id));
  const foe = (f: any) => int(f?.uid) && int(f.power) && (f.hit === undefined || int(f.hit));
  const night = (n: any) =>
    enemy(n?.enemy) && int(n.rng) && int(n.nextUid) && int(n.used) &&
    int(n.dream) && n.dream >= 0 && n.dream < c.enemies[n.enemy].rounds.length &&
    list(n.deck, doll) && list(n.hand, doll) && list(n.mine, doll) && list(n.foe, foe) && list(n.queue, foe) &&
    list(n.records, (r) => int(r?.mine) && int(r.foe) && int(r.used) && typeof r.won === 'boolean') &&
    [null, 'won', 'lost'].includes(n.result);
  return (
    int(j?.seed) && int(j.rng) && int(j.sleep) && int(j.node) && j.node >= 0 && j.node < c.run.length &&
    ['choose', 'night', 'reward', 'shop', 'end'].includes(j.phase) &&
    list(j.deck, card) && list(j.bag, card) && list(j.offer, card) && list(j.options, enemy) &&
    list(j.history, (h) => enemy(h?.enemy) && typeof h.won === 'boolean' && int(h.sleep) && list(h.dreams, (d) => typeof d === 'boolean')) &&
    (j.phase === 'night' ? night(j.night) : j.night === null) &&
    (j.phase !== 'choose' || j.options.length > 0) &&
    (j.phase === 'end') === ['won', 'bossLost', 'noSleep'].includes(j.ending)
  );
}
