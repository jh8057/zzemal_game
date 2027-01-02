import { describe, expect, it } from 'vitest';
import { attack, attackOf, canAttack, canPlay, costOf, currentMove, endTurn, play, startBattle } from '../src/logic/battle.ts';
import { about, c, ids, setup } from './helpers.ts';

const num = (foe: string, move: string, i = 0) => (c.monsters[foe].moves[move].act[i] as { n: number }).n;
const k = (id: string) => c.cards[id];

describe('기본 룰', () => {
  it('마나는 턴마다 1씩 늘고 7에서 멈춘다', () => {
    const b = startBattle(c, 'shroom', Array(20).fill('duck'), 30, 30, 3);
    const seen: number[] = [];
    b.maxHp = b.hp = 999;
    for (let i = 0; i < 9; i++) { seen.push(b.mana); endTurn(c, b); }
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 7, 7]);
  });
  it('손패 4장으로 시작해 매 턴 1장을 뽑고, 덱이 비면 뽑지 않는다', () => {
    const b = startBattle(c, 'wolf', Array(5).fill('duck'), 30, 30, 3);
    expect(b.hand.length).toBe(5); // 4장 + 첫 턴 1장
    endTurn(c, b);
    expect(b.hand.length).toBe(5);
  });
  it('첫 손패에는 비용 2 이하 동료가 꼭 있다', () => {
    const deck = [...Array(19).fill('blaze'), 'mouse'];
    for (let s = 0; s < 40; s++) expect(startBattle(c, 'wolf', deck, 30, 30, s).hand.some((i) => i.id === 'mouse')).toBe(true);
  });
  it('마나가 모자라거나 대열이 가득 차면 낼 수 없다', () => {
    expect(canPlay(c, setup('wolf', [], ['blaze'], 4), 21)).toMatch('마나');
    const b = setup('wolf', Array(5).fill('newt'), ['newt']);
    expect(canPlay(c, b, b.hand[0].uid)).toMatch('가득');
  });
  it('같은 시드와 같은 입력이면 결과가 같다', () => {
    const go = () => { const b = startBattle(c, 'hog', c.recipes.flatMap((r) => Object.keys(r.deck)).slice(0, 20), 30, 30, 77); play(c, b, b.hand[0].uid, 0); endTurn(c, b); endTurn(c, b); return JSON.stringify(b); };
    expect(go()).toBe(go());
  });
});

describe('대열', () => {
  it('맨 앞이 막고, 막지 못한 피해는 내가 받는다', () => {
    const b = about(setup('hog', ['newt', 'duck']), 'charge');
    endTurn(c, b);
    expect(ids(b)).toEqual(['duck']);
    expect(b.hp).toBe(30 - (num('hog', 'charge') - k('newt').hp!));
  });
  it('나무 방패는 넘친 피해를 두 번 줄이지 않는다', () => {
    const b = about(setup('hog', ['newt'], ['shield']), 'charge');
    play(c, b, b.hand[0].uid, 0);
    endTurn(c, b);
    expect(b.hp).toBe(30 - (num('hog', 'charge') - 3 - k('newt').hp!));
  });
  it('선봉은 맨 앞에 놓았을 때만 바로 공격한다', () => {
    const b = setup('wolf', ['duck'], ['weasel', 'weasel']);
    const [x, y] = b.hand.map((i) => i.uid);
    play(c, b, x, 1);
    expect(canAttack(b, x)).toBe(false);
    play(c, b, y, 0);
    expect(canAttack(b, y)).toBe(true);
  });
  it('휩쓸기는 수풀에 숨은 맨 뒤를 놓치고, 뒤를 노리는 기술은 맞힌다', () => {
    const b = about(setup('owl', ['duck', 'swallow', 'cat']), 'wing');
    endTurn(c, b);
    expect(b.line.at(-1)!.hp).toBe(k('cat').hp);
    const w = about(setup('wolf', ['duck', 'swallow', 'turtle']), 'sniff');
    endTurn(c, w);
    expect(w.line.at(-1)!.hp).toBeLessThan(w.line.at(-1)!.maxHp);
  });
  it('혼자면 수풀에 숨을 수 없다', () => {
    const b = about(setup('owl', ['swallow']), 'wing');
    endTurn(c, b);
    expect(ids(b)).toEqual([]);
  });
});

