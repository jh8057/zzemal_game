import { describe, expect, it } from 'vitest';
import { BLOCK, CHAPTERS, enemyAtk, soldierMaxHp } from '../src/config';
import { World } from '../src/logic/world';

// 27차 길막(사용자 확정): 길 없는 열린 전장. 적은 진지까지 가장 싼 길로 오고, 병사가 선 칸은 돌아가거나 때려 뚫는다.
// 쓰러진 병사는 BLOCK.rest초 쉬었다가 골드 없이 같은 단계로 다시 선다.
const CH1 = { ...CHAPTERS[0], shapes: undefined };
const W = (rows: string[]) => Object.assign(new World(CH1, rows), { sandbox: false });

/** 1줄 복도: 돌아갈 곳이 없다 */
const CORRIDOR = ['C......S'];
/** 2줄 흙길: 바로 옆 길로 돌아갈 수 있다(풀밭은 비싸서 막히면 차라리 때린다) */
const OPEN = ['C======S', '.======.'];

function deckWorld(rows: string[]) {
  const w = W(rows);
  w.gold = 5000;
  return w;
}

describe('열린 전장 길찾기', () => {
  it('병사가 없으면 둥지에서 진지까지 가장 짧은 길로 온다', () => {
    const w = deckWorld(OPEN);
    const route = w.routeFrom(0);
    expect(route.at(-1)).toEqual(w.map.camp);
    expect(route.length).toBe(7);
  });

  it('옆에 흙길이 있으면 병사를 피해 돌아간다', () => {
    const w = deckWorld(OPEN);
    expect(w.placeSoldier(w.deck[0], { x: 4, y: 0 }).ok).toBe(true);
    const route = w.routeFrom(0);
    expect(route.some((p) => p.x === 4 && p.y === 0)).toBe(false);
    expect(route.some((p) => p.y === 1)).toBe(true);
  });

  it('돌아갈 길이 없으면 병사가 선 칸으로 와서 때린다', () => {
    const w = deckWorld(CORRIDOR);
    expect(w.placeSoldier(w.deck[0], { x: 3, y: 0 }).ok).toBe(true);
    expect(w.routeFrom(0).some((p) => p.x === 3)).toBe(true);
    const t = w.towers[0];
    w.startRound();
    for (let i = 0; i < 60 * 6 && t.hp === t.maxHp; i++) w.step(1 / 60);
    expect(t.hp).toBeLessThan(t.maxHp);
    expect(w.enemies.some((e) => e.attacking === t.id)).toBe(true);
    // 막고 있는 동안 적은 병사 칸을 넘지 못한다
    for (const e of w.enemies) expect(e.x).toBeGreaterThan(3.5);
  });

  it('흙길을 막으면 풀밭으로 크게 돌아가기보다 병사를 때려 뚫는다', () => {
    const w = deckWorld(['C......S', '........']);
    expect(w.placeSoldier(w.deck[0], { x: 4, y: 0 }).ok).toBe(true);
    // 둘 다 풀밭이지만 돌아가면 칸이 늘어난다: 풀밭 값(BLOCK.offRoad)×2 > BLOCK.detour
    expect(w.routeFrom(0).some((p) => p.x === 4 && p.y === 0)).toBe(BLOCK.offRoad * 2 > BLOCK.detour);
  });

  it('적은 진지 피해에 비례해 세게 때린다', () => {
    expect(enemyAtk('giant')).toBeGreaterThan(enemyAtk('mushroom'));
  });
});

describe('쓰러짐과 휴식', () => {
  it('체력이 다하면 쓰러져 쉬고, 쉬는 동안은 못 세우고, 다 쉬면 골드 없이 같은 단계로 다시 선다', () => {
    const w = deckWorld(CORRIDOR);
    const id = w.deck[0];
    expect(w.placeSoldier(id, { x: 3, y: 0 }).ok).toBe(true);
    const t = w.towers[0];
    expect(w.upgradeTower(t.id).ok).toBe(true);
    expect(t.maxHp).toBe(soldierMaxHp(t.kind, 2));
    w.phase = 'wave';
    t.hp = -1;
    w.step(1 / 60);
    expect(w.towers).toHaveLength(0);
    expect(w.restLeft(id)).toBeGreaterThan(BLOCK.rest - 0.1);
    expect(w.placeSoldier(id, { x: 3, y: 0 }).ok).toBe(false);
    for (let i = 0; i < BLOCK.rest * 10 + 2; i++) w.step(0.1);
    expect(w.restLeft(id)).toBe(0);
    const gold = w.gold;
    expect(w.placeSoldier(id, { x: 2, y: 0 }).ok).toBe(true);
    expect(w.gold).toBe(gold);
    expect(w.towers[0].level).toBe(2);
    expect(w.towers[0].hp).toBe(w.towers[0].maxHp);
  });

  it('라운드를 막으면 서 있는 병사의 체력이 다시 찬다', () => {
    const w = deckWorld(OPEN);
    expect(w.placeSoldier(w.deck[0], { x: 4, y: 1 }).ok).toBe(true);
    const t = w.towers[0];
    t.hp = 1;
    w.startRound();
    for (const e of w.enemies) e.hp = 0;
    for (let i = 0; i < 60 * 60 && w.phase === 'wave'; i++) {
      for (const e of w.enemies) e.hp = 0;
      w.step(1 / 10);
    }
    expect(w.phase).toBe('build');
    expect(t.hp).toBe(t.maxHp);
  });

  it('진지·둥지·적이 있는 칸에는 세울 수 없다', () => {
    const w = deckWorld(OPEN);
    expect(w.placeSoldier(w.deck[0], w.map.camp).ok).toBe(false);
    expect(w.placeSoldier(w.deck[0], w.map.nests[0]).ok).toBe(false);
    w.startRound();
    w.step(0.5);
    const e = w.enemies[0];
    expect(w.placeSoldier(w.deck[0], { x: Math.floor(e.x), y: Math.floor(e.y) }).ok).toBe(false);
  });
});
