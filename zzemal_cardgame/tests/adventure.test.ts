import { describe, expect, it } from 'vitest';
import * as adv from '../src/logic/adventure.ts';
import { botTurn } from '../src/logic/bot.ts';
import { blocked, reachable, step, travel } from '../src/logic/field.ts';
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

/** 걸어가서 들어간다 */
const go = (a: adv.Adventure, id: string) => travel(c, a, id) && adv.enter(c, a, id);
/** 걸어가서 싸우고, 보상은 받지 않는다 */
const beat = (a: adv.Adventure, id: string) => { expect(go(a, id), id).toBe(true); win(a); adv.take(c, a, null); };
const real = (a: adv.Adventure) => reachable(c, a).filter((id) => c.nodes[id].type !== 'trace');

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

describe('걸어 다니는 숲', () => {
  it('괴물이 길목을 막고, 이기면 그 너머로 갈 수 있다', () => {
    const a = ready('ember'); adv.closeDeck(c, a);
    expect(real(a)).toEqual(expect.arrayContaining(['wolf','event-1']));
    expect(real(a).filter(id=>c.nodes[id].type==='fight')).toEqual(['wolf']);
    expect(adv.enter(c, a, 'wolf')).toBe(false); // 아직 멀다
    beat(a, 'wolf');
    expect(real(a).sort()).toEqual(['event-1','event-2','hog', 'shade-way', 'shroom']);
    beat(a, 'hog');
    expect(real(a)).toEqual(expect.arrayContaining(['chest', 'thorns', 'spider']));
    expect(real(a)).not.toContain('camp-river'); // 강 건너로 돌아서는 갈 수 없다
    expect(real(a)).not.toContain('thorns-in');
    expect(real(a)).not.toContain('owl');
  });
  it('막힌 길은 맞는 전설과 걸을 때만 열리고, 안에서 카드를 두 번 고른다', () => {
    const a = ready('ember'); adv.closeDeck(c, a);
    beat(a, 'wolf');
    travel(c, a, 'shade-way');
    expect(adv.whyNotEnter(c, a, 'shade-way')).toMatch('그늘');
    beat(a, 'hog');
    expect(go(a, 'thorns')).toBe(true);
    expect(a.phase).toBe('map');
    expect(go(a, 'thorns-in')).toBe(true);
    expect(a.picks).toBe(2);
    adv.take(c, a, a.offer[0]);
    expect(a.phase).toBe('reward');
    adv.take(c, a, a.offer[0]);
    expect(a.phase).toBe('map');
    expect(go(a, 'thorns-in')).toBe(false); // 한 번뿐이다
  });
  it('강을 건너면 다리가 떠내려가 돌아갈 수 없고, 앞길은 막히지 않는다', () => {
    for (const first of ['hog', 'shroom']) {
      const a = ready('ember'); adv.closeDeck(c, a);
      beat(a, 'wolf'); beat(a, first); beat(a, 'spider');
      for (const id of ['chest', 'camp-river', 'hog', 'shroom']) expect(real(a)).not.toContain(id);
      expect(real(a).sort()).toEqual(['camp-mid', 'event-5', 'event-6', 'log', 'owl', 'prints']);
      beat(a, 'owl');
      expect(real(a)).toEqual(expect.arrayContaining(['camp-last', 'elder']));
    }
  });
  it('작은 걸음으로 건너도 다리가 무너질 때 물에 끼지 않는다', () => {
    for (const [y, first] of [[12.5, 'hog'], [13.5, 'hog'], [36.5, 'shroom'], [38.6, 'shroom']] as const) {
      const a = ready('ember'); adv.closeDeck(c, a);
      a.done.push('wolf', first); a.pos = { x: 45.5, y };
      let crossed = 0;
      for (let i = 0; i < 100; i++) if (step(c, a, blocked(c, a), 0.07, 0) === 'crossed') crossed++;
      expect([crossed, a.pos.x > 51.9], `${y}`).toEqual([1, true]);
      expect(real(a)).toContain('spider');
    }
  });
  it('야영지는 돌아섰다가 나중에 쉴 수 있고, 한 번만 쓴다', () => {
    const a = ready(); adv.closeDeck(c, a);
    beat(a, 'wolf'); beat(a, 'shroom');
    a.hp = 5;
    expect(go(a, 'camp-river')).toBe(true);
    adv.leaveCamp(a);
    expect([a.phase, a.hp]).toEqual(['map', 5]);
    adv.enter(c, a, 'camp-river'); adv.rest(c, a);
    expect(a.hp).toBe(5 + c.rules.campHeal);
    expect(adv.enter(c, a, 'camp-river')).toBe(false);
  });
  it('보상은 이미 가진 카드를 내놓지 않고, 봉지가 빌 때까지 겹치지 않는다', () => {
    const a = ready();
    const all = Object.values(c.cards).filter((k) => k.tier === 'find').length;
    const seen: string[] = [];
    a.at = 'wolf';
    for (let i = 0; i < Math.floor(all / 3); i++) { a.phase = 'battle'; a.battle = { result: 'won', hp: 30, seen: [], foe: { id: 'wolf' } } as any; adv.settle(c, a); seen.push(...a.offer); adv.take(c, a, null); }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.some((id) => a.owned.includes(id))).toBe(false);
  });
  it('져도 카드, 덱, 도감은 남고 숲 어귀에서 체력을 채워 다시 시작한다', () => {
    const a = ready();
    adv.closeDeck(c, a); go(a, 'wolf'); win(a); adv.take(c, a, a.offer[0]);
    const owned = [...a.owned];
    go(a, 'shroom');
    a.battle!.seen = ['shroom.swell']; a.battle!.result = 'lost'; adv.settle(c, a);
    expect(a.phase).toBe('defeat');
    adv.restart(c, a);
    expect([a.phase, a.hp, a.at, a.done]).toEqual(['deck', c.rules.heroHp, null, []]);
    expect(Math.floor(a.pos.x)).toBe(c.field.start.x);
    expect(a.owned).toEqual(owned);
    expect(a.known).toContain('shroom.swell');
  });
  it('보스를 이기면 새 전설을 고르고 챕터가 끝난다', () => {
    const a = ready();
    a.phase = 'map'; a.pos = { x: 82.5, y: 21.5 }; go(a, 'elder'); win(a);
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
        else if (a.phase === 'map') { const o = real(a).filter((id) => c.nodes[id].type !== 'gate' || c.nodes[id].legend === a.lead); expect(go(a, o[Math.floor(random(r) * o.length)])).toBe(true); }
        else if (a.phase === 'battle') { botTurn(c, a.battle!, 'random', () => random(r)); a.battle!.hp = Math.max(a.battle!.hp, a.battle!.result ? 0 : 1); adv.settle(c, a); }
        else if (a.phase === 'camp') adv.rest(c, a);
        else if (a.phase === 'event') adv.chooseTrail(c,a,null);
        else adv.take(c, a, a.offer[0] ?? a.relicOffer[0] ?? null);
      }
      expect(['clear', 'defeat']).toContain(a.phase);
    }
  });
});

