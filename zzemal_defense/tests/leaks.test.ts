import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/config';
import { leakLines, nestNames } from '../src/logic/leaks';
import { World, type Leak } from '../src/logic/world';

// 진 판 돌아보기(2026-12-13): 어느 적이 어느 길로 샜는지
describe('샌 적 기록', () => {
  it('야영지에 닿은 적의 종류·둥지·깎은 체력을 남긴다', () => {
    const w = new World(CHAPTERS[0]);
    w.phase = 'wave';
    const spawn = (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy.bind(w);
    spawn('turtle', 0, 0);
    // 진지 바로 앞에 세운다
    const e = w.enemies[0];
    const { camp } = w.map;
    e.x = camp.x + 0.5 + 0.01;
    e.y = camp.y + 0.5;
    e.tx = camp.x;
    e.ty = camp.y;
    w.step(1 / 10);
    expect(w.record.leaks).toEqual([{ kind: 'turtle', nest: 0, amount: 2 }]);
  });
});

describe('결과 창 문구', () => {
  const leaks: Leak[] = [
    { kind: 'mushroom', nest: 0, amount: 1 },
    { kind: 'turtle', nest: 1, amount: 2 },
    { kind: 'mushroom', nest: 0, amount: 1 },
    { kind: 'turtle', nest: 1, amount: 2 },
    { kind: 'squirrel', nest: 0, amount: 1 },
  ];

  it('샌 적이 없으면 아무것도 쓰지 않는다', () => {
    expect(leakLines([], ['서쪽', '동쪽'])).toEqual([]);
  });

  it('깎은 체력이 큰 종류부터, 둥지가 여럿이면 길별로도 묶는다', () => {
    expect(leakLines(leaks, ['서쪽', '동쪽'])).toEqual([
      '샌 적: 그림자 방패병 2마리(-4) · 그림자 졸병 2마리(-2) · 그림자 척후병 1마리(-1)',
      '뚫린 길: 동쪽 둥지 -4 · 서쪽 둥지 -3',
    ]);
  });

  it('둥지가 하나면 길 줄은 빼고, 종류가 많으면 나머지는 줄인다', () => {
    expect(leakLines(leaks, ['서쪽'], 1)).toEqual(['샌 적: 그림자 방패병 2마리(-4) 외 2종']);
  });

  it('실제 챕터의 둥지는 모두 들어오는 쪽 이름으로 부른다(번호 없음)', () => {
    for (const ch of CHAPTERS) {
      const { nests, width, height } = new World(ch).map;
      const names = nestNames(nests, width, height);
      names.forEach((n, i) => {
        const { x, y } = nests[i];
        const edge = x === 0 ? '서쪽' : x === width - 1 ? '동쪽' : y === 0 ? '북쪽' : '남쪽';
        // 한쪽 가장자리에 둘이 있으면 북서쪽·남서쪽처럼 나눠 부른다
        expect(n.endsWith(edge), `${ch.id}챕터 ${n}`).toBe(true);
      });
    }
  });

  it('둥지 이름은 가까운 가장자리 방향, 겹치면 번호', () => {
    expect(nestNames([{ x: 0, y: 5 }, { x: 9, y: 5 }, { x: 5, y: 0 }], 10, 10)).toEqual(['서쪽', '동쪽', '북쪽']);
    expect(nestNames([{ x: 9, y: 1 }, { x: 9, y: 8 }], 10, 10)).toEqual(['북동쪽', '남동쪽']);
    expect(nestNames([{ x: 0, y: 4 }, { x: 0, y: 5 }, { x: 1, y: 8 }], 10, 10)).toEqual(['북서쪽', '2번', '3번']);
  });
});
