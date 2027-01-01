import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/config';
import { LANTERN, inLanternLight, lanternState, makeLanterns } from '../src/logic/lanterns';
import { placementHints, terrainInfo } from '../src/ui/infoText';
import { World } from '../src/logic/world';

// D-06 등불 지키기(AI 가안): 깨어난 등불 옆에서 병사가 6초 버티면 켜지고, 켜진 등불은 병사를 낫게 하고 적을 늦춘다.
const CH3 = CHAPTERS[2];

/** 적이 오지 않는 3챕터 전투(라운드만 흐른다). 첫 등불은 (14,6) */
function quiet(round = 2) {
  const w = new World(CH3);
  w.gold = 5000;
  w.startRound();
  w.round = round;
  (w as unknown as { spawnQueue: unknown[] }).spawnQueue = [{ at: 1e9, kind: 'mushroom', lane: 0 }];
  return w;
}
const run = (w: World, sec: number) => {
  for (let i = 0; i < Math.round(sec * 30); i++) w.step(1 / 30);
};
const foe = (w: World, x: number, y: number) => {
  (w as unknown as { spawnEnemy: (k: string, n: number, at: { x: number; y: number }) => void }).spawnEnemy('turtle', 0, { x: x + 0.5, y: y + 0.5 });
  return w.enemies.at(-1)!;
};

describe('등불 지키기', () => {
  it('3·7챕터에만 세 개씩 있고, 모두 밟지 않는 칸이며 옆에 병사가 설 자리가 있다', () => {
    for (const ch of CHAPTERS) {
      const w = new World(ch);
      expect(w.lanterns.map((l) => l.round)).toEqual([3, 7].includes(ch.id) ? [2, 4, 6] : []);
      w.gold = 5000;
      for (const l of w.lanterns) {
        expect(w.isPath(l)).toBe(false);
        expect(w.walkable(l)).toBe(false);
        const spots = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: l.x + dx, y: l.y + dy })));
        expect(spots.filter((p) => w.checkSoldier(w.deck[0], p).ok).length).toBeGreaterThan(1);
        expect(w.checkSoldier(w.deck[0], l).reason).toContain('등불');
        expect(terrainInfo(w, l)).toContain('6초');
      }
    }
  });

  it('한 라운드 앞서 알리고, 깨어난 뒤 두 라운드가 지나면 켤 수 없다', () => {
    const [l] = makeLanterns([{ x: 0, y: 0, round: 4 }]);
    expect([2, 3, 4, 5, 6].map((r) => lanternState(l, r))).toEqual(['asleep', 'next', 'open', 'open', 'missed']);
    l.lit = true;
    expect(lanternState(l, 9)).toBe('lit');
  });

  it('깨어나는 순간 한 번 알린다', () => {
    const w = new World(CH3);
    w.startRound();
    expect(w.events.some((e) => e.type === 'lantern')).toBe(false);
    w.phase = 'build';
    w.startRound();
    expect(w.events.filter((e) => e.type === 'lantern' && e.what === 'wake')).toHaveLength(1);
  });

  it('옆 칸에서 6초 지키면 켜진다. 떨어져 있으면 켜지지 않는다', () => {
    const w = quiet();
    w.placeSoldier(w.deck[0], { x: 14, y: 9 });
    run(w, 8);
    expect(w.lanterns[0].charge).toBe(0);
    expect(placementHints(w, 'frost', { x: 13, y: 7 })).toContain('등불을 켤 수 있음');
    w.placeSoldier(w.deck[1], { x: 13, y: 7 });
    run(w, LANTERN.hold - 0.5);
    expect(w.lanterns[0].lit).toBe(false);
    run(w, 1);
    expect(w.lanterns[0].lit).toBe(true);
    expect(w.events.filter((e) => e.type === 'lantern' && e.what === 'lit')).toHaveLength(1);
    expect(w.lanterns[1].lit).toBe(false);
  });

  it('적이 옆에 있으면 멈추고, 차오른 만큼은 남는다', () => {
    const w = quiet();
    w.placeSoldier(w.deck[0], { x: 13, y: 7 });
    run(w, 3);
    const had = w.lanterns[0].charge;
    expect(had).toBeCloseTo(3, 1);
    const e = foe(w, 14, 7);
    e.hp = e.maxHp = 1e6;
    run(w, 1);
    expect(w.watchOf(w.lanterns[0])).toBe('blocked');
    expect(w.lanterns[0].charge).toBeCloseTo(had, 5);
    w.enemies = [];
    run(w, 3.2);
    expect(w.lanterns[0].lit).toBe(true);
  });

  it('아직 깨어나지 않았거나 놓친 등불은 지켜도 켜지지 않는다', () => {
    for (const round of [1, 4]) {
      const w = quiet(round);
      w.placeSoldier(w.deck[0], { x: 13, y: 7 });
      run(w, 8);
      expect(w.lanterns[0].charge).toBe(0);
    }
  });

  it('켜진 빛 안의 병사는 초마다 2% 낫고, 적은 20% 느리다', () => {
    const walked = (lit: boolean) => {
      const w = quiet();
      w.lanterns[0].lit = lit;
      const e = foe(w, 14, 7);
      run(w, 0.5);
      return e.dist;
    };
    expect(walked(true) / walked(false)).toBeCloseTo(LANTERN.slow, 2);
    const w = quiet();
    w.lanterns[0].lit = true;
    w.placeSoldier(w.deck[0], { x: 13, y: 7 });
    w.placeSoldier(w.deck[1], { x: 3, y: 7 });
    for (const t of w.towers) t.hp = 50;
    run(w, 5);
    expect(w.towers[0].hp).toBeCloseTo(50 + w.towers[0].maxHp * 0.1, 0);
    expect(w.towers[1].hp).toBe(50);
    expect(inLanternLight(w.lanterns, { x: 14, y: 9 })).toBe(false);
  });
});