describe('카드', () => {
  it('불씨는 쌓기만 하면 피해가 없고, 터뜨리면 배수만큼 피해를 주고 사라진다', () => {
    const b = setup('elder', [], ['spark', 'spread', 'puff']);
    const [a, s, p] = b.hand.map((i) => i.uid);
    play(c, b, a, 0); play(c, b, s, 0);
    expect([b.embers, b.foe.hp]).toEqual([8, c.monsters.elder.hp]);
    play(c, b, p, 0);
    expect([b.embers, b.foe.hp]).toEqual([0, c.monsters.elder.hp - 16]);
  });
  it('불 나누는 용암돌은 옆 동료가 공격할 때만 불씨를 쌓는다', () => {
    const b = setup('elder', ['duck', 'badger', 'duck', 'duck']);
    for (const u of [...b.line]) attack(c, b, u.uid, 'foe');
    expect(b.embers).toBe(4);
  });
  it('돌개바람은 공격한 뒤 맨 뒤로 가고, 바람바퀴는 자리가 바뀌면 세진다', () => {
    const b = setup('elder', ['mouse', 'marten']);
    attack(c, b, b.line[0].uid, 'foe');
    expect(ids(b)).toEqual(['marten', 'mouse']);
    expect(b.line[0].atk).toBe(k('marten').atk! + 1);
  });
  it('밤손님 먹구름은 돌아올 때마다 1씩 싸지고, 1보다 싸지지 않는다', () => {
    const b = setup('elder', [], ['nightwolf']);
    const uid = b.hand[0].uid;
    const costs = [];
    for (let i = 0; i < 5; i++) { b.mana = 7; costs.push(costOf(c, b.hand[0])); play(c, b, uid, 0); attack(c, b, uid, 'foe'); }
    expect(costs).toEqual([4, 3, 2, 1, 1]);
  });
  it('소용돌이는 바로 앞 동료를 되돌린다', () => {
    const b = setup('elder', ['duck', 'newt'], ['crow']);
    play(c, b, b.hand[0].uid, 2);
    expect(ids(b)).toEqual(['duck', 'crow']);
    expect(b.hand.some((i) => i.id === 'newt' && i.discount === 1)).toBe(true);
  });
  it('앞으로 부는 바람과 바람 뒤집기는 한 번 더 공격하게 한다', () => {
    const b = setup('elder', ['duck', 'swallow'], ['step', 'parade']);
    const [s, p] = b.hand.map((i) => i.uid);
    play(c, b, s, 1);
    expect(ids(b)).toEqual(['swallow', 'duck']);
    expect(b.line[0].attacks).toBe(2);
    play(c, b, p, 0);
    expect(b.line.map((u) => [u.id, u.attacks])).toEqual([['duck', 2], ['swallow', 3]]);
  });
  it('바람고리는 맨 앞에 있을 때만 다른 동료를 돕는다', () => {
    expect(attackOf(c, setup('elder', ['swallow', 'duck']), 1)).toBe(2);
    expect(attackOf(c, setup('elder', ['duck', 'swallow']), 0)).toBe(1);
  });
  it('자람은 공격을 참아야 일어나고, 그루가 있으면 공격해도 자란다', () => {
    const b = about(setup('elder', ['turtle', 'turtle', 'turtle']), 'inhale');
    attack(c, b, b.line[0].uid, 'foe');
    endTurn(c, b);
    expect(b.line.map((u) => u.atk)).toEqual([1, 3, 3]);
    const g = about(setup('elder', ['turtle', 'stump']), 'inhale');
    attack(c, g, g.line[0].uid, 'foe');
    endTurn(c, g);
    expect(g.line[0].atk).toBe(3);
  });
  it('새싹 인 조약돌과 물 머금은 이끼는 공격을 참은 턴에만 돕는다', () => {
    const b = about(setup('elder', ['duck', 'rabbit', 'toad']), 'inhale');
    b.hp = 20;
    endTurn(c, b);
    expect([b.line[0].atk, b.line[0].hp, b.hp]).toEqual([k('duck').atk! + 1, k('duck').hp! + 1, 21]);
    const s = about(setup('elder', ['duck', 'rabbit', 'toad']), 'inhale');
    s.hp = 20;
    for (const u of [...s.line].slice(1)) attack(c, s, u.uid, 'foe');
    endTurn(c, s);
    expect([s.line[0].atk, s.line[0].hp, s.hp]).toEqual([k('duck').atk!, k('duck').hp!, 20]);
  });
  it('바윗덩이는 체력이 곧 공격력이고, 빙산은 혼자일 때 세다', () => {
    const b = setup('elder', ['bison']);
    b.line[0].hp = 9;
    expect(attackOf(c, b, 0)).toBe(9);
    expect(attackOf(c, setup('elder', ['boar']), 0)).toBe(8);
    expect(attackOf(c, setup('elder', ['boar', 'newt']), 0)).toBe(4);
  });
  it('물거품은 바로 뒤 동료의 피해를 대신 받고, 가시 이끼바위는 맨 앞에서 맞으면 되갚는다', () => {
    const b = about(setup('wolf', ['duck', 'cat']), 'sniff');
    endTurn(c, b);
    expect(b.line.map((u) => u.id)).toEqual(['cat']);
    const h = about(setup('wolf', ['hedgehog']), 'claw');
    endTurn(c, h);
    expect(h.foe.hp).toBe(18 - 2);
  });
  it('길동무 물방울, 뿌리 내리기, 땅울림, 노래하는 샘, 비치는 웅덩이', () => {
    const b = setup('elder', ['duck', 'duck', 'duck'], ['pup', 'roots', 'harvest', 'cat', 'map'], 30);
    b.hp = 20;
    const [p, r, h, cat, map] = b.hand.map((i) => i.uid);
    play(c, b, p, 1);
    expect(b.line.map((u) => u.atk)).toEqual([2, 1, 2, 1]);
    play(c, b, r, 0);
    expect(b.line.map((u) => u.hp)).toEqual([6, 3, 6, 6]);
    play(c, b, h, 0);
    expect(b.foe.hp).toBe(c.monsters.elder.hp - 3);
    play(c, b, cat, 0); play(c, b, map, 0);
    expect(b.hand.length).toBe(4);
    expect(b.hp).toBe(22);
  });
  it('불티는 불씨를 남긴 채 태우고, 그늘은 어느 자리든 바로 공격하게 한다', () => {
    const b = about(setup('elder', [], ['ember']), 'inhale');
    play(c, b, b.hand[0].uid, 0);
    endTurn(c, b);
    expect([b.embers, b.foe.hp]).toEqual([5, c.monsters.elder.hp - 5]);
    const s = setup('elder', ['duck'], ['shade', 'cat'], 9);
    const [x, y] = s.hand.map((i) => i.uid);
    play(c, s, x, 1); play(c, s, y, 2);
    expect([canAttack(s, x), canAttack(s, y)]).toEqual([true, true]);
  });
});

