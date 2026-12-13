// 맵 전체를 픽셀 아트로 한 장에 그린다. 한 칸은 16픽셀(그림 버전에 따라 12·24픽셀)이고 화면에서 48픽셀로 키운다.
// 칸 경계가 각지지 않도록 모서리를 픽셀 단위로 둥글게 깎고, 절벽·물가·언덕 비탈을 픽셀로 그린다.
import type { Terrain } from '../logic/grid';
import type { World } from '../logic/world';
import { Pix, hash, type RGB } from './pix';
import { STYLES, crystalPatch, nest, pedestal, rock, springPool, stylize, tent, tree, type PixelStyle, type TreeTheme } from './sprites';

const rgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

export interface MapPalette {
  grass: string[];
  grassLight: string;
  grassDark: string;
  tuft: string;
  voidA: string;
  voidB: string;
  cliffTop: string;
  cliff: string;
  cliffDark: string;
  water: string;
  waterMid: string;
  waterWave: string;
  foam: string;
  hillTop: string;
  hillLight: string;
  hillDirt: string;
  hillEdgeDirt: string;
  hillEdge: string;
  hillShadow: string;
  road: string;
  roadDark: string;
  roadLight: string;
  roadEdge: string;
  plank: string;
  plankGap: string;
  rail: string;
  flowers: string[];
  swamp: string;
  swampDark: string;
  mud: string;
  mudEdge: string;
  ice: string;
  iceLight: string;
  rockTop: string;
  rockLight: string;
  rockFace: string;
  rockFaceDark: string;
  tunnel: string;
  tree: TreeTheme;
}

const BASE: MapPalette = {
  grass: ['#5fb24a', '#69bd52', '#57a845'],
  grassLight: '#86d064',
  grassDark: '#4a9a3c',
  tuft: '#3e8a34',
  voidA: '#3b3560',
  voidB: '#443d6c',
  cliffTop: '#a8825a',
  cliff: '#8a6644',
  cliffDark: '#664a32',
  water: '#3a8fe0',
  waterMid: '#58a9ee',
  waterWave: '#9ad4fa',
  foam: '#e8f8ff',
  hillTop: '#7ccf5c',
  hillLight: '#a2e27e',
  hillDirt: '#9a7450',
  hillEdgeDirt: '#76563a',
  hillEdge: '#2e6a2a',
  hillShadow: '#4c9a3e',
  road: '#d8b47c',
  roadDark: '#c49e68',
  roadLight: '#e8cc98',
  roadEdge: '#9a7448',
  plank: '#a8743e',
  plankGap: '#6e4a28',
  rail: '#3a2414',
  flowers: ['#ffffff', '#ffd84a', '#ff6f8f', '#b48aff'],
  swamp: '#5f7a3e',
  swampDark: '#465e2c',
  mud: '#8a6a42',
  mudEdge: '#5e4428',
  ice: '#bfe6f6',
  iceLight: '#f2fbff',
  rockTop: '#a9a2bb',
  rockLight: '#d0cadc',
  rockFace: '#6e6884',
  rockFaceDark: '#4e4964',
  tunnel: '#2a2236',
  tree: 'forest',
};

