import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/config';
import { World } from '../src/logic/world';

/** 시험장 모드 World: 덱·'병사마다 한 명' 제한 없이 병과만으로 세운다(규칙 단위 테스트용) */
const W = (...a: ConstructorParameters<typeof World>): World => Object.assign(new World(...a), { sandbox: true });

// 타워별로 깎은 체력 기록(2026-12-11): 타워 창의 '이번 판 피해'와 결과 창의 '가장 활약한 타워'
const CH7 = CHAPTERS[6];

/** 7챕터 첫 길 가운데 옆에 타워를 짓고, 그 앞에 체력 많은 적을 세운다 */
function setup(kinds: ('arrow' | 'poison' | 'storm')[]) {
  const w = W(CH7);
  w.gold = 5000;
  const path = w.map.paths[0];
  const mid = path[Math.floor(path.length / 2)];
  const spots = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: mid.x + dx, y: mid.y + dy }));
  for (const kind of kinds) expect(spots.some((p) => w.placeTower(kind, p).ok)).toBe(true);
  w.phase = 'wave';
  const spawn = (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy.bind(w);
  spawn('mushroom', 0, path.indexOf(mid) + 1);
  const e = w.enemies[0];
  e.hp = e.maxHp = 1e6;
  return { w, e };
}

describe('타워가 깎은 체력 기록', () => {
  it('타워마다 깎은 체력을 따로 센다', () => {
    const { w, e } = setup(['arrow', 'poison']);
    for (let i = 0; i < 120; i++) w.step(1 / 60);
    const [arrow, poison] = w.towers;
    expect(arrow.dealt).toBeGreaterThan(0);
    expect(poison.dealt).toBeGreaterThan(0);
    // 두 타워 몫을 더하면 적이 잃은 체력과 같다
    expect(arrow.dealt! + poison.dealt!).toBeCloseTo(1e6 - e.hp, 3);
  });

  it('넘친 피해는 세지 않는다', () => {
    const { w, e } = setup(['storm']);
    e.hp = 3;
    w.step(1 / 60);
    expect(e.hp).toBeLessThanOrEqual(0);
    expect(w.towers[0].dealt).toBe(3);
  });

  it('화살비 피해는 어느 타워 몫도 아니다', () => {
    const { w, e } = setup(['arrow']);
    w.towers[0].cooldown = 999; // 아처 타워는 쏘지 않게
    expect(w.castCommand({ x: e.x, y: e.y }).ok).toBe(true);
    expect(e.hp).toBeLessThan(1e6);
    expect(w.towers[0].dealt ?? 0).toBe(0);
    expect(w.topTower()).toBeNull();
  });

  it('가장 많이 깎은 타워를 고른다', () => {
    const { w } = setup(['arrow', 'storm']);
    w.towers[0].dealt = 10;
    w.towers[1].dealt = 25;
    expect(w.topTower()?.kind).toBe('storm');
  });
});