describe('괴물 기술', () => {
  it('가시를 세운 턴에 공격하면 찔린다', () => {
    const b = about(setup('hog', ['duck']), 'bristle');
    attack(c, b, b.line[0].uid, 'foe');
    expect(b.line[0].hp).toBe(2);
    expect(b.seen).toContain('hog.bristle');
  });
  it('파수꾼이 노려볼 때 공격하면 맞고, 참으면 다음 턴에 약해진다', () => {
    const hit = about(setup('owl', ['duck']), 'stare');
    attack(c, hit, hit.line[0].uid, 'foe');
    endTurn(c, hit);
    expect(hit.hp).toBe(20);
    const wait = about(setup('owl', ['weasel']), 'stare');
    endTurn(c, wait);
    expect(wait.hp).toBe(30);
    attack(c, wait, wait.line[0].uid, 'foe');
    expect(wait.foe.hp).toBe(c.monsters.owl.hp - 5);
    endTurn(c, wait);
    expect(wait.foe.dizzy).toBe(false);
  });
  it('이슬갓은 동료가 셋 이상일 때만 나까지 덮친다', () => {
    const few = about(setup('shroom', ['duck', 'duck']), 'swell');
    endTurn(c, few);
    expect(few.hp).toBe(30);
    const many = about(setup('shroom', ['duck', 'duck', 'duck']), 'swell');
    endTurn(c, many);
    expect(many.hp).toBe(22);
  });
  it('감긴 실은 다음 턴 공격만 막고, 실뭉치는 나온 다음 차례부터 찌른다', () => {
    const b = about(setup('spider', ['duck']), 'thread');
    endTurn(c, b);
    expect(canAttack(b, b.line[0].uid)).toBe(false);
    expect(currentMove(c, b).name).toBe('실뭉치 풀기');
    const before = b.hp;
    endTurn(c, b);
    expect([b.minions.length, b.hp]).toEqual([2, before]);
    expect(canAttack(b, b.line[0].uid)).toBe(true);
    attack(c, b, b.line[0].uid, b.minions[0].uid);
    expect(b.minions[0].hp).toBe(1);
    b.line = [{ ...b.line[0], hp: 99, maxHp: 99 }];
    endTurn(c, b);
    expect(b.hp).toBe(before - 2 * c.minions.spiderling.atk);
  });
  it('허물 벗기는 불씨를 절반 끄고 회복한다', () => {
    const b = about(setup('elder'), 'leaf');
    b.embers = 9; b.foe.hp = 70;
    endTurn(c, b);
    expect([b.embers, b.foe.hp]).toEqual([4, 76]);
  });
  it('보스는 절반 아래로 내려가도 이미 보여 준 낌새를 지키고, 그 뒤에 새 순서로 바뀐다', () => {
    const b = setup('elder', ['duck']);
    const shown = currentMove(c, b).sign;
    b.foe.hp = 41;
    attack(c, b, b.line[0].uid, 'foe');
    expect(currentMove(c, b).sign).toBe(shown);
    endTurn(c, b);
    expect(b.foe.phase).toBe(2);
    expect(currentMove(c, b)).toBe(c.monsters.elder.moves.seed);
  });
  it('오래 끌면 매 차례 피해가 늘어 싸움이 끝난다', () => {
    const b = setup('shroom');
    while (!b.result && b.turn < 60) endTurn(c, b);
    expect(b.result).toBe('lost');
    expect(b.killer).toBeTruthy();
  });
  it('괴물 체력이 0이면 괴물 차례 없이 바로 이긴다', () => {
    const b = setup('wolf', ['duck']);
    b.foe.hp = 1;
    attack(c, b, b.line[0].uid, 'foe');
    expect(b.result).toBe('won');
    expect(endTurn(c, b)).toBe(false);
  });
});

