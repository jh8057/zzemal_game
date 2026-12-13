import { describe, expect, it } from 'vitest';
import { CHAPTERS, COLS, ROWS } from '../src/config';
import { World } from '../src/logic/world';
import { pathTilesInReach, placementHints } from '../src/ui/infoText';

const W = (...a: ConstructorParameters<typeof World>) => Object.assign(new World(...a), { sandbox: true });
const CH1 = { ...CHAPTERS[0], shapes: undefined };
const CH3 = CHAPTERS[2];

function find(ok: (p: { x: number; y: number }) => boolean) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (ok({ x, y })) return { x, y };
  throw new Error('칸 없음');
}

describe('배치 미리보기 힌트', () => {
  it('언덕 칸은 사거리 보너스를 알리고, 닿는 길 칸 수를 센다', () => {
    const w = W(CH1);
    const hill = { x: 16, y: 4 };
    expect(w.terrainAt(hill)).toBe('hill');
    const hints = placementHints(w, 'arrow', hill);
    expect(hints[0]).toContain('언덕');
    const n = pathTilesInReach(w, 'arrow', hill);
    expect(n).toBeGreaterThan(0);
    expect(hints).toContain(`적 길 ${n}칸에 닿음`);
  });

  it('길에서 먼 칸은 닿는 길이 더 적다', () => {
    const w = W(CH1);
    const near = find((p) => w.checkTower('arrow', p).ok && pathTilesInReach(w, 'arrow', p) > 0);
    const far = find((p) => w.checkTower('arrow', p).ok && pathTilesInReach(w, 'arrow', p) === 0);
    expect(pathTilesInReach(w, 'arrow', far)).toBeLessThan(pathTilesInReach(w, 'arrow', near));
  });

  it('고수 옆 칸은 고수 피해 보너스를, 고수 자리는 닿는 병사 수를 알린다', () => {
    const w = W(CH3);
    w.gold = 1e6;
    const drumAt = find((p) => w.checkTower('drum', p).ok && w.checkTower('arrow', { x: p.x + 1, y: p.y }).ok);
    expect(w.placeTower('drum', drumAt).ok).toBe(true);
    const side = { x: drumAt.x + 1, y: drumAt.y };
    expect(placementHints(w, 'arrow', side).join(' ')).toContain('고수 피해 +25%');
    expect(w.placeTower('arrow', side).ok).toBe(true);
    const spot = find((p) => w.checkTower('drum', p).ok && Math.hypot(p.x - side.x, p.y - side.y) <= 1);
    expect(placementHints(w, 'drum', spot)).toContain('옆 병사 1명 강화');
  });
});