/** 테마별 맵 색 */
export const MAP_PALETTES: Record<string, MapPalette> = {
  forest: BASE,
  swamp: {
    ...BASE,
    grass: ['#6a9a4a', '#73a352', '#629046'],
    grassLight: '#8ab866',
    grassDark: '#55803e',
    tuft: '#4a7436',
    hillTop: '#86b462',
    hillLight: '#a4cc7c',
    hillShadow: '#5a8a42',
    water: '#3f8a8a',
    waterMid: '#5aa4a0',
    waterWave: '#8cccc4',
    swamp: '#3f7a3a',
    swampDark: '#2a5a2a',
    mud: '#9a6a3a',
    mudEdge: '#6a4422',
    tree: 'swamp',
  },
  snow: {
    ...BASE,
    grass: ['#e8eef6', '#dfe7f1', '#f2f6fb'],
    grassLight: '#ffffff',
    grassDark: '#c8d4e2',
    tuft: '#a9b8cc',
    voidA: '#2c3a5c',
    voidB: '#33446a',
    cliffTop: '#9aa8c0',
    cliff: '#7a88a4',
    cliffDark: '#5a6684',
    hillTop: '#f6f9fc',
    hillLight: '#ffffff',
    hillDirt: '#9aa8c0',
    hillEdgeDirt: '#7a88a4',
    hillEdge: '#8a9ab4',
    hillShadow: '#c4d0de',
    road: '#c8b494',
    roadDark: '#b4a080',
    roadLight: '#dccaaa',
    roadEdge: '#8a7a64',
    flowers: ['#ffffff', '#cfe8ff', '#ffc8d8', '#d8ccff'],
    tree: 'snow',
  },
  autumn: {
    ...BASE,
    grass: ['#c8a85a', '#d2b264', '#bc9c52'],
    grassLight: '#e4c87a',
    grassDark: '#a88a44',
    tuft: '#8a6e34',
    voidA: '#4a2a3a',
    voidB: '#563244',
    hillTop: '#dcc070',
    hillLight: '#f0d68a',
    hillShadow: '#a88a44',
    road: '#b48a5a',
    roadDark: '#9e764a',
    roadLight: '#c89c6c',
    roadEdge: '#6e4a2a',
    flowers: ['#ff8a4a', '#ffd04a', '#e8506a', '#ffffff'],
    tree: 'autumn',
  },
  // 5챕터 별빛 수정 들판: 달빛에 젖은 청록 들판, 연보라 돌길
  starlight: {
    ...BASE,
    grass: ['#5a8c7c', '#62947f', '#558676'],
    grassLight: '#7cb4a0',
    grassDark: '#4a7668',
    tuft: '#3e665a',
    voidA: '#1e1838',
    voidB: '#261e44',
    cliffTop: '#7a6e9a',
    cliff: '#5a5080',
    cliffDark: '#3e3660',
    water: '#2f5fa8',
    waterMid: '#4a7ec4',
    waterWave: '#8ab4ec',
    foam: '#d8e8ff',
    hillTop: '#6aa08c',
    hillLight: '#8cc4ae',
    hillDirt: '#6a5a80',
    hillEdgeDirt: '#4e4266',
    hillEdge: '#2e4a48',
    hillShadow: '#4c7a6a',
    road: '#b4a8c8',
    roadDark: '#9e92b4',
    roadLight: '#cec4de',
    roadEdge: '#6e6488',
    flowers: ['#ffffff', '#fff4a8', '#9fe8f7', '#d8b4ff'],
    tree: 'night',
  },
  // 6챕터 샘물 초원: 싱그러운 봄 풀밭, 밝은 모랫길
  meadow: {
    ...BASE,
    grass: ['#74c850', '#7ed25a', '#6abc4a'],
    grassLight: '#a4e47a',
    grassDark: '#5caa40',
    tuft: '#4a9a38',
    voidA: '#3a5a6a',
    voidB: '#426474',
    hillTop: '#8ed866',
    hillLight: '#b4ec8a',
    hillShadow: '#5cac44',
    road: '#e4c88c',
    roadDark: '#d0b276',
    roadLight: '#f2dcaa',
    roadEdge: '#a8865a',
    water: '#38b8d8',
    waterMid: '#62d0e6',
    waterWave: '#b4f0f8',
    flowers: ['#ffffff', '#ffe066', '#ff9ab4', '#c8a8ff'],
    tree: 'meadow',
  },
  // 7챕터 물결 군도: 모래빛 섬, 맑은 청록 바다
  sea: {
    ...BASE,
    grass: ['#8cc86a', '#96d072', '#82bc62'],
    grassLight: '#b4e08a',
    grassDark: '#70aa54',
    tuft: '#5e9a48',
    voidA: '#1e5a6a',
    voidB: '#246878',
    cliffTop: '#e8d4a0',
    cliff: '#c8ac78',
    cliffDark: '#a08454',
    water: '#2aa8b8',
    waterMid: '#4cc4cc',
    waterWave: '#9ae8e4',
    foam: '#f0fff8',
    hillTop: '#a4d880',
    hillLight: '#c4ec9e',
    hillShadow: '#76b058',
    road: '#f0dca8',
    roadDark: '#e0c890',
    roadLight: '#fff0c8',
    roadEdge: '#b49a68',
    plank: '#b4844a',
    flowers: ['#ffffff', '#ffe066', '#ff8a9a', '#7ae0ff'],
    tree: 'sea',
  },
  // 8챕터 옛 성터: 이끼 낀 잿빛 풀밭, 돌 포장길
  ruins: {
    ...BASE,
    grass: ['#7a9a6a', '#82a272', '#728e62'],
    grassLight: '#a0bc88',
    grassDark: '#62805a',
    tuft: '#54704c',
    voidA: '#3a4458',
    voidB: '#424e64',
    cliffTop: '#a8a2b0',
    cliff: '#7e7888',
    cliffDark: '#5a5664',
    hillTop: '#8eae7a',
    hillLight: '#acc894',
    hillDirt: '#8a8478',
    hillEdgeDirt: '#6a6458',
    hillEdge: '#4a6040',
    hillShadow: '#66845a',
    road: '#b4aea4',
    roadDark: '#9a9488',
    roadLight: '#ccc6bc',
    roadEdge: '#6e6a62',
    flowers: ['#ffffff', '#d8d0ff', '#ffe066', '#c8a8ff'],
    tree: 'ruins',
  },
  // 9챕터 용암 기슭: 잿빛 화산토, 검은 현무암 길
  volcano: {
    ...BASE,
    grass: ['#8a7a6e', '#927f72', '#827266'],
    grassLight: '#a89488',
    grassDark: '#726458',
    tuft: '#5e5048',
    voidA: '#3a1e22',
    voidB: '#46242a',
    cliffTop: '#7a5a4e',
    cliff: '#5a3e36',
    cliffDark: '#3e2a26',
    hillTop: '#9a8678',
    hillLight: '#b4a092',
    hillDirt: '#6a4e42',
    hillEdgeDirt: '#4e3830',
    hillEdge: '#4a3a32',
    hillShadow: '#6e5e52',
    road: '#5a4e4c',
    roadDark: '#4a403e',
    roadLight: '#6e6260',
    roadEdge: '#2e2626',
    flowers: ['#ffb347', '#ff6a3a', '#ffe066', '#ffffff'],
    tree: 'volcano',
  },
  // 10챕터 구름 위: 금빛 풀밭, 흰 구름 바다
  sky: {
    ...BASE,
    grass: ['#c4d888', '#cce090', '#b8cc7e'],
    grassLight: '#e4f0aa',
    grassDark: '#a8bc72',
    tuft: '#94aa62',
    voidA: '#f4f0f8',
    voidB: '#e4e0f0',
    cliffTop: '#ffffff',
    cliff: '#e8e4f4',
    cliffDark: '#c8c2dc',
    hillTop: '#d4e698',
    hillLight: '#ecf6b8',
    hillDirt: '#e8e4f4',
    hillEdgeDirt: '#c8c2dc',
    hillEdge: '#98aa6a',
    hillShadow: '#aec07a',
    road: '#f2e2b0',
    roadDark: '#e4d098',
    roadLight: '#fff4d0',
    roadEdge: '#c4a868',
    water: '#8ab4ec',
    waterMid: '#a8c8f2',
    flowers: ['#ffffff', '#ffe066', '#ffb4cc', '#d8c8ff'],
    tree: 'sky',
  },
};