describe('첫 손패 교체', () => {
  it('같은 시드와 선택으로 같은 결과, 저비용 동료 보장과 모든 카드 보존', async () => {
    const { startBattle, mulligan } = await import('../src/logic/battle.ts');
    const deck = ['mouse', ...Array(19).fill('shield')];
    for (let seed = 1; seed <= 20; seed++) {
      const a = startBattle(c, 'wolf', deck, 30, 30, seed), b = structuredClone(a);
      const selected = a.hand.map(i => i.uid);
      expect(mulligan(c, a, selected)).toBe(true);
      expect(mulligan(c, b, selected)).toBe(true);
      expect(a).toEqual(b);
      expect(a.hand.some(i => i.id === 'mouse')).toBe(true);
      expect([...a.hand, ...a.deck].map(i => i.uid).sort((a,b) => a-b)).toEqual(Array.from({length:20},(_,i)=>i+1));
      expect(mulligan(c, a, [])).toBe(false);
    }
  });
  it('유지하거나 이미 행동한 뒤에는 손패를 바꾸지 않는다', async () => {
    const { mulligan, play } = await import('../src/logic/battle.ts');
    const b = setup('wolf', [], ['mouse']); const hand = structuredClone(b.hand);
    expect(mulligan(c, b, [])).toBe(true); expect(b.hand).toEqual(hand);
    const x = setup('wolf', [], ['mouse']);
    expect(play(c, x, x.hand[0].uid, 0)).toBe(true);
    expect(mulligan(c, x, [])).toBe(false);
  });
});

