import { describe, expect, it } from 'vitest';
import { BLOCK, CHAPTERS, HERO_LEVEL } from '../src/config';
import { parseMap } from '../src/logic/grid';
import { World } from '../src/logic/world';

// 2026-12-21 맵 개편(사용자 요청 "8차선처럼 아주 넓은 도로"): 넓은 길·넓은 입구·넓은 진지와 병사 둘레 저지(AI 가안)
const CH2 = { ...CHAPTERS[1], shapes: undefined };
const W = (rows: string[]) => Object.assign(new World({ ...CH2, map: rows, bosses: [] }, rows), { sandbox: true });

/** 4칸 너비 곧은 길: 오른쪽 입구 4칸에서 왼쪽 진지 4칸까지 */
const ROAD = ['....................', 'C==================S', 'C==================S', 'C==================S', 'C==================S', '....................'];

describe('넓은 길 맵 해석', () => {
  it('맞붙은 S 칸은 한 둥지(입구), 맞붙은 C 칸은 한 진지로 묶인다', () => {
    const m = parseMap(ROAD);
    expect(m.nests).toHaveLength(1);
    expect(m.gates[0]).toHaveLength(4);
    expect(m.camps).toHaveLength(4);
    // 대표 칸은 묶음의 가운데(짝수면 앞쪽)
    expect(m.nests[0]).toEqual({ x: 19, y: 2 });
    expect(m.camp).toEqual({ x: 0, y: 2 });
  });

  it('떨어진 진지 칸이 둘이면 잘못된 맵이다', () => {
    expect(() => parseMap(['C==S', '....', 'C==.'])).toThrow();
  });

  it('모든 챕터는 둥지 입구와 진지가 넓다(3칸 이상)', () => {
    for (const ch of CHAPTERS) {
      const m = parseMap(ch.map);
      expect(m.camps.length).toBeGreaterThanOrEqual(3);
      for (const g of m.gates) expect(g.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('모든 챕터에서 입구 칸마다 진지까지 갈 길이 있다', () => {
    for (const ch of CHAPTERS) {
      const w = new World(ch);
      w.map.nests.forEach((_, ni) => {
        for (const { route } of w.laneRoutes(ni)) {
          expect(route.length).toBeGreaterThan(0);
          expect(w.isCamp(route[route.length - 1])).toBe(true);
        }
      });
    }
  });
});

describe('넓은 길 걷기', () => {
  it('적은 입구 칸을 번갈아 나와 넓은 길의 여러 줄로 걷는다', () => {
    const w = W(ROAD);
    w.startRound();
    for (let i = 0; i < 60 * 5; i++) w.step(1 / 60);
    const rows = new Set(w.enemies.map((e) => Math.floor(e.y)));
    expect(rows.size).toBeGreaterThanOrEqual(3);
  });

  it('곧은 넓은 길에서는 줄마다 제 진지 칸으로 곧장 간다', () => {
    const w = W(ROAD);
    for (const { start, route } of w.laneRoutes(0)) expect(route.every((p) => p.y === start.y)).toBe(true);
  });

  it('어느 진지 칸에 닿아도 진지 체력이 깎인다', () => {
    const w = W(ROAD);
    w.startRound();
    for (let i = 0; i < 60 * 60 && w.campHp === 20; i++) w.step(1 / 60);
    expect(w.campHp).toBeLessThan(20);
  });
});

describe('병사 둘레 저지', () => {
  it('병과마다 붙잡는 수가 있고, 영웅은 더 붙잡는다', () => {
    const w = W(ROAD);
    expect(w.holdCap({ kind: 'arrow', level: 1 })).toBe(BLOCK.hold.arrow);
    expect(w.holdCap({ kind: 'shield', level: 1 })).toBe(BLOCK.hold.shield);
    expect(w.holdCap({ kind: 'shield', level: HERO_LEVEL })).toBe(BLOCK.hold.shield + BLOCK.holdHero);
    expect(BLOCK.hold.shield).toBeGreaterThan(BLOCK.hold.arrow);
  });

  it('둘레 한 칸 안을 지나는 적을 붙잡아 세우고, 손이 다 차면 나머지는 지나간다', () => {
    const w = W(ROAD);
    w.gold = 5000;
    // 길 가운데(2·3줄 사이)에 방패병 한 명: 1~4줄 중 1~3줄을 지키지만 한 번에 BLOCK.hold.shield명만 붙잡는다
    expect(w.placeTower('shield', { x: 10, y: 2 }).ok).toBe(true);
    const t = w.towers[0];
    t.hp = t.maxHp = 1e9;
    w.startRound();
    let maxHeld = 0;
    for (let i = 0; i < 60 * 40; i++) {
      w.step(1 / 60);
      const held = w.enemies.filter((e) => e.heldBy === t.id);
      maxHeld = Math.max(maxHeld, held.length);
      for (const e of held) expect(Math.max(Math.abs(e.tx - t.x), Math.abs(e.ty - t.y))).toBeLessThanOrEqual(1);
    }
    expect(maxHeld).toBe(BLOCK.hold.shield);
    // 붙잡힌 적은 병사를 때린다
    expect(t.hp).toBeLessThan(1e9);
    // 손이 찬 동안 다른 적은 지나가 진지를 친다
    expect(w.campHp).toBeLessThan(20);
  });

  it('병사가 물러나면 붙잡혀 있던 적이 다시 걷는다', () => {
    const w = W(ROAD);
    w.gold = 5000;
    expect(w.placeTower('shield', { x: 15, y: 2 }).ok).toBe(true);
    const t = w.towers[0];
    t.hp = t.maxHp = 1e9;
    w.startRound();
    for (let i = 0; i < 60 * 8 && !w.enemies.some((e) => e.heldBy === t.id); i++) w.step(1 / 60);
    const held = w.enemies.find((e) => e.heldBy === t.id)!;
    expect(held).toBeDefined();
    const x = held.x;
    expect(w.sellTower(t.id).ok).toBe(true);
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    expect(held.heldBy).toBe(0);
    expect(held.x).toBeLessThan(x);
  });

  it('날개 달린 적은 붙잡히지 않는다', () => {
    const w = W(ROAD);
    w.gold = 5000;
    expect(w.placeTower('shield', { x: 17, y: 2 }).ok).toBe(true);
    w.towers[0].hp = w.towers[0].maxHp = 1e9;
    w.startRound();
    w.enemies = [];
    (w as unknown as { spawnEnemy: (k: string, n: number, at: { x: number; y: number }) => void }).spawnEnemy('bat', 0, { x: 18.5, y: 2.5 });
    for (let i = 0; i < 60 * 2; i++) w.step(1 / 60);
    const bat = w.enemies.find((e) => e.kind === 'bat');
    expect(bat).toBeDefined();
    expect(bat!.heldBy).toBe(0);
  });

  it('날개 달린 보스는 큰길을 따라 날고 붙잡히지 않는다(일반 날개 적은 곧장 난다)', () => {
    // U자 큰길: 입구(위 오른쪽)와 진지(아래 오른쪽)가 가깝다
    const U = ['=========S', '=#########', '=#########', '=========C'];
    type Spawn = { spawnEnemy: (k: string, n: number, at: { x: number; y: number }) => void };
    const fly = (kind: string) => {
      const w = W(U);
      w.gold = 5000;
      expect(w.placeTower('shield', { x: 4, y: 0 }).ok).toBe(true);
      w.towers[0].hp = w.towers[0].maxHp = 1e9;
      w.startRound();
      w.enemies = [];
      (w as unknown as Spawn).spawnEnemy(kind, 0, { x: 9.5, y: 0.5 });
      const e = w.enemies[0];
      e.hp = e.maxHp = 1e9;
      let minX = e.x;
      for (let i = 0; i < 60 * 120 && w.enemies.includes(e); i++) {
        w.step(1 / 60);
        minX = Math.min(minX, e.x);
        expect(e.heldBy).toBe(0);
      }
      return { minX, arrived: !w.enemies.includes(e) };
    };
    const boss = fly('gatekeeper');
    expect(boss.arrived).toBe(true);
    expect(boss.minX).toBeLessThan(1); // 왼쪽 끝까지 돌아서 온다
    const bat = fly('bat');
    expect(bat.arrived).toBe(true);
    expect(bat.minX).toBeGreaterThan(9);
  });

  it('대각선으로 붙잡은 적도 사거리가 짧은 방패병이 친다', () => {
    const w = W(ROAD);
    w.gold = 5000;
    expect(w.placeTower('shield', { x: 10, y: 2 }).ok).toBe(true);
    const t = w.towers[0];
    t.hp = t.maxHp = 1e9;
    w.startRound();
    for (let i = 0; i < 60 * 30; i++) {
      w.step(1 / 60);
      const diag = w.enemies.find((e) => e.heldBy === t.id && e.tx !== t.x && e.ty !== t.y);
      if (diag && diag.hp < diag.maxHp) return;
    }
    throw new Error('대각선으로 붙잡힌 적이 맞지 않았다');
  });

  it('붙잡힌 적이 땅속으로 숨으면 풀려난다', () => {
    const w = W(ROAD);
    w.gold = 5000;
    expect(w.placeTower('shield', { x: 15, y: 2 }).ok).toBe(true);
    const t = w.towers[0];
    t.hp = t.maxHp = 1e9;
    w.startRound();
    for (let i = 0; i < 60 * 8 && !w.enemies.some((e) => e.heldBy === t.id); i++) w.step(1 / 60);
    const held = w.enemies.find((e) => e.heldBy === t.id)!;
    expect(held).toBeDefined();
    (held as { kind: string }).kind = 'digger';
    held.hp = held.maxHp = 1e9;
    let freed = false;
    for (let i = 0; i < 60 * 5 && !freed; i++) {
      w.step(1 / 60);
      if (w.burrowed(held) && held.heldBy === 0) freed = true;
    }
    expect(freed).toBe(true);
  });
});
