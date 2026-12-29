import { describe, expect, it } from 'vitest';
import * as adv from '../src/logic/adventure.ts';
import { botTurn } from '../src/logic/bot.ts';
import { random } from '../src/logic/rng.ts';
import { decodeSave, encodeSave } from '../src/logic/save.ts';
import { c } from './helpers.ts';

function ready(lead = 'ember', clan = 'fire', seed = 5) {
  const a = adv.newAdventure(c, seed);
  adv.choosePartner(c, a, lead);
  adv.useRecipe(c, a, clan);
  return a;
}
/** 지금 싸움을 이긴 것으로 치고 넘어간다 */
function win(a: adv.Adventure) { a.battle!.result = 'won'; adv.settle(c, a); }

describe('덱 짜기', () => {
  it('같은 카드 2장, 같은 전설 1장, 모두 20장까지다', () => {
    const a = adv.newAdventure(c, 1);
    adv.choosePartner(c, a, 'shade');
    expect(a.deck).toEqual(['shade']);
    expect(adv.addCard(c, a, 'shade')).toBe(false);
    expect([1, 2, 3].map(() => adv.addCard(c, a, 'mouse'))).toEqual([true, true, false]);
    expect(adv.addCard(c, a, 'blaze')).toBe(false); // 아직 얻지 못함
    expect(adv.closeDeck(c, a)).toBe(false);
  });
  it('추천 덱 셋은 바로 떠날 수 있고, 넣고 빼서 고칠 수 있다', () => {
    for (const r of c.recipes) {
      const a = ready('stump', r.clan);
      expect(a.deck.length).toBe(c.rules.deckSize);
      adv.removeCard(a, a.deck[1]);
      expect(adv.closeDeck(c, a)).toBe(false);
      adv.addCard(c, a, a.deck[1]);
    }
  });
});

describe('숲길', () => {
  it('이어진 곳으로만 가고, 전설의 길은 함께 걷는 전설에게만 열린다', () => {
    const a = ready('ember');
    adv.closeDeck(c, a);
    expect(adv.enter(c, a, 'h1')).toBe(false);
    adv.enter(c, a, 'a1'); win(a); adv.take(c, a, null);
    adv.enter(c, a, 'b1'); win(a); adv.take(c, a, null);
    expect(adv.whyNotEnter(c, a, 'c3')).toMatch('그늘');
    expect(adv.enter(c, a, 'c1')).toBe(true);
    expect(a.picks).toBe(2);
    const first = [...a.offer];
    adv.take(c, a, first[0]);
    expect(a.phase).toBe('reward');
    adv.take(c, a, a.offer[0]);
    expect(a.phase).toBe('map');
  });
  it('보상은 이미 가진 카드를 내놓지 않고, 봉지가 빌 때까지 겹치지 않는다', () => {
    const a = ready();
    const all = Object.values(c.cards).filter((k) => k.tier === 'find').length;
    const seen: string[] = [];
    a.at = 'a1';
    for (let i = 0; i < Math.floor(all / 3); i++) { a.phase = 'battle'; a.battle = { result: 'won', hp: 30, seen: [], foe: { id: 'wolf' } } as any; adv.settle(c, a); seen.push(...a.offer); adv.take(c, a, null); }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.some((id) => a.owned.includes(id))).toBe(false);
  });
  it('져도 카드, 덱, 도감은 남고 숲 어귀에서 체력을 채워 다시 시작한다', () => {
    const a = ready();
    adv.closeDeck(c, a); adv.enter(c, a, 'a1'); win(a); adv.take(c, a, a.offer[0]);
    const owned = [...a.owned];
    adv.enter(c, a, 'b2');
    a.battle!.seen = ['shroom.swell']; a.battle!.result = 'lost'; adv.settle(c, a);
    expect(a.phase).toBe('defeat');
    adv.restart(c, a);
    expect([a.phase, a.hp, a.at]).toEqual(['deck', c.rules.heroHp, null]);
    expect(a.owned).toEqual(owned);
    expect(a.known).toContain('shroom.swell');
  });
  it('보스를 이기면 새 전설을 고르고 챕터가 끝난다', () => {
    const a = ready();
    a.phase = 'map'; a.at = 'g1'; adv.enter(c, a, 'h1'); win(a);
    expect(a.phase).toBe('legend');
    expect(a.offer).toEqual(['shade', 'stump']);
    adv.take(c, a, 'shade');
    expect(a.phase).toBe('clear');
  });
  it('봇이 어떤 길로 가도 챕터가 끝까지 진행되고, 매 걸음의 저장이 그대로 되살아난다', () => {
    for (let seed = 0; seed < 6; seed++) {
      const r = { rng: seed };
      const a = ready(['ember', 'shade', 'stump'][seed % 3], ['fire', 'wind', 'root'][seed % 3], seed);
      for (let i = 0; i < 800 && a.phase !== 'clear' && a.phase !== 'defeat'; i++) {
        expect(decodeSave(c, encodeSave(a))).toEqual(a);
        if (a.phase === 'deck') adv.closeDeck(c, a);
        else if (a.phase === 'map') { const o = adv.nextNodes(c, a).filter((id) => !adv.whyNotEnter(c, a, id)); adv.enter(c, a, o[Math.floor(random(r) * o.length)]); }
        else if (a.phase === 'battle') { botTurn(c, a.battle!, 'random', () => random(r)); a.battle!.hp = Math.max(a.battle!.hp, a.battle!.result ? 0 : 1); adv.settle(c, a); }
        else if (a.phase === 'camp') adv.rest(c, a);
        else adv.take(c, a, a.offer[0]);
      }
      expect(['clear', 'defeat']).toContain(a.phase);
    }
  });
});

describe('저장', () => {
  it('깨졌거나 없는 카드가 든 저장은 버린다', () => {
    const a = ready();
    expect(decodeSave(c, '{')).toBeNull();
    expect(decodeSave(c, encodeSave({ ...a, deck: ['bear'] }))).toBeNull();
    expect(decodeSave(c, encodeSave({ ...a, phase: 'battle' }))).toBeNull();
    expect(decodeSave(c, encodeSave({ ...a, hp: NaN }))).toBeNull();
  });
});
