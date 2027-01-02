// 적이 올 길을 흐르는 점선으로 그린다(열린 전장 27차). 병사를 세울 칸을 고르는 중이면 세운 뒤의 길을 보여 준다.
import type Phaser from 'phaser';
import { TILE, TOP } from '../config';
import { key, type Point } from '../logic/grid';
import type { Lane } from '../logic/world';

export interface RouteStep {
  from: Point;
  to: Point;
  /** 병사를 세우면 새로 생기는 길 */
  fresh: boolean;
}

/** 그릴 걸음 목록. 여러 줄이 지나는 걸음은 한 번만 넣는다. next가 있으면 그 길을 쓰고, now에 없던 걸음에 fresh를 붙인다 */
export function routeSteps(now: Lane[], next: Lane[] | null): RouteStep[] {
  const collect = (lanes: Lane[]) => {
    const out = new Map<string, { from: Point; to: Point }>();
    for (const { start, route } of lanes) {
      let from = start;
      for (const to of route) {
        out.set(`${key(from)}>${key(to)}`, { from, to });
        from = to;
      }
    }
    return out;
  };
  const old = collect(now);
  if (!next) return [...old.values()].map((s) => ({ ...s, fresh: false }));
  return [...collect(next)].map(([k, s]) => ({ ...s, fresh: !old.has(k) }));
}

const ROAD = 0xd8a050;
const FRESH = 0x5ad0ff;

export function drawRouteDots(g: Phaser.GameObjects.Graphics, now: Lane[], next: Lane[] | null, building: boolean, time: number): void {
  const t = (time / 600) % 1;
  for (const { from, to, fresh } of routeSteps(now, next)) {
    const x = (from.x + 0.5 + (to.x - from.x) * t) * TILE;
    const y = TOP + (from.y + 0.5 + (to.y - from.y) * t) * TILE;
    const strong = building || fresh;
    if (fresh) {
      const line = (width: number, color: number, alpha: number) =>
        g.lineStyle(width, color, alpha).lineBetween((from.x + 0.5) * TILE, TOP + (from.y + 0.5) * TILE, (to.x + 0.5) * TILE, TOP + (to.y + 0.5) * TILE);
      line(6, 0x0b0807, 0.45);
      line(3, FRESH, 0.8);
    }
    g.fillStyle(0x0b0807, strong ? 0.33 : 0.14).fillEllipse(x, y, fresh ? 12 : 6, fresh ? 12 : 6, fresh ? 12 : 8);
    g.fillStyle(fresh ? FRESH : ROAD, fresh ? 1 : strong ? 0.60 : 0.25).fillEllipse(x, y, fresh ? 9 : 4, fresh ? 9 : 4, fresh ? 12 : 8);
  }
}
