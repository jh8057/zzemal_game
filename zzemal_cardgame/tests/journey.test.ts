import { describe, expect, it } from 'vitest';
import { canBuy, canRemove, drawOffer, newJourney, sleepChange, step, type Journey, type JourneyAction } from '../src/logic/journey.ts';
import { decodeSave, encodeSave } from '../src/logic/save.ts';
import { random } from '../src/logic/rng.ts';
import { content, plain, table } from './helpers.ts';

const { rules } = content;
const go = (j: Journey, a: JourneyAction) => step(content, j, a).state;

/** 아무렇게나 고르는 손님. 강한 덱을 쥐여 주면 보스까지도 간다. */
function nextAction(j: Journey, dice: { rng: number }): JourneyAction {
  const pick = <T>(list: T[]) => list[Math.floor(random(dice) * list.length)];
  if (j.phase === 'choose') return { type: 'chooseNight', enemy: pick(j.options) };
  if (j.phase === 'reward') return { type: 'takeReward', card: random(dice) < 0.2 ? null : pick(j.offer) };
  if (j.phase === 'shop') {
    if (canBuy(content, j) && j.offer.length && random(dice) < 0.4) return { type: 'buy', card: pick(j.offer) };
    if (canRemove(content, j) && random(dice) < 0.4) return { type: 'remove', card: pick(j.deck) };
    return { type: 'leaveShop' };
  }
  const n = j.night!;
  if (n.result) return { type: 'leaveNight' };
  if (random(dice) < 0.1) return { type: 'night', action: { type: 'pass' } };
  return { type: 'night', action: { type: 'place', uid: pick(n.hand).uid, pos: n.mine.length } };
}
function playThrough(seed: number, start = newJourney(content, seed), visit: (j: Journey) => Journey = (j) => j): Journey {
  const dice = { rng: seed };
  let j = start;
  while (j.phase !== 'end') j = visit(go(j, nextAction(j, dice)));
  return j;
}
/** 밤을 바로 이기거나 지게 만든 상태 */
function decided(j: Journey, won: boolean, clean = true): Journey {
  const s = go(j, { type: 'chooseNight', enemy: j.options[0] });
  const records = won ? (clean ? [true, true] : [false, true, true]) : [false, false];
  return { ...s, night: { ...table({ enemy: s.night!.enemy, records }), result: won ? 'won' : 'lost' } };
}
const winNight = (j: Journey, clean = true) => go(decided(j, true, clean), { type: 'leaveNight' });
const loseNight = (j: Journey) => go(decided(j, false), { type: 'leaveNight' });

