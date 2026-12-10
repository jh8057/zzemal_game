import { describe, expect, it } from 'vitest';
import { TOWERS } from '../src/config';
import { CODEX_COLS, codexCount, codexMove, codexTowerOrder } from '../src/ui/codexNav';
import { codexEnemyOrder } from '../src/ui/infoText';

describe('도감 방향키(src/ui/codexNav)', () => {
  it('타워 도감은 모든 타워를 담는다', () => {
    expect(codexTowerOrder()).toEqual(Object.keys(TOWERS));
    expect(codexCount('tower')).toBe(Object.keys(TOWERS).length);
    expect(codexCount('enemy')).toBe(codexEnemyOrder().length);
  });

  it('오른쪽 키로 타워 도감의 마지막 타워까지 갈 수 있다', () => {
    const n = codexCount('tower');
    let sel = 0;
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) {
      seen.add(sel);
      sel = codexMove('tower', sel, 'ArrowRight');
    }
    expect(seen.size).toBe(n);
    expect(sel).toBe(0); // 끝에서 처음으로 넘어간다
    expect(codexMove('tower', 0, 'ArrowLeft')).toBe(n - 1);
  });

  it('위아래는 도감 한 줄(칸 수)만큼 움직이고, 칸이 없으면 그대로', () => {
    for (const kind of ['enemy', 'tower'] as const) {
      const cols = CODEX_COLS[kind];
      const n = codexCount(kind);
      expect(codexMove(kind, 0, 'ArrowDown')).toBe(Math.min(cols, n - 1) === cols ? cols : 0);
      expect(codexMove(kind, cols, 'ArrowUp')).toBe(0);
      expect(codexMove(kind, 0, 'ArrowUp')).toBe(0);
      expect(codexMove(kind, n - 1, 'ArrowDown')).toBe(n - 1);
    }
  });

  it('다른 키는 고른 칸을 바꾸지 않는다', () => {
    expect(codexMove('enemy', 3, 'KeyA')).toBe(3);
  });
});