describe('저장', () => {
  it('갈림길 지도 때의 저장에서 카드, 덱, 도감을 살린다', () => {
    const { pos, done, ...rest } = ready();
    const old = { ...rest, phase: 'map', at: 'b1', path: ['a1', 'b1'], known: ['wolf.claw'], owned: [...rest.owned, 'blaze'] };
    const a = decodeSave(c, JSON.stringify({ version: 1, adventure: old }))!;
    expect(a).toMatchObject({ phase: 'deck', deck: old.deck, owned: old.owned, known: ['wolf.claw'], lead: 'ember', done: [] });
  });
  it('깨졌거나 없는 카드가 든 저장은 버린다', () => {
    const a = ready();
    expect(decodeSave(c, '{')).toBeNull();
    expect(decodeSave(c, encodeSave({ ...a, deck: ['bear'] }))).toBeNull();
    expect(decodeSave(c, encodeSave({ ...a, phase: 'battle' }))).toBeNull();
    expect(decodeSave(c, encodeSave({ ...a, hp: NaN }))).toBeNull();
  });
});

describe('덱 여러 벌 저장', () => {
  it('다른 덱의 카드와 이름을 건드리지 않고 다섯 벌까지 만든다', () => {
    const a = ready(); const original = [...a.deck];
    expect(adv.renameDeck(a, '불씨 계획')).toBe(true);
    expect(adv.newDeck(a)).toBe(true); expect(a.deck).toEqual([]);
    adv.addCard(c, a, 'mouse');
    adv.renameDeck(a, '쥐');
    expect(adv.switchDeck(a, 0)).toBe(true); expect(a.deck).toEqual(original);
    adv.clearDeck(a);
    expect(adv.switchDeck(a, 1)).toBe(true); expect(a.deck).toEqual(['mouse']);
    expect(a.deckSlots[0].name).toBe('불씨 계획');
    for (let i = 0; i < 3; i++) expect(adv.newDeck(a)).toBe(true);
    expect(adv.newDeck(a)).toBe(false);
    expect(decodeSave(c, encodeSave(a))).toEqual(a);
  });
  it('버전 2 저장의 덱이 첫 칸에 들어간다', () => {
    const { deckSlots, activeDeck, ...old } = ready();
    const a = decodeSave(c, JSON.stringify({version: 2, adventure: old}))!;
    expect(a.deckSlots).toEqual([{name: '덱 1', cards: old.deck}]);
    expect(a.activeDeck).toBe(0);
  });
});

