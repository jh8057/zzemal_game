import { describe, expect, it } from 'vitest';
import { attack, attackOf, canAttack, canPlay, endTurn, play } from '../src/logic/battle.ts';
import { relicArt } from '../src/art/relics.ts';
import { about, c, ids, setup } from './helpers.ts';

const held = (relics: string[], ...a: Parameters<typeof setup>) => Object.assign(setup(...a), { relics });

describe('유물', () => {
  it('글에 수치가 적혀 있고 그림이 있다', () => {
    for (const r of Object.values(c.relics)) {
      for (const n of Object.values(r.rule)) if (n > 1) expect(r.text, r.name).toContain(String(n));
      expect(relicArt(r.id)).not.toContain('undefined');
    }
  });
  it('꺼지지 않는 심지: 터뜨려도 불씨가 4개까지만 남는다', () => {
    const b = held(['wick'], 'elder', [], ['puff', 'puff']);
    b.embers = 5;
    const [x, y] = b.hand.map((i) => i.uid);
    play(c, b, x, 0);
    expect([b.embers, b.foe.hp]).toEqual([4, c.monsters.elder.hp - 10]);
    b.embers = 2;
    play(c, b, y, 0);
    expect([b.embers, b.foe.hp]).toEqual([2, c.monsters.elder.hp - 14]);
  });
  it('재 담는 항아리: 쓰러진 동료마다 불씨를 쌓는다', () => {
    const b = about(held(['urn'], 'owl', ['newt', 'newt', 'duck']), 'wing');
    endTurn(c, b);
    expect([ids(b), b.embers]).toEqual([['duck'], 6]);
  });
  it('들판의 바람개비: 되돌린 동료만 어디서든 바로 공격한다', () => {
    const b = held(['pinwheel'], 'elder', ['duck', 'cat'], ['veil', 'cat']);
    const [veil, fresh] = b.hand.map((i) => i.uid), back = b.line[1].uid;
    play(c, b, veil, 1);
    b.mana = 7;
    play(c, b, back, 1); play(c, b, fresh, 2);
    expect([canAttack(b, back), canAttack(b, fresh)]).toEqual([true, false]);
  });
  it('세 번 우는 방울: 세 번째 공격에서 한 번만 뽑고, 다음 턴에 다시 센다', () => {
    const b = about(held(['bell'], 'elder', ['duck', 'duck', 'duck', 'duck']), 'inhale');
    const hands = b.line.map((u) => { attack(c, b, u.uid, 'foe'); return b.hand.length; });
    expect(hands).toEqual([0, 0, 2, 2]);
    endTurn(c, b);
    expect(b.strikes).toBe(0);
  });
  it('낮잠 방석: 공격할 수 있는데 참은 턴에만 피해를 줄인다', () => {
    const calm = about(held(['cushion'], 'wolf', ['duck']), 'claw');
    endTurn(c, calm);
    expect(calm.line[0].hp).toBe(5 - 1);
    const busy = about(held(['cushion'], 'wolf', ['duck']), 'claw');
    attack(c, busy, busy.line[0].uid, 'foe');
    endTurn(c, busy);
    expect(busy.line[0].hp).toBe(5 - 3);
    const tied = about(held(['cushion'], 'wolf', ['duck']), 'claw');
    tied.line[0].attacks = 0;
    endTurn(c, tied);
    expect(tied.line[0].hp).toBe(5 - 3);
  });
  it('나이테 조각: 늘어난 공격력만 바로 뒤의 살아남은 동료에게 간다', () => {
    const b = about(held(['ring'], 'hog', ['newt', 'duck', 'cat']), 'charge');
    b.line[0].atk += 4;
    endTurn(c, b);
    expect(b.line.map((u) => [u.id, u.atk])).toEqual([['duck', 1 + 4], ['cat', 2]]);
  });
  it('거꾸로 도는 나침반: 선봉은 맨 앞과 맨 뒤에서만 바로 공격한다', () => {
    const b = held(['compass'], 'elder', ['duck', 'duck'], ['weasel', 'weasel']);
    const [x, y] = b.hand.map((i) => i.uid);
    play(c, b, x, 2); play(c, b, y, 1);
    expect([canAttack(b, x), canAttack(b, y)]).toEqual([true, false]);
  });
  it('징검돌 세 개: 셋까지만 서고 모두 공격력이 1 높다', () => {
    const b = held(['stones'], 'elder', ['duck', 'duck'], ['newt', 'newt']);
    const [x, y] = b.hand.map((i) => i.uid);
    expect(play(c, b, x, 2)).toBe(true);
    expect(canPlay(c, b, y)).toMatch('가득');
    expect(b.line.map((_, i) => attackOf(c, b, i))).toEqual([2, 2, 2]);
  });
});