describe('카드 공개 값 미리보기', () => {
  it('모든 카드와 가능한 배치에서 실제 규칙 실행 직후와 일치한다', async () => {
    const { previewPlay, play, publicAfterPlay } = await import('../src/logic/battle.ts');
    for (const k of Object.values(c.cards)) {
      const b = setup('wolf', ['mouse','newt','stump'], [k.id]); b.embers = 12; b.hp = 15;
      for (let at = 0; at < (k.type !== 'spell' ? b.line.length+1 : k.target ? b.line.length : 1); at++) {
        const before = structuredClone(b), copy = structuredClone(b);
        const preview = previewPlay(c, b, b.hand[0].uid, at);
        expect(b, k.id).toEqual(before);
        expect(play(c, copy, copy.hand[0].uid, at), k.id).toBe(true);
        expect(preview, k.id).toEqual(publicAfterPlay(c, copy));
        expect(Object.keys(preview!).sort()).toEqual(['embers','hp','line','mana','ward']);
      }
    }
  });
});

describe('전투 돌아보기', () => {
  it('실제 피해만 합산하고 최대 불씨와 자람을 기록한다', async () => {
    const {recap, attack, play, endTurn}=await import('../src/logic/battle.ts');
    const b=setup('wolf',['mouse','bison'],['blaze']);
    b.embers=4;
    const before=b.foe.hp;
    attack(c,b,b.line[0].uid,'foe');
    expect(b.stats!.damage.mouse).toBe(before-b.foe.hp);
    const afterAttack=b.foe.hp;
    play(c,b,b.hand[0].uid,0);
    expect(b.stats!.maxBurst).toBe(4);
    expect(b.stats!.damage.blaze).toBe(afterAttack-b.foe.hp);
    if (!b.result) endTurn(c,b);
    b.result='won';
    const r=recap(b)!;
    expect(r.damage!.n).toBe(Math.max(...Object.values(b.stats!.damage)));
    expect(r.maxBurst).toBe(4);
  });
  it('패배 시 마지막 피해의 초과분을 빼고 기술별 실제 피해를 합산한다',async()=>{
    const {recap,endTurn}=await import('../src/logic/battle.ts');
    const b=setup('wolf'); b.hp=5;
    endTurn(c,b); endTurn(c,b);
    const r=recap(b)!;
    expect(r.result).toBe('lost'); expect(r.received).toEqual({id:c.monsters.wolf.moves.claw.name,n:5});
  });
  it('자람을 실제 규칙이 올린 수치와 비교한다',async()=>{
    const {recap,endTurn}=await import('../src/logic/battle.ts');
    const id=Object.values(c.cards).find(k=>k.grow&&k.hp!>2)!.id;
    const b=setup('wolf',['mouse',id]); const u=b.line[1]; const atk=u.atk;
    endTurn(c,b); b.result='won';
    expect(recap(b)!.growth).toEqual({id,n:u.atk-atk});
  });
});