it('연습은 5턴 동안 피해를 기록하고 모험 상태와 도감을 바꾸지 않는다', async () => {
  const { endTurn, attack } = await import('../src/logic/battle.ts');
  const { setup } = await import('./helpers.ts');
  const a = ready(); const before = encodeSave(a);
  const practice = adv.startPractice(c, a)!;
  expect(practice.foe.id).toBe(c.practice.id);
  practice.line = setup('wolf', ['mouse']).line;
  for (let i = 0; i < 5; i++) {
    expect(attack(c, practice, practice.line[0].uid, 'foe')).toBe(true);
    endTurn(c, practice);
  }
  expect(practice.practiceDamage).toEqual(Array(5).fill(c.cards.mouse.atk));
  expect(practice.result).toBe('won'); expect(practice.hp).toBe(a.maxHp); expect(practice.seen).toEqual([]);
  expect(encodeSave(a)).toBe(before);
});

describe('길가의 일', () => {
  it('여섯 종류가 겹치지 않고 봉지에서 나오며 세 전설의 전용 선택도 있다', () => {
    const a=ready(); adv.closeDeck(c,a);
    const ids = Object.values(c.nodes).filter(n=>n.type==='event');
    const seen: string[]=[];
    for (const n of ids) {
      a.pos={x:n.x+.5,y:n.y+.5}; expect(adv.enter(c,a,n.id)).toBe(true);
      seen.push(a.trailEvent!); expect(decodeSave(c,encodeSave(a))).toEqual(a);
      expect(adv.chooseTrail(c,a,null)).toBe(true);
    }
    expect(new Set(seen).size).toBe(6);
    expect(Object.values(c.events).filter(e=>e.choices.some(q=>q.lead)).length).toBeGreaterThanOrEqual(3);
  });
  it('체력 비용과 카드 보상은 표시한 결과 그대로이며 할인은 이번 모험의 카드 한 장에만 적용한다', async()=>{
    const a=ready(); adv.closeDeck(c,a); a.eventBag=['peddler','weaver'];
    a.pos={x:6.5,y:24.5}; adv.enter(c,a,'event-1');
    const offered=[...a.offer]; expect(adv.chooseTrail(c,a,1)).toBe(true); expect(a.hp).toBe(a.maxHp-3); expect(a.offer).toEqual(offered);
    adv.take(c,a,null); a.pos={x:21.5,y:26.5}; adv.enter(c,a,'event-2');
    const id=a.deck.find(x=>c.cards[x].cost>1)!;
    expect(adv.chooseTrail(c,a,0,id)).toBe(true); expect(a.discounts[id]).toBe(1);
    const { startBattle }=await import('../src/logic/battle.ts');
    const b=startBattle(c,'wolf',a.deck,a.hp,a.maxHp,1,[],a.discounts);
    expect([...b.deck,...b.hand].filter(i=>i.id===id&&i.trailDiscount===1)).toHaveLength(1);
    adv.restart(c,a); expect(a.discounts).toEqual({});
  });
});

describe('모험 유물', () => {
  it('상자에서 카드 대신 유물을 고르고 이후 싸움·저장에 반영한 뒤 재시작 때 잃는다', () => {
    const a=ready(); adv.closeDeck(c,a); beat(a,'wolf'); beat(a,'hog');
    expect(go(a,'chest')).toBe(true); expect(a.relicOffer).toHaveLength(2);
    const picked=a.relicOffer[0]; const owned=[...a.owned]; expect(adv.take(c,a,picked)).toBe(true);
    expect(a.owned).toEqual(owned); expect(a.relics).toEqual([picked]);
    expect(decodeSave(c,encodeSave(a))).toEqual(a);
    expect(go(a,'spider')).toBe(true); expect(a.battle!.relics).toEqual([picked]);
    expect(decodeSave(c,encodeSave(a))).toEqual(a); adv.restart(c,a); expect(a.relics).toEqual([]);
  });
  it('봉지 안에서는 후보가 겹치지 않고 잘못된 유물 저장은 거절한다', () => {
    const a=ready(); const seen: string[]=[];
    for (let i=0;i<4;i++) { a.phase='map'; a.done=[]; a.pos={x:42.5,y:11.5}; expect(adv.enter(c,a,'chest')).toBe(true); seen.push(...a.relicOffer); adv.take(c,a,null); }
    expect(new Set(seen).size).toBe(8);
    expect(decodeSave(c,encodeSave({...a,relics:['fake']}))).toBeNull();
  });
});
