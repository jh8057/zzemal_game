import { describe, expect, it } from 'vitest';
import { BLOCK, CHAPTERS, TOWERS, soldierMaxHp, type TowerKind } from '../src/config';
import { World } from '../src/logic/world';

// 방패병(2026-12-14, 사용자 확정: "수성할 수 있는 스타일의 방패병"). 수치는 AI 가안.
const CH2 = { ...CHAPTERS[1], shapes: undefined };
const CORRIDOR = ['C......S'];
const W = (rows: string[], deck: string[]) => {
  const w = Object.assign(new World(CH2, rows, deck), { sandbox: false });
  w.gold = 5000;
  return w;
};

/** 복도를 막은 방패병이 secs초 동안 잃은 체력 */
function hpLost(level: number, secs: number): number {
  const w = W(CORRIDOR, ['danbi']);
  expect(w.placeSoldier('danbi', { x: 3, y: 0 }).ok).toBe(true);
  const t = w.towers[0];
  while (t.level < level) expect(w.upgradeTower(t.id).ok).toBe(true);
  t.hp = t.maxHp = 1e6; // 쓰러지지 않게 두고 깎인 양만 잰다
  w.startRound();
  for (let i = 0; i < secs * 60; i++) w.step(1 / 60);
  return 1e6 - t.hp;
}

describe('방패병', () => {
  it('2챕터부터 열리고, 체력이 가장 높다(가장 약한 병과의 2.5배 이상)', () => {
    expect(new World(CHAPTERS[0]).chapterTowers()).not.toContain('shield');
    expect(new World(CHAPTERS[1]).chapterTowers()).toContain('shield');
    const others = (Object.keys(TOWERS) as TowerKind[]).filter((k) => k !== 'shield');
    for (const k of others) expect(BLOCK.hp.shield).toBeGreaterThan(BLOCK.hp[k]);
    expect(BLOCK.hp.shield).toBeGreaterThanOrEqual(2.5 * Math.min(...others.map((k) => BLOCK.hp[k])));
    expect(soldierMaxHp('shield', 1)).toBe(BLOCK.hp.shield);
  });

  it('강화하면 받는 피해가 줄고, 영웅은 바로 옆 병사가 받는 피해도 줄인다', () => {
    const w = W(['C......S', '........'], ['danbi', 'rina', 'harin']);
    w.placeSoldier('danbi', { x: 3, y: 0 });
    w.placeSoldier('rina', { x: 4, y: 1 });
    w.placeSoldier('harin', { x: 6, y: 1 });
    const [sh, rina, harin] = w.towers;
    expect(w.guardOf(sh)).toBe(0);
    w.upgradeTower(sh.id);
    w.upgradeTower(sh.id);
    expect(w.guardOf(sh)).toBe(TOWERS.shield.levels[2].guard);
    expect(w.guardOf(rina)).toBe(0);
    expect(w.upgradeTower(sh.id).ok).toBe(true); // 영웅
    expect(w.guardOf(sh)).toBe(TOWERS.shield.hero!.level.guard);
    expect(w.guardOf(rina)).toBe(TOWERS.shield.hero!.level.cover); // 대각선 옆
    expect(w.guardOf(harin)).toBe(0); // 두 칸 떨어짐
  });

  it('길을 막은 방패병은 강화할수록 덜 깎인다', () => {
    expect(hpLost(3, 20)).toBeLessThan(hpLost(1, 20) * 0.85);
  });

  it('자기를 때리는 적을 친다', () => {
    const w = W(CORRIDOR, ['danbi']);
    w.placeSoldier('danbi', { x: 3, y: 0 });
    const t = w.towers[0];
    t.hp = t.maxHp = 1e6;
    w.startRound();
    let hurt = false;
    for (let i = 0; i < 60 * 15 && !hurt; i++) {
      w.step(1 / 60);
      hurt = w.enemies.some((e) => e.attacking === t.id && e.hp < e.maxHp);
    }
    expect(hurt).toBe(true);
  });
});
