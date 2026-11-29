// 맵 문자열을 해석하는 순수 함수들. 기호 뜻은 config.ts 맵 주석 참고.

export interface Point {
  x: number;
  y: number;
}

export type Terrain = 'grass' | 'flower' | 'hill' | 'water' | 'swamp' | 'ice' | 'crystal' | 'tunnel' | 'spring' | 'pedestal' | 'lava' | 'scorch' | 'tree' | 'rock' | 'void' | 'camp' | 'nest';

export interface ParsedMap {
  width: number;
  height: number;
  /** [y][x]. 길 칸은 밑바탕 지형으로 둔다(길 풀밭, 다리 물, 늪길 늪, 얼음길 빙판) */
  terrain: Terrain[][];
  camp: Point;
  /** 둥지. 맵 문자열에서 위→아래, 왼→오른 순서 */
  nests: Point[];
  /** 둥지마다 적이 걷는 가장 짧은 길. 둥지 다음 칸부터 야영지 옆 칸까지 순서대로 */
  paths: Point[][];
  /** 갈림길까지 포함한 모든 길(둥지 번호와 칸 순서). 갈림길이 없으면 paths와 같다 */
  routes: { nest: number; path: Point[] }[];
  /** 모든 길 칸 */
  pathTiles: Point[];
}

export const key = (p: Point): string => `${p.x},${p.y}`;

export const DIRS: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

const TERRAIN: Record<string, Terrain> = {
  '.': 'grass',
  '*': 'flower',
  '^': 'hill',
  '~': 'water',
  '%': 'swamp',
  T: 'tree',
  '#': 'rock',
  _: 'void',
  '-': 'ice',
  '+': 'crystal',
  U: 'spring',
  P: 'pedestal',
  L: 'lava',
};
const PATH: Record<string, Terrain> = { '=': 'grass', H: 'water', ':': 'swamp', '/': 'ice', O: 'tunnel', h: 'scorch' };

export function parseMap(rows: string[]): ParsedMap {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const terrain: Terrain[][] = [];
  const pathSet = new Set<string>();
  const pathTiles: Point[] = [];
  const nests: Point[] = [];
  let camp: Point | null = null;

  rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`맵 ${y}행 길이가 ${row.length}이다 (기대 ${width})`);
    const line: Terrain[] = [];
    [...row].forEach((ch, x) => {
      if (TERRAIN[ch]) line.push(TERRAIN[ch]);
      else if (PATH[ch]) {
        line.push(PATH[ch]);
        pathSet.add(key({ x, y }));
        pathTiles.push({ x, y });
      } else if (ch === 'C') {
        if (camp) throw new Error('야영지가 둘 이상이다');
        camp = { x, y };
        line.push('camp');
      } else if (ch === 'S') {
        nests.push({ x, y });
        line.push('nest');
      } else throw new Error(`알 수 없는 맵 문자 '${ch}' (${x},${y})`);
    });
    terrain.push(line);
  });
  if (!camp) throw new Error('야영지가 없다');
  if (nests.length === 0) throw new Error('둥지가 없다');
  const campP: Point = camp;
  const inMap = (p: Point) => p.x >= 0 && p.y >= 0 && p.x < width && p.y < height;
  const nearCamp = (p: Point) => Math.abs(p.x - campP.x) + Math.abs(p.y - campP.y) === 1;

  // 둥지마다 길 칸만 밟아 야영지 옆까지 가는 가장 짧은 길(너비 우선 탐색). blocked 칸은 피한다
  const shortest = (nest: Point, blocked: Set<string>): Point[] | null => {
    const prev = new Map<string, Point | null>();
    const queue: Point[] = [];
    for (const d of DIRS) {
      const n = { x: nest.x + d.x, y: nest.y + d.y };
      if (inMap(n) && pathSet.has(key(n)) && !blocked.has(key(n)) && !prev.has(key(n))) {
        prev.set(key(n), null);
        queue.push(n);
      }
    }
    while (queue.length) {
      const cur = queue.shift()!;
      if (nearCamp(cur)) {
        const path: Point[] = [];
        for (let p: Point | null = cur; p; p = prev.get(key(p)) ?? null) path.unshift(p);
        return path;
      }
      for (const d of DIRS) {
        const n = { x: cur.x + d.x, y: cur.y + d.y };
        if (inMap(n) && pathSet.has(key(n)) && !blocked.has(key(n)) && !prev.has(key(n))) {
          prev.set(key(n), cur);
          queue.push(n);
        }
      }
    }
    return null;
  };
  const used = new Set<string>();
  const routes: { nest: number; path: Point[] }[] = [];
  const paths = nests.map((nest, ni) => {
    const main = shortest(nest, new Set());
    if (!main) throw new Error(`둥지 (${nest.x},${nest.y})에서 야영지까지 길이 이어지지 않는다`);
    // 갈림길: 가장 짧은 길의 칸을 하나씩 막아 보며 다른 길을 찾는다(조금 더 길어도 된다)
    const mine: Point[][] = [main];
    const sig = (p: Point[]) => p.map(key).join('|');
    for (const t of main) {
      const alt = shortest(nest, new Set([key(t)]));
      if (alt && alt.length <= main.length + 8 && !mine.some((m) => sig(m) === sig(alt))) mine.push(alt);
      if (mine.length >= 3) break;
    }
    for (const path of mine) {
      routes.push({ nest: ni, path });
      path.forEach((p) => used.add(key(p)));
    }
    return main;
  });
  if (used.size !== pathSet.size) throw new Error('둥지에서 야영지로 가는 길에 쓰이지 않는 길 칸이 있다');

  return { width, height, terrain, camp: campP, nests, paths, routes, pathTiles };
}