describe('여정', () => {
  it('화면 없이 끝까지 간다', () => {
    const endings = new Set<string>();
    const strong = Array(14).fill('dragon').concat(Array(8).fill('hippo'));
    for (let seed = 1; seed <= 100; seed++) {
      endings.add(playThrough(seed).ending!);
      endings.add(playThrough(seed, { ...newJourney(content, seed), deck: strong, sleep: 99 }).ending!);
    }
    expect([...endings].sort()).toEqual(['bossLost', 'noSleep', 'won']);
  });
  it('밤마다 만나지 않은 같은 단계의 악몽 둘을 보여 준다', () => {
    let j = newJourney(content, 3);
    for (const node of content.run) {
      if (node.type === 'shop') { j = go(j, { type: 'leaveShop' }); continue; }
      expect(j.options).toHaveLength(node.type === 'boss' ? 1 : 2);
      for (const id of j.options) {
        expect(content.enemies[id].tier).toBe(node.tier);
        expect(j.history.map((h) => h.enemy)).not.toContain(id);
      }
      j = winNight(j);
      if (j.phase === 'reward') j = go(j, { type: 'takeReward', card: null });
    }
    expect(j.ending).toBe('won');
  });
  it('잠이 규칙대로 늘고 준다', () => {
    const j = newJourney(content, 1);
    expect(winNight(j).sleep).toBe(rules.startSleep + rules.winSleep + rules.cleanWinSleep);
    expect(winNight(j, false).sleep).toBe(rules.startSleep + rules.winSleep);
    expect(loseNight(j).sleep).toBe(rules.startSleep - rules.loseSleep);
    expect(sleepChange(content, decided(j, false).night!)).toBe(-rules.loseSleep);
  });
  it('진 밤에는 보상 없이 다음으로 가고, 잠이 0이 되면 끝난다', () => {
    const j = loseNight(newJourney(content, 1));
    expect([j.phase, j.node]).toEqual(['choose', 1]);
    const last = loseNight({ ...j, sleep: rules.loseSleep });
    expect([last.phase, last.ending, last.sleep]).toEqual(['end', 'noSleep', 0]);
  });
  it('보스에게 지면 잠이 남아도 끝난다', () => {
    let j: Journey = { ...newJourney(content, 1), node: content.run.length - 2, phase: 'shop' };
    j = go(j, { type: 'leaveShop' });
    expect(loseNight(j).ending).toBe('bossLost');
    expect(winNight(j).ending).toBe('won');
  });
  it('보상은 보여 준 카드만 받을 수 있고 덱에 들어간다', () => {
    const j = winNight(newJourney(content, 1));
    expect(j.offer).toHaveLength(rules.rewardChoices);
    expect(go(j, { type: 'takeReward', card: j.offer[0] }).deck).toContain(j.offer[0]);
    expect(() => go(j, { type: 'takeReward', card: plain.id })).toThrow();
  });
  it('쉬는 시간: 잠을 써서 사고 빼며, 마지막 잠은 쓰지 못한다', () => {
    let j: Journey = { ...newJourney(content, 1), node: 1, phase: 'reward', offer: [], options: [] };
    j = go(j, { type: 'takeReward', card: null });
    expect(j.phase).toBe('shop');
    const card = j.offer[0];
    const bought = go(j, { type: 'buy', card });
    expect([bought.sleep, bought.deck.length, bought.offer.includes(card)]).toEqual([j.sleep - rules.shopCard, j.deck.length + 1, false]);
    const removed = go(j, { type: 'remove', card: plain.id });
    expect([removed.sleep, removed.deck.length]).toEqual([j.sleep - rules.shopRemove, j.deck.length - 1]);
    expect(() => go({ ...j, sleep: rules.shopCard }, { type: 'buy', card })).toThrow();
    expect(() => go({ ...j, deck: j.deck.slice(0, rules.openingHand) }, { type: 'remove', card: j.deck[0] })).toThrow();
  });
  it('봉지를 다 쓰기 전에는 같은 카드가 다시 나오지 않는다', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const j = newJourney(content, seed);
      const got: string[] = [];
      for (let i = 0; i < content.rewardPool.length / rules.rewardChoices; i++) got.push(...drawOffer(content, j));
      expect(new Set(got.slice(0, content.rewardPool.length)).size).toBe(content.rewardPool.length);
    }
  });
  it('봉지가 바뀌는 자리에서도 한 번에 같은 카드를 보여 주지 않는다', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const offer = drawOffer(content, { ...newJourney(content, seed), bag: [content.rewardPool[0]] });
      expect(new Set(offer).size).toBe(rules.rewardChoices);
    }
  });
});

describe('저장', () => {
  it('어디서 저장하고 이어도 결과가 같다', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const reload = (j: Journey) => {
        const back = decodeSave(content, encodeSave(j));
        expect(back).toEqual(j);
        return back!;
      };
      expect(playThrough(seed, undefined, reload)).toEqual(playThrough(seed));
    }
  });
  it('깨진 저장은 버린다', () => {
    const j = go(newJourney(content, 1), { type: 'chooseNight', enemy: newJourney(content, 1).options[0] });
    const good = JSON.parse(encodeSave(j));
    const change = (f: (d: any) => void) => { const d = structuredClone(good); f(d); return JSON.stringify(d); };
    for (const text of [
      '', '{', 'null', '[]', '{"version":1}',
      change((d) => (d.version = 0)),
      change((d) => (d.journey.deck[0] = '없는 카드')),
      change((d) => (d.journey.night = null)),
      change((d) => (d.journey.night.hand[0].power = null)),
      change((d) => (d.journey.night.enemy = 'constructor')),
      change((d) => (d.journey.node = 99)),
      change((d) => (d.journey.phase = 'dance')),
    ]) expect(decodeSave(content, text), text.slice(0, 40)).toBeNull();
    expect(decodeSave(content, change(() => {}))).toEqual(j);
  });
});