/** 챕터 컨셉 색 하늘(맵 바깥, 위→아래 그라데이션). 그림 방향 6차 */
const SKIES: Record<string, { bands: string[]; stars?: boolean }> = {
  dusk: { bands: ['#3a2a5e', '#6a3a6e', '#b4566a', '#e8865a', '#f6b86a'] }, // 노을
  starlight: { bands: ['#140f30', '#22184a', '#382a6c', '#523a88', '#6e4c9c'], stars: true }, // 별이 뜬 밤 보라
  meadow: { bands: ['#6ec0e8', '#8ed0ec', '#b4e2e4', '#d4efc4', '#e6f6b0'] }, // 연둣빛 봄 하늘
  forest: { bands: ['#5aa8e8', '#78bcee', '#9ccff2', '#c0e2f4', '#e0f2f6'] }, // 맑은 아침 하늘색
  snow: { bands: ['#1e2a5a', '#34407a', '#5a5e96', '#a07aa8', '#e8a8bc'] }, // 차가운 새벽 남색 → 연분홍
  autumn: { bands: ['#d8783a', '#e8924a', '#f2ae5a', '#f6c672', '#f8dc96'] }, // 늦은 오후 호박색
  sea: { bands: ['#1e6a8a', '#2a8aa0', '#3caab4', '#6ac8c4', '#a8e4d8'] }, // 바다 청록
  ruins: { bands: ['#4a5468', '#5e6a7e', '#768294', '#909aa8', '#acb4be'] }, // 흐린 회청
  volcano: { bands: ['#2a1418', '#4a1e1e', '#7a2a22', '#b4442a', '#e07a3a'] }, // 붉은 연기
  sky: { bands: ['#f6c46a', '#f8d488', '#fae2a8', '#fcecc8', '#fff6e4'] }, // 금빛 새벽
};

/** 테마 색(치비 카툰 맵도 같이 쓴다) */
export function mapPalette(theme: string): MapPalette {
  return MAP_PALETTES[theme] ?? BASE;
}

/** 테마 하늘 띠 색 */
export function skyBands(theme: string): string[] {
  return (SKIES[theme] ?? SKIES.forest).bands;
}

