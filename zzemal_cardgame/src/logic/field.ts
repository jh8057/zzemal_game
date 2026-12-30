// 걸어 다니는 맵의 규칙: 막힌 칸, 걷기, 길 찾기. 칸 하나가 1이고 화면은 모른다.
import type { Adventure } from './adventure.ts';
import type { Content, MapNode } from './content.ts';

type Pos = { x: number; y: number };
/** 괴물과 막힌 길은 좁은 길목을 둘레 한 칸까지 막는다 */
const wide = (n: MapNode): number => (n.type === 'fight' || n.type === 'gate' ? 1 : 0);
export const tileAt = (c: Content, x: number, y: number): string => c.field.rows[y]?.[x] ?? '#';
export const bridgesDown = (c: Content, a: Adventure): boolean => Object.values(c.nodes).some((n) => n.type === 'bridge' && a.done.includes(n.id));
/** 자리의 가장자리까지 한 걸음 반 안이면 손이 닿는다 */
export const near = (a: Adventure, n: MapNode): boolean =>
  Math.max(Math.abs(a.pos.x - n.x - 0.5), Math.abs(a.pos.y - n.y - 0.5)) <= wide(n) + 1.5;

/** 지금 걸을 수 없는 칸들. 맵의 상태가 바뀔 때만 새로 만든다 */
export type Grid = boolean[][];
export function blocked(c: Content, a: Adventure): Grid {
  const down = bridgesDown(c, a);
  const g = c.field.rows.map((r) => [...r].map((t) => t === '#' || t === '~' || (t === '=' && down)));
  for (const n of Object.values(c.nodes)) {
    if (n.type === 'bridge' || n.type === 'footprint' || n.type === 'event') continue;
    if (wide(n) && a.done.includes(n.id)) continue;
    for (let dy = -wide(n); dy <= wide(n); dy++) for (let dx = -wide(n); dx <= wide(n); dx++) g[n.y + dy][n.x + dx] = true;
  }
  return g;
}

const HALF = 0.28; // 발의 반너비
const free = (g: Grid, x: number, y: number): boolean =>
  [[-HALF, -HALF], [HALF, -HALF], [-HALF, HALF], [HALF, HALF]].every(([dx, dy]) => g[Math.floor(y + dy)]?.[Math.floor(x + dx)] === false);

/** 한 걸음. 벽에 비스듬히 닿으면 미끄러진다. 강을 건너면 다리가 떠내려가고 'crossed'를 돌려준다 */
export function step(c: Content, a: Adventure, g: Grid, dx: number, dy: number): 'moved' | 'stuck' | 'crossed' {
  const { x, y } = a.pos;
  if (dx && free(g, x + dx, y)) a.pos.x += dx;
  if (dy && free(g, a.pos.x, y + dy)) a.pos.y += dy;
  if (a.pos.x === x && a.pos.y === y) return 'stuck';
  return cross(c, a) ? 'crossed' : 'moved';
}
/** 다리는 한 번만 건널 수 있다. 어느 쪽으로 건너든 둘 다 떠내려가서, 건너기 전에 무엇을 하고 갈지 골라야 한다 */
function cross(c: Content, a: Adventure): boolean {
  const bridges = Object.values(c.nodes).filter((n) => n.type === 'bridge');
  // 발뒤꿈치까지 땅에 올라선 뒤에 무너져야 물에 끼지 않는다
  if (!bridges.length || bridgesDown(c, a) || [-HALF - 0.05, 0].some((d) => tileAt(c, Math.floor(a.pos.x + d), Math.floor(a.pos.y)) === '=')) return false;
  if (a.pos.x < Math.max(...bridges.map((n) => n.x)) + 1) return false;
  a.done.push(...bridges.map((n) => n.id));
  return true;
}

/** 지금 칸에서 목표에 가장 가까운 칸까지의 길. 갈 수 없으면 null */
export function route(c: Content, g: Grid, from: Pos, goal: (x: number, y: number) => boolean): Pos[] | null {
  const w = g[0].length, start = Math.floor(from.y) * w + Math.floor(from.x);
  const prev = new Map<number, number>([[start, -1]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i], x = k % w, y = (k - x) / w;
    if (goal(x, y)) {
      const out: Pos[] = [];
      for (let at = k; at !== start; at = prev.get(at)!) out.unshift({ x: (at % w) + 0.5, y: Math.floor(at / w) + 0.5 });
      return out;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = (y + dy) * w + x + dx;
      // 모서리를 가로지르지 않는다
      if (g[y + dy]?.[x + dx] !== false || g[y][x + dx] || g[y + dy][x] || prev.has(n)) continue;
      // 동쪽 기슭에 닿으면 다리가 사라지므로 되돌아 건너는 길은 없다
      if (dx <= 0 && tileAt(c, x + dx, y + dy) === '=' && tileAt(c, x, y) !== '=' && tileAt(c, x + 1, y) !== '=') continue;
      prev.set(n, k);
      queue.push(n);
    }
  }
  return null;
}
/** 자리에 손이 닿는 칸까지의 길 */
export const routeTo = (c: Content, g: Grid, a: Adventure, n: MapNode): Pos[] | null =>
  route(c, g, a.pos, (x, y) => Math.max(Math.abs(x - n.x), Math.abs(y - n.y)) <= wide(n) + 1);

/** 지금 걸어서 닿을 수 있고 아직 끝나지 않은 자리 */
export function reachable(c: Content, a: Adventure): string[] {
  const g = blocked(c, a);
  return Object.values(c.nodes).filter((n) => n.type !== 'bridge' && !a.done.includes(n.id) && routeTo(c, g, a, n)).map((n) => n.id);
}
/** 자리 앞까지 한 번에 걷는다(봇과 테스트용) */
export function travel(c: Content, a: Adventure, id: string): boolean {
  const g = blocked(c, a), way = routeTo(c, g, a, c.nodes[id]);
  if (!way) return false;
  for (const p of way) { a.pos = { ...p }; cross(c, a); }
  return true;
}
