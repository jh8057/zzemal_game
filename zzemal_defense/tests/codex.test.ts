import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/config';
import { codexEnemyOrder } from '../src/ui/infoText';

describe('몬스터 도감 순서(src/ui/infoText)', () => {
  it('처음 나오는 챕터 순이고, 같은 챕터면 일반 적이 보스보다 먼저다', () => {
    const list = codexEnemyOrder();
    expect(list.length).toBeGreaterThan(0);
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      expect(a.chapters[0]).toBeLessThanOrEqual(b.chapters[0]);
      if (a.chapters[0] === b.chapters[0]) expect(Number(ENEMIES[a.kind].boss)).toBeLessThanOrEqual(Number(ENEMIES[b.kind].boss));
    }
    for (const e of list) expect(e.chapters).toEqual([...e.chapters].sort((x, y) => x - y));
  });
});
