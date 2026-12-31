import { describe, expect, it } from 'vitest';
import { attack, currentMove, endTurn, moveOwner } from '../src/logic/battle.ts';
import { about, c, ids, setup } from './helpers.ts';

const fierce = Object.values(c.monsters).filter((m) => m.base);
/** 되갚기나 자람이 없는 동료만 세워 기술만 본다 */
const hps = (b: ReturnType<typeof setup>) => b.line.map((u) => u.hp);

describe('사나운 괴물', () => {
  it('다섯 마리 모두 원래 낌새 사이에 새 낌새 하나를 섞고, 낌새는 서로 겹치지 않는다', () => {
    expect(fierce.map((m) => m.base)).toEqual(['wolf', 'hog', 'shroom', 'spider', 'owl']);
    for (const m of fierce) {
      const own = Object.keys(m.moves).filter((k) => moveOwner(c, m.id, k) === m.id);
      expect(own.length).toBe(1);
      expect(m.pattern.filter((k) => k === own[0]).length).toBe(1);
      expect(m.hp).toBeGreaterThan(c.monsters[m.base!].hp);
      expect(new Set(Object.values(m.moves).map((v) => v.sign)).size).toBe(Object.keys(m.moves).length);
    }
  });
  it('물려받은 기술은 원래 괴물의 도감에, 새 기술은 따로 적힌다', () => {
    const b = about(setup('wolf-fierce', ['duck']), 'claw');
    endTurn(c, b);
    expect(b.seen).toEqual(['wolf.claw']);
    endTurn(c, about(b, 'sift'));
    expect(b.seen).toEqual(['wolf.claw', 'wolf-fierce.sift']);
    const h = about(setup('hog-fierce', ['duck']), 'bristle');
    attack(c, h, h.line[0].uid, 'foe');
    expect(h.seen).toEqual(['hog.bristle']);
  });
  it('흉터 난 잿빛 이빨: 가운데 있어도 가장 약한 동료를 물고, 막지 못한 만큼 내가 맞는다', () => {
    const b = about(setup('wolf-fierce', ['cat', 'newt', 'weasel']), 'sift');
    endTurn(c, b);
    expect([ids(b), b.hp]).toEqual([['cat', 'weasel'], 30 - 7]);
    const even = about(setup('wolf-fierce', ['newt', 'newt']), 'sift');
    even.line.forEach((u) => { u.hp = 11; });
    endTurn(c, even);
    expect(hps(even)).toEqual([2, 11]);
    const alone = about(setup('wolf-fierce'), 'sift');
    endTurn(c, alone);
    expect(alone.hp).toBe(30 - 9);
  });
  it('방패는 약한 놈 고르기의 피해를 한 번만 줄인다', () => {
    const b = about(setup('wolf-fierce', ['newt']), 'sift');
    b.ward = 3;
    endTurn(c, b);
    expect(b.hp).toBe(30 - (9 - 3 - 2));
  });
  it('엄니 부러진 멧돼지: 참으면 크게 맞고, 공격하면 주춤한다', () => {
    const wait = about(setup('hog-fierce', ['duck']), 'settle');
    endTurn(c, wait);
    expect(wait.hp).toBe(30 - (15 - 5));
    const hit = about(setup('hog-fierce', ['duck']), 'settle');
    attack(c, hit, hit.line[0].uid, 'foe');
    endTurn(c, hit);
    expect([hit.hp, hps(hit)]).toEqual([30, [2]]);
  });
  it('이끼 덮인 꾸벅버섯: 셋보다 적으면 내가 맞고, 셋이면 흩어진다', () => {
    const two = about(setup('shroom-fierce', ['duck', 'duck']), 'sink');
    endTurn(c, two);
    expect([two.hp, hps(two)]).toEqual([18, [5, 5]]);
    const three = about(setup('shroom-fierce', ['cat', 'cat', 'cat']), 'sink');
    endTurn(c, three);
    expect([three.hp, hps(three)]).toEqual([30, [1, 1, 3]]); // 맨 뒤는 수풀에 숨는다
  });
  it('흰무늬 그물 어미: 맨 뒤를 맨 앞으로 끌어내 문다', () => {
    const b = about(setup('spider-fierce', ['duck', 'cat', 'marten']), 'reel');
    b.line[2].hp = 12;
    endTurn(c, b);
    expect([ids(b), hps(b), b.hp]).toEqual([['marten', 'duck', 'cat'], [4, 5, 3], 30]);
    const one = about(setup('spider-fierce', ['duck']), 'reel');
    endTurn(c, one);
    expect([one.line.length, one.hp]).toEqual([0, 27]);
  });
  it('밤을 새운 올빼미: 손에 남긴 카드만큼 맞는다', () => {
    const full = about(setup('owl-fierce', ['duck'], ['newt', 'newt', 'newt', 'newt']), 'tilt');
    endTurn(c, full);
    expect(full.hp).toBe(30 - 8);
    const empty = about(setup('owl-fierce', ['duck']), 'tilt');
    expect(currentMove(c, empty).name).toBe('속셈 엿보기');
    endTurn(c, empty);
    expect(empty.hp).toBe(30);
  });
});
