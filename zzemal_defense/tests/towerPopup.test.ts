import { describe, expect, it } from 'vitest';
import { CHAPTERS, type TowerKind } from '../src/config';
import { World } from '../src/logic/world';
import { towerPopupLines } from '../src/ui/towerPopup';

// 타워 창 글 줄(2026-12-15): GameScene에서 src/ui/towerPopup.ts로 떼어 내며 동작이 그대로인지 확인한다.
const W = (chapter: (typeof CHAPTERS)[number]): World => Object.assign(new World(chapter), { sandbox: true, gold: 5000 });

/** 첫 길 가운데 옆에 타워 하나를 짓는다 */
function place(w: World, kind: TowerKind) {
  const path = w.map.paths[0];
  const mid = path[Math.floor(path.length / 2)];
  const spots = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: mid.x + dx, y: mid.y + dy }));
  expect(spots.some((p) => w.placeTower(kind, p).ok)).toBe(true);
  return w.towers[w.towers.length - 1];
}

describe('타워 창 글 줄', () => {
  it('화살 타워: 피해·재사용·준 피해, 마지막 줄은 다음 단계', () => {
    const w = W({ ...CHAPTERS[6], shapes: undefined });
    const t = place(w, 'arrow');
    const lines = towerPopupLines(w, t);
    expect(lines.some((l) => l.startsWith('피해 ') && l.includes('사거리'))).toBe(true);
    expect(lines.some((l) => l.startsWith('재사용 '))).toBe(true);
    expect(lines).toContain('이번 판 준 피해 0');
    expect(lines[lines.length - 1]).toMatch(/^(다음 단계|영웅 각성): /);
  });

  it('북 타워: 피해 증가 줄만 있고 준 피해 줄은 없다', () => {
    const w = W({ ...CHAPTERS[6], shapes: undefined });
    const t = place(w, 'drum');
    const lines = towerPopupLines(w, t);
    expect(lines[0]).toMatch(/^옆 병사 피해 \+\d+%/);
    expect(lines.some((l) => l.startsWith('이번 판 준 피해'))).toBe(false);
  });

  it('최고 단계면 다음 단계 줄이 없다', () => {
    const w = W({ ...CHAPTERS[6], shapes: undefined });
    const t = place(w, 'arrow');
    while (w.upgradeCost(t) !== null) expect(w.upgradeTower(t.id).ok).toBe(true);
    expect(towerPopupLines(w, t).some((l) => /^(다음 단계|영웅 각성): /.test(l))).toBe(false);
  });

  it('칸 모양 범위 챕터의 서리 타워: 사거리 숫자 대신 범위 칸 수', () => {
    const ch = CHAPTERS.find((c) => c.shapes);
    expect(ch).toBeDefined();
    const w = W(ch!);
    const t = place(w, 'frost');
    const lines = towerPopupLines(w, t);
    expect(lines).toContain('범위: 둘레 칸');
    expect(lines.some((l) => /사거리 [\d.]+/.test(l))).toBe(false);
    expect(lines.some((l) => /범위 \d+칸/.test(l))).toBe(true);
  });
});
