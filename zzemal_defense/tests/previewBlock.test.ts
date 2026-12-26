import { describe, expect, it } from 'vitest';
import { CHAPTERS, COLS, ROWS } from '../src/config';
import { World } from '../src/logic/world';
import { blockHint, placementHints } from '../src/ui/infoText';
import { routeSteps } from '../src/ui/routeDots';

const CH2 = { ...CHAPTERS[1], shapes: undefined };
const W = (rows: string[]) => Object.assign(new World({ ...CH2, map: rows, bosses: [] }, rows), { sandbox: true, gold: 1e6 });

const NARROW = ['##########', 'C========S', '##########'];
const WIDE = ['..........', 'C========S', '=========='];

describe('배치 전 적의 길 미리보기', () => {
  it('옆에 길이 있으면 돌아가고, 몇 칸 길어지는지 알린다', () => {
    const w = W(WIDE);
    const r = w.previewBlock({ x: 5, y: 1 });
    expect(r).toMatchObject({ turned: 1, smashed: 0, longer: 2 });
    expect(placementHints(w, 'shield', { x: 5, y: 1 })).toContain('길을 막음: 적이 2칸 돌아감');
  });

  it('돌아갈 길이 없으면 병사를 때려 뚫는다고 알린다', () => {
    const w = W(NARROW);
    expect(w.previewBlock({ x: 5, y: 1 })).toMatchObject({ turned: 0, smashed: 1, longer: 0 });
    expect(placementHints(w, 'shield', { x: 5, y: 1 })).toContain('길을 막음: 적이 때려 뚫음');
  });

  it('적이 오는 길이 아니면 길 막음을 알리지 않는다', () => {
    const w = W(WIDE);
    expect(blockHint(w.previewBlock({ x: 5, y: 0 }))).toBe('');
  });

  it('줄마다 다르면 둘 다 알리고, 길이가 같으면 비켜 간다고 한다', () => {
    expect(blockHint({ turned: 1, smashed: 1, longer: 2 })).toBe('길을 막음: 일부는 뚫고 적이 2칸 돌아감');
    expect(blockHint({ turned: 1, smashed: 0, longer: 0 })).toBe('길을 막음: 적이 옆으로 비켜 감');
  });

  it('모든 챕터에서 미리 본 길 = 실제로 세운 뒤의 길이고, 미리 보기는 지금 길을 바꾸지 않는다', () => {
    for (const ch of CHAPTERS) {
      const w = Object.assign(new World(ch), { sandbox: true, gold: 1e6 });
      const kind = w.chapterTowers()[0];
      for (let y = 0; y < ROWS; y += 2)
        for (let x = 0; x < COLS; x += 3) {
          if (!w.checkTower(kind, { x, y }).ok) continue;
          const before = w.allLanes();
          const guess = w.previewBlock({ x, y }).lanes;
          expect(w.allLanes()).toEqual(before);
          expect(w.placeTower(kind, { x, y }).ok).toBe(true);
          expect(w.allLanes()).toEqual(guess);
          // 절반은 남겨 두어 병사가 여럿 선 판도 본다
          if ((x + y) % 2) w.sellTower(w.towers[w.towers.length - 1].id);
        }
    }
  });

  it('점선은 겹치는 걸음을 한 번만 그리고 새로 생긴 길만 표시한다', () => {
    const w = W(WIDE);
    const now = w.allLanes();
    expect(routeSteps([...now, ...now], null)).toHaveLength(now[0].route.length);
    expect(routeSteps(now, null).some((s) => s.fresh)).toBe(false);
    const steps = routeSteps(now, w.previewBlock({ x: 5, y: 1 }).lanes);
    expect(steps.some((s) => s.fresh)).toBe(true);
    expect(steps.some((s) => s.to.x === 5 && s.to.y === 1)).toBe(false);
  });
});
