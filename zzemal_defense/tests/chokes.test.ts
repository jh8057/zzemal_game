import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/config';
import { World, type Lane } from '../src/logic/world';
import { chokeLabel, chokeLeft } from '../src/ui/chokeView';

// 2027-01-02 맵 개편(D-08): 길목을 모두 막으면 적이 때려 뚫지 않고 다른 길로 돈다
const withChokes = CHAPTERS.filter((c) => c.chokes?.length);
const through = (l: Lane, tiles: { x: number; y: number }[]) => l.route.some((p) => tiles.some((t) => t.x === p.x && t.y === p.y));

function close(ch: (typeof CHAPTERS)[number], i: number): World {
  const w = new World(ch);
  w.gold = 1e6;
  const ids = w.deckSoldiers().map((s) => s.id);
  ch.chokes![i].tiles.forEach((p, k) => expect(w.placeSoldier(ids[k], p).ok).toBe(true));
  return w;
}

describe('길목', () => {
  it('1·2·4·8챕터에 길목이 있다', () => {
    expect(withChokes.map((c) => c.id)).toEqual(expect.arrayContaining([1, 2, 4, 8]));
  });

  for (const ch of withChokes)
    ch.chokes!.forEach((c, i) => {
      it(`${ch.id}챕터 ${c.name}: 병사로 모두 막으면 아무도 그리로 오지 않고 진지까지 갈 길은 남는다`, () => {
        const w = close(ch, i);
        for (const l of w.allLanes()) {
          expect(through(l, c.tiles)).toBe(false);
          expect(w.isCamp(l.route[l.route.length - 1])).toBe(true);
        }
      });
    });

  for (const ch of withChokes)
    it(`${ch.id}챕터는 길목 하나 이상이 지금 적이 오는 길 위에 있다`, () => {
      const lanes = new World(ch).allLanes();
      expect(ch.chokes!.some((c) => lanes.some((l) => through(l, c.tiles)))).toBe(true);
    });

  it('2챕터 지름길을 막으면 늪을 밟지 않는 마른 길로 더 오래 걷는다', () => {
    const ch = CHAPTERS[1];
    const swampy = (w: World) => w.allLanes().some((l) => l.route.some((p) => w.terrainAt(p) === 'swamp'));
    const steps = (w: World) => w.allLanes().reduce((n, l) => n + l.route.length, 0);
    const open = new World(ch);
    const shut = close(ch, 0);
    expect(swampy(open)).toBe(true);
    expect(swampy(shut)).toBe(false);
    expect(steps(shut)).toBeGreaterThan(steps(open) + 20);
  });

  it('이름표는 남은 병사 수를 알려 주고 다 서면 막음으로 바뀐다', () => {
    const ch = CHAPTERS[0];
    const w = new World(ch);
    w.gold = 1e6;
    const c = ch.chokes![0];
    expect(chokeLabel(w, c)).toBe('북쪽 다리 · 2명 더 서면 막힘');
    w.placeSoldier(w.deckSoldiers()[0].id, c.tiles[0]);
    expect(chokeLeft(w, c)).toBe(1);
    expect(chokeLabel(close(ch, 0), c)).toBe('북쪽 다리 · 막음');
  });
});
