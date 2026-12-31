import { describe, expect, it } from 'vitest';
import { attack, bondLevel, canAttack, costOf, endTurn, play } from '../src/logic/battle.ts';
import { legendArt } from '../src/art/big.ts';
import { about, c, setup } from './helpers.ts';

const close = (level: number, ...a: Parameters<typeof setup>) => Object.assign(setup(...a), { bonds: { ember: level, shade: level, stump: level } });

describe('전설의 유대', () => {
  it('이긴 횟수로 단계가 열리고, 단계마다 글과 그림이 다르다', () => {
    expect([0, 2, 3, 7, 8, 14, 15, 99].map((n) => bondLevel(c, n))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    for (const k of Object.values(c.cards).filter((x) => x.type === 'legend')) {
      const looks = [0, 1, 2, 3].map((n) => legendArt(k.id, n));
      expect(new Set(looks).size).toBe(4);
      expect(looks.join('')).not.toContain('undefined');
      for (const x of k.bonds!) {
        const nums = [...(x.play ?? []), ...(x.rest ?? [])].flatMap((e: any) => [e.n, e.atk, e.hp]).concat(Object.values(x.passive ?? {}).filter((n) => n > 1)).filter(Boolean);
        for (const n of nums) expect(x.text).toContain(String(n));
      }
    }
  });
  it('불티 1단계: 공격을 참은 턴에만 불씨를 더 쌓는다', () => {
    const run = (level: number, hit: boolean) => { const b = about(close(level, 'elder', ['ember']), 'inhale'); if (hit) attack(c, b, b.line[0].uid, 'foe'); endTurn(c, b); return b.embers; };
    expect([run(0, false), run(1, false), run(1, true)]).toEqual([0, 2, 0]);
  });
  it('불티 2단계: 맨 앞에서 맞을 때만 불씨를 쌓는다', () => {
    const run = (level: number, line: string[]) => { const b = about(close(level, 'wolf', line), 'claw'); b.line.forEach((u) => { u.struck = true; }); endTurn(c, b); return b.embers; };
    expect([run(1, ['ember']), run(2, ['ember']), run(2, ['duck', 'ember'])]).toEqual([0, 3, 0]);
  });
  it('불티 3단계: 불티가 서 있을 때만 터뜨린 불씨가 절반 남는다', () => {
    const run = (level: number, line: string[]) => { const b = close(level, 'elder', line, ['puff']); b.embers = 9; play(c, b, b.hand[0].uid, 0); return [b.embers, b.foe.hp]; };
    expect([run(2, ['ember']), run(3, ['ember']), run(3, ['duck'])]).toEqual([[0, c.monsters.elder.hp - 18], [4, c.monsters.elder.hp - 18], [0, c.monsters.elder.hp - 18]]);
  });
  it('그늘 1단계: 바로 앞 동료만 한 번 더 공격한다', () => {
    const b = close(1, 'elder', ['duck', 'cat'], ['shade']);
    for (const u of b.line) attack(c, b, u.uid, 'foe');
    play(c, b, b.hand[0].uid, 1);
    expect(b.line.map((u) => canAttack(b, u.uid))).toEqual([true, true, false]);
  });
  it('그늘 2단계: 그늘이 있을 때 되돌린 동료는 2 싸진다', () => {
    const run = (level: number, line: string[]) => { const b = close(level, 'elder', line, ['veil']); play(c, b, b.hand[0].uid, 0); return costOf(c, b.hand.find((i) => i.id === 'nightwolf')!); };
    expect([run(1, ['nightwolf', 'shade']), run(2, ['nightwolf', 'shade']), run(2, ['nightwolf', 'duck'])]).toEqual([3, 2, 3]);
  });
  it('그늘 3단계: 셋 이상일 때 맨 뒤 둘이 휩쓰는 공격을 피한다', () => {
    const run = (level: number, line: string[]) => { const b = about(close(level, 'owl', line), 'wing'); endTurn(c, b); return b.line.map((u) => u.maxHp - u.hp); };
    expect(run(2, ['boar', 'swallow', 'shade'])).toEqual([5, 0]);
    expect(run(3, ['boar', 'swallow', 'shade'])).toEqual([5, 0, 0]);
    expect(run(3, ['boar', 'shade'])).toEqual([5, 0]);
  });
  it('그루 1단계: 참으면 양옆이 함께 자란다', () => {
    const run = (hit: boolean) => { const b = about(close(1, 'elder', ['duck', 'stump', 'duck', 'duck']), 'inhale'); if (hit) attack(c, b, b.line[1].uid, 'foe'); endTurn(c, b); return b.line.map((u) => u.atk); };
    expect([run(false), run(true)]).toEqual([[2, 4, 2, 1], [1, 4, 1, 1]]);
  });
  it('그루 2단계: 맨 앞에서 막지 못한 피해가 넘어오지 않는다', () => {
    const run = (level: number) => { const b = about(close(level, 'hog', ['stump']), 'charge'); b.line[0].struck = true; b.line[0].hp = 2; endTurn(c, b); return [b.hp, b.line.length]; };
    expect(run(1)[0]).toBeLessThan(30);
    expect(run(2)).toEqual([30, 0]);
  });
  it('그루 3단계: 모두 참은 다음 턴에만 두 번 공격한다', () => {
    const run = (hit: boolean) => { const b = about(close(3, 'elder', ['duck', 'stump']), 'inhale'); if (hit) attack(c, b, b.line[0].uid, 'foe'); endTurn(c, b); return b.line.map((u) => u.attacks); };
    expect([run(false), run(true)]).toEqual([[1, 2], [1, 1]]);
  });
});
