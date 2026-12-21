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
  /** 진지 대표 칸(진지 칸 묶음의 가운데) */
  camp: Point;
  /** 진지 칸 전부. 넓은 길 끝의 진지는 여러 칸(성벽)이고, 적이 어느 칸에 닿든 진지 피해를 준다 */
  camps: Point[];
  /** 둥지. 맞붙은 S 칸 묶음 하나가 둥지 하나다(넓은 길의 입구). 대표 칸은 묶음의 가운데 칸. 맵 문자열에서 위→아래, 왼→오른 순서 */
  nests: Point[];
  /** 둥지마다 입구 칸 전부(대표 칸 포함). 적은 이 칸들을 번갈아 나와 넓은 길의 여러 줄로 걷는다 */
  gates: Point[][];
  /** 둥지마다 옛길(흙길)로 진지 옆까지 가는 가장 짧은 길(없으면 빈 배열). 27차부터 적은 이 길에 묶이지 않는다 */
  paths: Point[][];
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
  const nestTiles: Point[] = [];
  const campTiles: Point[] = [];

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
        campTiles.push({ x, y });
        line.push('camp');
      } else if (ch === 'S') {
        nestTiles.push({ x, y });
        line.push('nest');
      } else throw new Error(`알 수 없는 맵 문자 '${ch}' (${x},${y})`);
    });
    terrain.push(line);
  });
  if (campTiles.length === 0) throw new Error('야영지가 없다');
  if (nestTiles.length === 0) throw new Error('둥지가 없다');
  const campGroups = groups(campTiles);
  if (campGroups.length > 1) throw new Error('야영지가 둘 이상이다');
  const camps = campGroups[0];
  const campP = middle(camps);
  // 맞붙은 S 칸을 한 둥지(입구)로 묶는다
  const gates = groups(nestTiles);
  const nests = gates.map(middle);
  const inMap = (p: Point) => p.x >= 0 && p.y >= 0 && p.x < width && p.y < height;
  const nearCamp = (p: Point) => camps.some((c) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) === 1);

  // 둥지마다 길 칸만 밟아 야영지 옆까지 가는 가장 짧은 길(너비 우선 탐색)
  const shortest = (nest: Point): Point[] | null => {
    const prev = new Map<string, Point | null>();
    const queue: Point[] = [];
    for (const d of DIRS) {
      const n = { x: nest.x + d.x, y: nest.y + d.y };
      if (inMap(n) && pathSet.has(key(n)) && !prev.has(key(n))) {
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
        if (inMap(n) && pathSet.has(key(n)) && !prev.has(key(n))) {
          prev.set(key(n), cur);
          queue.push(n);
        }
      }
    }
    return null;
  };
  // 27차 열린 전장: 흙길(옛길)은 그림·지형일 뿐이라 둥지에서 진지까지 이어지지 않아도 된다
  const paths = nests.map((nest) => shortest(nest) ?? []);

  return { width, height, terrain, camp: campP, camps, nests, gates, paths, pathTiles };
}

/** 맞붙은(상하좌우) 칸끼리 묶는다. 묶음은 처음 나온 순서, 묶음 안은 위→아래, 왼→오른 순서 */
function groups(tiles: Point[]): Point[][] {
  const out: Point[][] = [];
  const seen = new Set<string>();
  const all = new Set(tiles.map(key));
  for (const s of tiles) {
    if (seen.has(key(s))) continue;
    const g: Point[] = [];
    const stack = [s];
    seen.add(key(s));
    while (stack.length) {
      const cur = stack.pop()!;
      g.push(cur);
      for (const d of DIRS) {
        const n = { x: cur.x + d.x, y: cur.y + d.y };
        if (all.has(key(n)) && !seen.has(key(n))) {
          seen.add(key(n));
          stack.push(n);
        }
      }
    }
    g.sort((a, b) => a.y - b.y || a.x - b.x);
    out.push(g);
  }
  return out;
}

/** 묶음의 가운데 칸(짝수면 앞쪽) */
const middle = (g: Point[]): Point => g[Math.floor((g.length - 1) / 2)];