export function renderPixelMap(w: World, style: PixelStyle, theme = 'forest'): HTMLCanvasElement {
  const unit = STYLES[style].unit;
  const T = Math.round(16 * unit);
  const s = (n: number) => n * unit; // 16픽셀 기준 길이를 이 버전의 픽셀로
  const Pc = MAP_PALETTES[theme] ?? BASE;
  const P = Object.fromEntries(Object.entries(Pc).map(([k, v]) => [k, Array.isArray(v) ? v.map(rgb) : typeof v === 'string' && v.startsWith('#') ? rgb(v) : v])) as unknown as Record<
    string,
    RGB & RGB[]
  >;
  const dusk = style === 'dusk';
  const skyDef = dusk ? SKIES.dusk : SKIES[theme];
  const skyBands = skyDef?.bands.map(rgb);
  const FL = P.flowers as unknown as RGB[];
  const GR = P.grass as unknown as RGB[];

  const W = w.map.width * T;
  const H = w.map.height * T;
  const terr = (tx: number, ty: number): Terrain | null => (tx < 0 || ty < 0 || tx >= w.map.width || ty >= w.map.height ? null : w.map.terrain[ty][tx]);
  const isPathTile = (tx: number, ty: number) => terr(tx, ty) !== null && w.isPath({ x: tx, y: ty });

  /** 칸 조건 pred를 만족하는 픽셀인지. 바깥 모서리는 반지름 r로 둥글게 깎는다(맵 밖은 이어진 것으로 본다) */
  const inMask = (X: number, Y: number, pred: (t: Terrain, tx: number, ty: number) => boolean, r: number): boolean => {
    if (X < 0 || Y < 0 || X >= W || Y >= H) return false;
    const tx = Math.floor(X / T);
    const ty = Math.floor(Y / T);
    if (!pred(terr(tx, ty)!, tx, ty)) return false;
    const ok = (dx: number, dy: number) => {
      const t = terr(tx + dx, ty + dy);
      return t === null || pred(t, tx + dx, ty + dy);
    };
    const lx = X - tx * T + 0.5;
    const ly = Y - ty * T + 0.5;
    const cut = (cx: number, cy: number) => (lx - cx) ** 2 + (ly - cy) ** 2 > r * r;
    if (lx < r && ly < r && !ok(-1, 0) && !ok(0, -1) && cut(r, r)) return false;
    if (lx > T - r && ly < r && !ok(1, 0) && !ok(0, -1) && cut(T - r, r)) return false;
    if (lx < r && ly > T - r && !ok(-1, 0) && !ok(0, 1) && cut(r, T - r)) return false;
    if (lx > T - r && ly > T - r && !ok(1, 0) && !ok(0, 1) && cut(T - r, T - r)) return false;
    return true;
  };
  const land = (X: number, Y: number) => inMask(X, Y, (t) => t !== 'void', s(5));
  const water = (X: number, Y: number) => inMask(X, Y, (t) => t === 'water', s(5));
  const hill = (X: number, Y: number) => inMask(X, Y, (t) => t === 'hill', s(4));
  const swampM = (X: number, Y: number) => inMask(X, Y, (t, tx, ty) => t === 'swamp' && !isPathTile(tx, ty), s(4));
  const iceM = (X: number, Y: number) => inMask(X, Y, (t, tx, ty) => t === 'ice' && !isPathTile(tx, ty), s(4));
  const lavaM = (X: number, Y: number) => inMask(X, Y, (t) => t === 'lava', s(4));
  // 이웃한 바위는 솟은 바위벽(언덕처럼 그린다), 외딴 바위는 스프라이트
  const isRidge = (tx: number, ty: number) =>
    terr(tx, ty) === 'rock' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => terr(tx + dx, ty + dy) === 'rock');
  const ridge = (X: number, Y: number) => inMask(X, Y, (t, tx, ty) => t === 'rock' && isRidge(tx, ty), s(3));

  /** 길 띠: 칸 가운데 + 이어진 이웃 쪽으로 끝까지. 꺾이는 바깥 모서리는 둥글게 */
  const B0 = Math.round(s(3));
  const B1 = T - B0;
  const road = (X: number, Y: number): boolean => {
    if (X < 0 || Y < 0 || X >= W || Y >= H) return false;
    const tx = Math.floor(X / T);
    const ty = Math.floor(Y / T);
    const t = terr(tx, ty);
    const endTile = t === 'camp' || t === 'nest';
    if (!isPathTile(tx, ty) && !endTile) return false;
    const conn = (dx: number, dy: number) => {
      const n = terr(tx + dx, ty + dy);
      if (n === null) return false;
      if (endTile) return isPathTile(tx + dx, ty + dy);
      return isPathTile(tx + dx, ty + dy) || n === 'camp' || n === 'nest';
    };
    const L = conn(-1, 0);
    const R = conn(1, 0);
    const U = conn(0, -1);
    const D = conn(0, 1);
    const lx = X - tx * T;
    const ly = Y - ty * T;
    const inBandX = lx >= B0 && lx < B1;
    const inBandY = ly >= B0 && ly < B1;
    const mid = T / 2;
    if (endTile) return (L && inBandY && lx < mid) || (R && inBandY && lx >= mid) || (U && inBandX && ly < mid) || (D && inBandX && ly >= mid);
    if (inBandX && inBandY) {
      const rr = s(3);
      const cut = (cx: number, cy: number) => (lx + 0.5 - cx) ** 2 + (ly + 0.5 - cy) ** 2 > rr * rr;
      if (!L && !U && lx < B0 + rr && ly < B0 + rr && cut(B0 + rr, B0 + rr)) return false;
      if (!R && !U && lx >= B1 - rr && ly < B0 + rr && cut(B1 - rr, B0 + rr)) return false;
      if (!L && !D && lx < B0 + rr && ly >= B1 - rr && cut(B0 + rr, B1 - rr)) return false;
      if (!R && !D && lx >= B1 - rr && ly >= B1 - rr && cut(B1 - rr, B1 - rr)) return false;
      return true;
    }
    return (L && inBandY && lx < B0) || (R && inBandY && lx >= B1) || (U && inBandX && ly < B0) || (D && inBandX && ly >= B1);
  };

  // ---- 부드러운 흙길(2026-11-29 개편): 둥지→야영지 길 중심선을 곡선으로 다듬고, 거리로 길 폭을 정한다 ----
  // 칸마다 각진 띠 대신 굽이가 둥글고 가장자리가 들쭉날쭉한 길. 다리·동굴 칸만 예전 띠 모양을 쓴다.
  const vnoise = (x: number, y: number, seed: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi, seed);
    const b = hash(xi + 1, yi, seed);
    const c2 = hash(xi, yi + 1, seed);
    const d = hash(xi + 1, yi + 1, seed);
    return a + (b - a) * sx + (c2 - a) * sy + (a - b - c2 + d) * sx * sy;
  };
  type V = [number, number];
  const segs: [V, V][] = [];
  const camp = w.map.camp;
  w.map.routes.forEach(({ nest: ni, path }) => {
    const nest = w.map.nests[ni];
    let pts: V[] = [nest, ...path, camp].map((p) => [(p.x + 0.5) * T, (p.y + 0.5) * T] as V);
    // 차이킨 다듬기 두 번: 꺾인 곳이 둥근 굽이가 된다(끝점은 그대로)
    for (let it = 0; it < 2; it++) {
      const out: V[] = [pts[0]];
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, ay] = pts[k];
        const [bx, by] = pts[k + 1];
        out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    for (let k = 0; k < pts.length - 1; k++) segs.push([pts[k], pts[k + 1]]);
  });
  // 칸별로 가까운 선분만 모아 둔다
  const buckets: [V, V][][] = Array.from({ length: w.map.width * w.map.height }, () => []);
  for (const sg of segs) {
    const x0 = Math.floor(Math.min(sg[0][0], sg[1][0]) / T) - 1;
    const x1 = Math.floor(Math.max(sg[0][0], sg[1][0]) / T) + 1;
    const y0 = Math.floor(Math.min(sg[0][1], sg[1][1]) / T) - 1;
    const y1 = Math.floor(Math.max(sg[0][1], sg[1][1]) / T) + 1;
    for (let ty = Math.max(0, y0); ty <= Math.min(w.map.height - 1, y1); ty++)
      for (let tx = Math.max(0, x0); tx <= Math.min(w.map.width - 1, x1); tx++) buckets[ty * w.map.width + tx].push(sg);
  }
  const roadDist = new Float32Array(W * H).fill(1e9);
  for (let Y = 0; Y < H; Y++)
    for (let X = 0; X < W; X++) {
      const list = buckets[Math.floor(Y / T) * w.map.width + Math.floor(X / T)];
      let best = 1e9;
      const px = X + 0.5;
      const py = Y + 0.5;
      for (const [[ax, ay], [bx, by]] of list) {
        const dx = bx - ax;
        const dy = by - ay;
        const L = dx * dx + dy * dy || 1;
        const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
        const ex = ax + dx * u - px;
        const ey = ay + dy * u - py;
        const d = ex * ex + ey * ey;
        if (d < best) best = d;
      }
      roadDist[Y * W + X] = Math.sqrt(best);
    }
  const halfAt = (X: number, Y: number) => s(5.1) + (vnoise(X / s(5), Y / s(5), 71) - 0.5) * s(1.8);
  const NO_ROAD: (Terrain | null)[] = ['water', 'lava', 'void', 'tunnel', null];
  const softRoad = (X: number, Y: number): boolean => {
    if (X < 0 || Y < 0 || X >= W || Y >= H) return false;
    const tx = Math.floor(X / T);
    const ty = Math.floor(Y / T);
    const t = terr(tx, ty);
    if (isPathTile(tx, ty) && (t === 'water' || t === 'tunnel')) return road(X, Y);
    if (NO_ROAD.includes(t)) return false;
    return roadDist[Y * W + X] < halfAt(X, Y);
  };

  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const put = (X: number, Y: number, c: RGB) => {
    const i = (Y * W + X) * 4;
    img.data[i] = c[0];
    img.data[i + 1] = c[1];
    img.data[i + 2] = c[2];
    img.data[i + 3] = 255;
  };
  const edgeOf = (edge: RGB, _base: RGB) => edge;
  const cliffH = Math.round(s(7));
  const sideH = Math.round(s(4));

  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const tx = Math.floor(X / T);
      const ty = Math.floor(Y / T);
      const t = terr(tx, ty)!;
      const pt = isPathTile(tx, ty);

      // 1. 땅이 아니면: 위에 땅이 있으면 절벽 면, 아니면 깊은 골짜기
      if (!land(X, Y)) {
        let k = 0;
        for (let d = 1; d <= cliffH; d++)
          if (land(X, Y - d)) {
            k = d;
            break;
          }
        if (k) {
          let c = k <= s(1) ? P.cliffTop : k <= s(5) ? P.cliff : P.cliffDark;
          if (X % Math.round(s(5)) === 0 && k > s(1)) c = P.cliffDark;
          // 고해상도: 절벽 아래쪽을 바둑판 디더로 어둡게
          if (style === 'hires' && k > s(4) && (X + Y) % 2 === 0) c = P.cliffDark;
          put(X, Y, c);
        } else if (skyBands) {
          // 챕터 하늘: 위→아래 그라데이션(띠마다 바둑판 디더로 섞는다)
          const bands = skyBands;
          const f = (Y / H) * (bands.length - 1);
          const i = Math.min(bands.length - 2, Math.floor(f));
          const frac = f - i;
          let sc = (X + Y) % 2 === 0 ? (frac > 0.5 ? bands[i + 1] : bands[i]) : frac > 0.75 ? bands[i + 1] : bands[i];
          if (theme === 'sky') {
            // 구름 위: 아래쪽에 흰 구름 뭉치가 떠 있다
            const u = Math.max(1, Math.round(unit));
            const cx = Math.floor(X / (u * 10));
            const cy = Math.floor(Y / (u * 6));
            const lx = (X / (u * 10)) - cx - 0.5;
            const ly = (Y / (u * 6)) - cy - 0.5;
            if (Y > H * 0.35 && hash(cx, cy, 54) < 0.55 && lx * lx + ly * ly * 1.6 < 0.2) sc = ly < -0.05 ? rgb('#ffffff') : rgb('#ece6f6');
          }
          if (skyDef?.stars) {
            // 별: 드문드문 한 점, 가끔 십자로 반짝이는 큰 별
            const u = Math.max(1, Math.round(unit));
            const cx = Math.floor(X / u);
            const cy = Math.floor(Y / u);
            if (hash(cx, cy, 51) < 0.012) sc = hash(cx, cy, 52) < 0.5 ? rgb('#fff4c8') : rgb('#c8d8ff');
            const bx = Math.floor(cx / 7) * 7 + 3;
            const by = Math.floor(cy / 7) * 7 + 3;
            if (hash(bx, by, 53) < 0.06 && ((cx === bx && Math.abs(cy - by) <= 1) || (cy === by && Math.abs(cx - bx) <= 1))) sc = rgb('#fffbe0');
          }
          put(X, Y, sc);
        } else put(X, Y, (X + Y) % 2 === 0 && hash(X, Y, 1) < 0.5 ? P.voidB : P.voidA);
        continue;
      }

      // 2. 풀밭(테마별 땅) 바탕: 큰 얼룩 + 잔점
      let c: RGB = GR[Math.floor(hash(Math.floor(X / s(8)), Math.floor(Y / s(8)), 2) * 3)];
      const h = hash(X, Y, 3);
      if (h < 0.05) c = P.grassLight;
      else if (h < 0.09) c = P.grassDark;
      if (t === 'grass' && !pt && hash(tx, ty, 4) < 0.55) {
        const gx = tx * T + Math.round(s(3 + Math.floor(hash(tx, ty, 5) * 10)));
        const gy = ty * T + Math.round(s(4 + Math.floor(hash(tx, ty, 6) * 9)));
        const u = Math.max(1, Math.round(unit));
        const near = (ax: number, ay: number) => X >= ax && X < ax + u && Y >= ay && Y < ay + u;
        if (near(gx, gy) || near(gx - u, gy - u) || near(gx + u, gy - u) || near(gx + u, gy - 2 * u)) c = P.tuft;
      }
      if (t === 'flower') {
        for (let k = 0; k < 5; k++) {
          const fx = tx * T + Math.round(s(2 + Math.floor(hash(tx, ty, 20 + k) * 12)));
          const fy = ty * T + Math.round(s(2 + Math.floor(hash(tx, ty, 30 + k) * 12)));
          const u = Math.max(1, Math.round(unit));
          const petal = FL[k % FL.length];
          if (X >= fx && X < fx + u && Y >= fy && Y < fy + u) c = FL[1];
          else if (Math.abs(Math.floor((X - fx) / u)) + Math.abs(Math.floor((Y - fy) / u)) === 1) c = k % FL.length === 1 ? FL[0] : petal;
        }
      }
      if (!hill(X, Y) && (hill(X, Y - 1) || hill(X, Y - Math.round(s(2))))) c = P.hillShadow;
      // 길 가장자리 바깥: 밟혀 눌린 풀(조금 어둡게), 가끔 흙이 튀어 나간 자국
      {
        const d = roadDist[Y * W + X] - halfAt(X, Y);
        if (d >= 0 && d < s(1.2) && t !== 'water' && t !== 'lava') c = hash(X, Y, 72) < 0.25 ? P.roadEdge : P.grassDark;
      }

      // 3. 물·늪·빙판
      if (water(X, Y)) {
        const e1 = Math.max(1, Math.round(unit));
        const edge = !water(X - e1, Y) || !water(X + e1, Y) || !water(X, Y - e1) || !water(X, Y + e1);
        const e2 = e1 * 2;
        const edge2 = !water(X - e2, Y) || !water(X + e2, Y) || !water(X, Y - e2) || !water(X, Y + e2);
        if (edge) c = edgeOf(P.foam, P.water);
        else if (edge2) c = P.waterMid;
        else c = Math.floor(Y / Math.max(1, unit)) % 5 === 0 && (Math.floor(X / Math.max(1, unit)) + Math.floor(Y / Math.max(1, unit)) * 2) % 9 < 3 ? P.waterWave : P.water;
      }
      // 샘물 초원: 물줄기에 연잎과 분홍 꽃이 뜬다
      if (theme === 'meadow' && t === 'water' && !pt && water(X, Y) && hash(tx, ty, 81) < 0.45) {
        const lx = tx * T + s(4 + hash(tx, ty, 82) * 8);
        const ly = ty * T + s(4 + hash(tx, ty, 83) * 8);
        const d = (X - lx) ** 2 + (Y - ly) ** 2;
        if (d < s(2.6) ** 2 && !(X > lx && Math.abs(Y - ly) < s(0.6))) c = d < s(1.4) ** 2 && hash(tx, ty, 84) < 0.5 ? rgb('#ff9ab4') : rgb('#5aa84a');
      }
      if (swampM(X, Y)) {
        const edge = !swampM(X - 1, Y) || !swampM(X + 1, Y) || !swampM(X, Y - 1) || !swampM(X, Y + 1);
        c = edge ? edgeOf(P.swampDark, P.swamp) : hash(X, Y, 13) < 0.08 ? P.swampDark : P.swamp;
        // 연잎
        const lx = tx * T + Math.round(s(9));
        const ly = ty * T + Math.round(s(5));
        if ((X - lx) ** 2 + (Y - ly) ** 2 < s(2.2) ** 2 && hash(tx, ty, 14) < 0.6) c = rgb('#4f8a3a');
      }
      if (iceM(X, Y)) {
        const edge = !iceM(X - 1, Y) || !iceM(X + 1, Y) || !iceM(X, Y - 1) || !iceM(X, Y + 1);
        c = edge ? edgeOf(P.foam, P.ice) : (X - Y + 1000) % Math.round(s(9)) === 0 ? P.iceLight : P.ice;
      }

      if (lavaM(X, Y)) {
        // 용암: 검게 굳은 테두리, 안쪽은 붉게 끓고 밝은 거품이 뜬다
        const e1 = Math.max(1, Math.round(unit));
        const edge = !lavaM(X - e1, Y) || !lavaM(X + e1, Y) || !lavaM(X, Y - e1) || !lavaM(X, Y + e1);
        const edge2 = !lavaM(X - 2 * e1, Y) || !lavaM(X + 2 * e1, Y) || !lavaM(X, Y - 2 * e1) || !lavaM(X, Y + 2 * e1);
        const cx = Math.floor(X / e1);
        const cy = Math.floor(Y / e1);
        c = edge ? rgb('#3a1e1a') : edge2 ? rgb('#a8341e') : hash(Math.floor(cx / 3), Math.floor(cy / 3), 61) < 0.12 ? rgb('#ffd27a') : (cx + cy * 2) % 7 === 0 ? rgb('#ff8a3a') : rgb('#e8572f');
      }

      // 4. 언덕과 바위벽: 윗면 + 아래 비탈
      const raised = (fn: (x: number, y: number) => boolean, top: RGB, light: RGB, edgeC: RGB, side: RGB, sideEdge: RGB) => {
        let k = 0;
        for (let d = 1; d <= sideH; d++)
          if (!fn(X, Y + d)) {
            k = d;
            break;
          }
        const border = !fn(X - 1, Y) || !fn(X + 1, Y) || !fn(X, Y - 1);
        if (k === 1) return edgeOf(edgeC, side);
        if (k >= 2) return X % Math.round(s(4)) === 0 || k === 2 ? sideEdge : side;
        if (border || !fn(X, Y + sideH + 1)) return edgeOf(edgeC, top);
        if (!fn(X, Y - Math.round(s(2))) || !fn(X - Math.round(s(2)), Y) || !fn(X + Math.round(s(2)), Y)) return light;
        return hash(X, Y, 9) < 0.07 ? light : top;
      };
      if (hill(X, Y)) c = raised(hill, P.hillTop, P.hillLight, P.hillEdge, P.hillDirt, P.hillEdgeDirt);
      if (ridge(X, Y)) c = raised(ridge, P.rockTop, P.rockLight, P.rockFaceDark, P.rockFace, P.rockFaceDark);

      // 5. 길·다리·늪길·얼음길·동굴
      if (softRoad(X, Y)) {
        const edge = !softRoad(X - 1, Y) || !softRoad(X + 1, Y) || !softRoad(X, Y - 1) || !softRoad(X, Y + 1);
        if (t === 'water' && pt) {
          const horiz = isPathTile(tx - 1, ty) || isPathTile(tx + 1, ty);
          if (edge) c = P.rail;
          else c = Math.floor((horiz ? X : Y) / Math.max(1, unit)) % 3 === 0 ? P.plankGap : P.plank;
        } else if (t === 'swamp' && pt) c = edge ? edgeOf(P.mudEdge, P.mud) : hash(X, Y, 15) < 0.1 ? P.mudEdge : P.mud;
        else if (t === 'ice' && pt) c = edge ? edgeOf(P.foam, P.ice) : (X + Y) % Math.round(s(7)) === 0 ? P.iceLight : P.ice;
        else if (t === 'tunnel' && pt) {
          // 동굴: 바위 지붕이 길을 덮고, 가운데는 어두운 굴
          const lx = X - tx * T;
          const ly = Y - ty * T;
          const horiz = isPathTile(tx - 1, ty) || isPathTile(tx + 1, ty);
          const across = horiz ? ly : lx;
          c = across < s(4) || across >= T - s(4) ? P.rockFace : across < s(6) ? P.rockFaceDark : P.tunnel;
          if (!horiz && (ly < s(1) || ly >= T - s(1))) c = P.rockFaceDark;
        } else if (t === 'scorch' && pt) {
          // 불탄 길: 검게 그을린 바닥에 불씨가 박혀 있다
          const e1 = Math.max(1, Math.round(unit));
          const r = hash(Math.floor(X / e1), Math.floor(Y / e1), 62);
          c = edge ? rgb('#2a1a16') : r < 0.1 ? rgb('#ff8a3a') : r < 0.16 ? rgb('#ffd27a') : r < 0.5 ? rgb('#3e2c26') : rgb('#4a3630');
        } else if (edge) c = edgeOf(P.roadEdge, P.road);
        else {
          // 흙길: 수레바퀴 자국 두 줄, 큰 얼룩, 자갈. 가장자리로 갈수록 풀이 비집고 들어온다
          const d = roadDist[Y * W + X];
          const half = halfAt(X, Y);
          const u = Math.max(1, Math.round(unit));
          const r = hash(Math.floor(X / u), Math.floor(Y / u), 10);
          const blot = vnoise(X / s(4), Y / s(4), 73);
          c = blot < 0.3 ? P.roadDark : blot > 0.78 ? P.roadLight : P.road;
          if (Math.abs(d - half * 0.42) < s(0.55) && vnoise(X / s(3), Y / s(3), 74) > 0.3) c = P.roadDark;
          if (r < 0.035) c = P.roadLight;
          else if (r < 0.06) c = P.roadEdge;
          if (d > half - s(1.6) && hash(Math.floor(X / u), Math.floor(Y / u), 75) < 0.22) c = P.grassDark;
        }
      }
      put(X, Y, c);
    }
  }
  ctx.putImageData(img, 0, 0);

  // 황혼빛: 해가 오른쪽 위에 있어 그림자가 왼쪽 아래로 길게 눕는다
  if (dusk) {
    ctx.fillStyle = 'rgba(50, 20, 70, 0.32)';
    for (let ty = 0; ty < w.map.height; ty++)
      for (let tx = 0; tx < w.map.width; tx++) {
        const t = terr(tx, ty);
        if (t !== 'tree' && t !== 'rock' && t !== 'camp') continue;
        const bx = tx * T + T / 2;
        const by = ty * T + T - s(2);
        const half = s(t === 'tree' ? 5 : 6);
        const len = s(t === 'tree' ? 16 : 10);
        ctx.beginPath();
        ctx.moveTo(bx - half, by);
        ctx.lineTo(bx + half, by);
        ctx.lineTo(bx + half - len, by + len * 0.45);
        ctx.lineTo(bx - half - len, by + len * 0.45);
        ctx.closePath();
        ctx.fill();
      }
  }

  // 6. 장식 스프라이트(나무·바위·야영지·둥지)를 이 버전 해상도로 얹는다
  const prev = Pix.unit;
  Pix.unit = unit;
  for (let ty = 0; ty < w.map.height; ty++)
    for (let tx = 0; tx < w.map.width; tx++) {
      const t = terr(tx, ty);
      const v = Math.floor(hash(tx, ty, 11) * 3);
      if (t === 'tree') stylize(tree(v, Pc.tree), style).drawTo(ctx, tx * T, ty * T - Math.round(s(3)));
      else if (t === 'rock' && !isRidge(tx, ty)) stylize(rock(v), style).drawTo(ctx, tx * T, ty * T);
      else if (t === 'camp') stylize(tent(), style).drawTo(ctx, tx * T, ty * T);
      else if (t === 'nest') stylize(nest(), style).drawTo(ctx, tx * T, ty * T);
      else if (t === 'crystal') stylize(crystalPatch(), style).drawTo(ctx, tx * T, ty * T);
      else if (t === 'spring') stylize(springPool(), style).drawTo(ctx, tx * T, ty * T);
      else if (t === 'pedestal') stylize(pedestal(), style).drawTo(ctx, tx * T, ty * T);
    }
  Pix.unit = prev;

  // 황혼빛: 땅 전체를 따뜻하게 물들이고, 오른쪽 위를 더 밝게
  if (dusk) {
    const d = ctx.getImageData(0, 0, W, H);
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = (Y * W + X) * 4;
        const light = 0.1 + 0.12 * (X / W) * (1 - Y / H); // 오른쪽 위일수록 해에 가깝다
        d.data[i] += (255 - d.data[i]) * light;
        d.data[i + 1] += (196 - d.data[i + 1]) * light * 0.8;
        d.data[i + 2] += (122 - d.data[i + 2]) * light * 0.6;
      }
    ctx.putImageData(d, 0, 0);
  }
  return cv;
}
