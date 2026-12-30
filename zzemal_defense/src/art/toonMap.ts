// 치비 카툰 맵 한 장(2026-12-13 도트 폐기). 칸 지형을 둥근 영역으로 이어 칠하고 장식을 얹는다.
// 한 칸 96px로 그려 장면에서 0.5배로 줄인다. 색은 픽셀 맵과 같은 테마 색(mapPalette)을 쓴다.
import type { Terrain } from '../logic/grid';
import type { World } from '../logic/world';
import { mapPalette, skyBands, type MapPalette } from '../pixel/mapArt';
import { TOON_TILE, tone } from './toon';
import { drawChapterLandmark } from './chapterScenery';

const T = TOON_TILE;
const LINE = '#120c0a';

type Ctx = CanvasRenderingContext2D;

/** 칸마다 같은 값을 주는 의사 난수(0~1) */
function rnd(x: number, y: number, s = 0): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

function ell(cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  return p;
}

function fillStroke(ctx: Ctx, p: Path2D, fill: string | CanvasGradient, lw = 4, stroke = LINE): void {
  ctx.fillStyle = fill;
  ctx.fill(p);
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke(p);
  }
}

export function renderToonMap(w: World, theme = 'forest'): HTMLCanvasElement {
  const P: MapPalette = mapPalette(theme);
  const W = w.map.width;
  const H = w.map.height;
  const cv = document.createElement('canvas');
  cv.width = W * T;
  cv.height = H * T;
  const ctx = cv.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const terr = (x: number, y: number): Terrain | null => (x < 0 || y < 0 || x >= W || y >= H ? null : w.map.terrain[y][x]);
  const path = (x: number, y: number) => terr(x, y) !== null && w.isPath({ x, y });

  /**
   * 조건을 만족하는 칸들을 하나로 이어 칠한다. 바깥으로 튀어나온 모서리만 반지름 r로 둥글게.
   * grow만큼 넓혀 그리면(테두리용) 이웃 칸과 겹쳐 이어진다. 맵 밖은 같은 영역으로 본다(outside).
   */
  const region = (pred: (x: number, y: number) => boolean, r: number, grow = 0, outside = true): Path2D => {
    const p = new Path2D();
    const ok = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? outside : pred(x, y));
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!pred(x, y)) continue;
        const up = ok(x, y - 1);
        const dn = ok(x, y + 1);
        const lf = ok(x - 1, y);
        const rt = ok(x + 1, y);
        const radii = [!up && !lf ? r : 0, !up && !rt ? r : 0, !dn && !rt ? r : 0, !dn && !lf ? r : 0];
        p.roundRect(x * T - grow, y * T - grow, T + grow * 2, T + grow * 2, radii);
      }
    return p;
  };

  const sky = skyBands(theme);
  // 하늘(맵 밖 절벽 아래)
  const sg = ctx.createLinearGradient(0, 0, 0, H * T);
  sky.forEach((c, i) => sg.addColorStop(i / (sky.length - 1), c));
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W * T, H * T);
  // 하늘 구름 몇 개
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let k = 0; k < 7; k++) {
    const x = rnd(k, 1) * W * T;
    const y = rnd(k, 2) * H * T;
    for (let j = 0; j < 3; j++) ctx.fill(ell(x + j * 34, y + (j === 1 ? -14 : 0), 40, 22));
  }

  const land = (x: number, y: number) => terr(x, y) !== 'void';
  // 절벽 면: 땅 아래로 내려오는 흙 벽(깊이감)
  ctx.save();
  ctx.translate(0, 26);
  ctx.fillStyle = tone(P.cliff, -0.1);
  ctx.fill(region(land, 30, 0, true));
  ctx.restore();
  ctx.save();
  ctx.translate(0, 14);
  ctx.fillStyle = P.cliff;
  ctx.fill(region(land, 30, 0, true));
  ctx.restore();
  // 땅
  // 테두리는 한 겹 넓힌 진한 영역을 먼저 깔아 만든다(칸마다 선을 그으면 격자가 보인다)
  fillStroke(ctx, region(land, 32, 4), tone(P.grass[0], -0.35), 0);
  const lg = ctx.createLinearGradient(0, 0, 0, H * T);
  lg.addColorStop(0, tone(P.grass[0], 0.12));
  lg.addColorStop(1, tone(P.grass[0], -0.08));
  ctx.fillStyle = lg;
  ctx.fill(region(land, 30, 0.5));

  // 칸을 따라 찍지 않는 넓은 얼룩. 영역을 잘라서 길과 물 위에 풀 무늬가 새지 않는다.
  const stains = (area: Path2D, light: string, dark: string, salt: number) => {
    ctx.save(); ctx.clip(area);
    const count = Math.ceil(W * H / 5);
    for (let i = 0; i < count; i++) {
      const x = rnd(i, salt) * W * T;
      const y = rnd(i, salt + 1) * H * T;
      const r = T * (0.65 + rnd(i, salt + 2) * 1.3);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, (i % 2 ? light : dark) + '55');
      g.addColorStop(1, (i % 2 ? light : dark) + '00');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      // 흐릿한 큰 음영 안에 윤곽이 제각각인 조용한 색 면을 하나 더 둔다.
      const p = new Path2D();
      for (let j = 0; j < 9; j++) {
        const a = j * Math.PI * 2 / 9;
        const q = r * (0.28 + rnd(i, j + salt, 8) * 0.24);
        const px = x + Math.cos(a) * q;
        const py = y + Math.sin(a) * q * 0.55;
        if (j === 0) p.moveTo(px, py); else p.lineTo(px, py);
      }
      p.closePath();
      ctx.fillStyle = (i % 2 ? light : dark) + '22';
      ctx.fill(p);
    }
    ctx.restore();
  };
  stains(region((x, y) => land(x, y) && !path(x, y), 24, 0, false), P.grassLight, P.grassDark, 101);

  // 물·늪·빙판·용암(길이 아닌 칸)
  const liquid = (kind: Terrain, base: string, light: string) => {
    const pred = (x: number, y: number) => terr(x, y) === kind && !path(x, y);
    if (!w.map.terrain.some((row) => row.includes(kind))) return;
    fillStroke(ctx, region(pred, 34, 3, false), tone(base, -0.35), 0);
    const g = ctx.createLinearGradient(0, 0, 0, H * T);
    g.addColorStop(0, tone(base, 0.1));
    g.addColorStop(1, tone(base, -0.1));
    fillStroke(ctx, region(pred, 34, 0.5, false), g, 0);
    ctx.strokeStyle = light;
    ctx.lineWidth = 4;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!pred(x, y)) continue;
        for (let k = 0; k < 2; k++) {
          const wx = x * T + 16 + rnd(x, y, 11 + k) * (T - 40);
          const wy = y * T + 22 + k * 36 + rnd(x, y, 13 + k) * 10;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 8, wy - 7, wx + 16, wy);
          ctx.quadraticCurveTo(wx + 24, wy + 7, wx + 32, wy);
          ctx.stroke();
        }
      }
  };
  liquid('water', P.water, P.waterWave);
  liquid('swamp', P.swamp, tone(P.swamp, 0.3));
  liquid('ice', P.ice, P.iceLight);
  liquid('lava', '#e8582a', '#ffd04a');

  // 언덕: 한 단 솟은 둥근 판
  const hill = (x: number, y: number) => terr(x, y) === 'hill';
  if (w.map.terrain.some((row) => row.includes('hill'))) {
    ctx.save();
    ctx.translate(0, 12);
    ctx.fillStyle = P.hillDirt;
    ctx.fill(region(hill, 28, 0, false));
    ctx.restore();
    fillStroke(ctx, region(hill, 30, 3, false), P.hillEdge, 0);
    fillStroke(ctx, region(hill, 28, 0.5, false), P.hillTop, 0);
    stains(region(hill, 28, 0, false), P.hillLight, P.hillTop, 115);
  }

  // 넓은 중간 띠와 불규칙한 흙 결. 줄마다 같은 타원을 반복하지 않는다.
  fillStroke(ctx, region(path, 32, 10, false), tone(P.roadEdge, 0.18), 0);
  fillStroke(ctx, region(path, 30, 5, false), P.roadEdge, 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!path(x,y) || terr(x,y) !== 'grass') continue;
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      if (path(x+dx,y+dy) || terr(x+dx,y+dy) !== 'grass') continue;
      const px = (x+0.5+dx*0.5)*T;
      const py = (y+0.5+dy*0.5)*T;
      for (let k = 0; k < 3; k++) {
        const v = (rnd(x,y,k+145)-0.5)*T*0.75;
        const r = 5 + rnd(x,y,k+149)*12;
        ctx.fillStyle = tone(P.roadEdge,0.15) + '88';
        ctx.fill(ell(px-dy*v, py+dx*v, dx ? r*0.55 : r, dy ? r*0.55 : r));
      }
    }
  }
  const road = region(path, 28, 0.5, false);
  fillStroke(ctx, road, P.road, 0);
  stains(road, P.roadLight, P.roadDark, 121);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!path(x, y)) continue;
      const t = terr(x, y)!;
      const X = x * T;
      const Y = y * T;
      if (t === 'water') {
        // 다리 널빤지
        ctx.fillStyle = P.plank;
        ctx.fillRect(X - 2, Y + 6, T + 4, T - 12);
        ctx.strokeStyle = P.plankGap;
        ctx.lineWidth = 3;
        const vertical = path(x, y - 1) || path(x, y + 1);
        for (let k = 1; k < 5; k++) {
          ctx.beginPath();
          if (vertical) {
            ctx.moveTo(X + 6, Y + (k * T) / 5);
            ctx.lineTo(X + T - 6, Y + (k * T) / 5);
          } else {
            ctx.moveTo(X + (k * T) / 5, Y + 8);
            ctx.lineTo(X + (k * T) / 5, Y + T - 8);
          }
          ctx.stroke();
        }
        ctx.fillStyle = P.rail;
        if (vertical) {
          ctx.fillRect(X + 2, Y, 6, T);
          ctx.fillRect(X + T - 8, Y, 6, T);
        } else {
          ctx.fillRect(X, Y + 4, T, 6);
          ctx.fillRect(X, Y + T - 10, T, 6);
        }
        continue;
      }

    }

  // 다리, 진지·둥지, 특수 칸은 원래 모양을 그대로 둔다. 늪길과 얼음길은 서로 다른 연속 면.
  for (const [kind, color, shade] of [['swamp', P.mud, P.swamp], ['ice', P.ice, P.iceLight], ['scorch', '#744839', '#c57b50']] as const) {
    const mask = region((x, y) => path(x, y) && terr(x, y) === kind, 24, 0, false);
    fillStroke(ctx, mask, color, 0);
    stains(mask, shade, tone(color, -0.2), kind === 'swamp' ? 133 : kind === 'ice' ? 134 : 135);
  }

  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (path(x,y) && terr(x,y) === 'scorch') {
      ctx.fillStyle = '#ff9a4e88';
      for (let k = 0; k < 2; k++) ctx.fill(ell(x*T + 15 + rnd(x,y,k)*66, y*T + 15 + rnd(x,y,k+5)*66, 3, 2));
    }

  // 바위 벽은 한 덩어리로 읽히게 깔고, 위의 돌 크기는 서로 다르게 한다.
  const rocks = region((x, y) => terr(x, y) === 'rock', 26, 0, false);
  fillStroke(ctx, rocks, tone(P.rockFace, -0.09), 0);

  // 칸 장식(나중에 그린 것이 위: 위쪽 줄부터)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = terr(x, y);
      const X = x * T;
      const Y = y * T;
      const cx = X + T / 2;
      const cy = Y + T / 2;
      if (t === 'tunnel' && path(x, y)) {
        // 동굴: 길을 덮는 바위 지붕
        fillStroke(ctx, (() => {
          const p = new Path2D();
          p.roundRect(X - 4, Y - 6, T + 8, T + 4, 26);
          return p;
        })(), '#7a6a5a', 4);
        ctx.fillStyle = '#2a1e24';
        ctx.fill(ell(cx, cy + 14, 30, 22));
        ctx.fillStyle = '#9a8a76';
        ctx.fill(ell(cx - 18, Y + 18, 12, 7));
      } else if (t === 'flower') {
        for (let k = 0; k < 4; k++) {
          const fx = X + 14 + rnd(x, y, 40 + k) * (T - 28);
          const fy = Y + 16 + rnd(x, y, 50 + k) * (T - 30);
          const c = P.flowers[k % P.flowers.length];
          for (let a = 0; a < 5; a++) {
            ctx.fillStyle = c;
            ctx.fill(ell(fx + Math.cos((a * Math.PI * 2) / 5) * 5, fy + Math.sin((a * Math.PI * 2) / 5) * 5, 4, 4));
          }
          ctx.fillStyle = '#ffd84a';
          ctx.fill(ell(fx, fy, 3, 3));
        }
      } else if (t === 'crystal') {
        for (const [dx, h, c] of [[-18, 44, '#c89aff'], [4, 58, '#a87af0'], [22, 38, '#e0c8ff']] as const) {
          const p = new Path2D();
          p.moveTo(cx + dx - 10, cy + 30);
          p.lineTo(cx + dx - 8, cy + 30 - h * 0.7);
          p.lineTo(cx + dx, cy + 30 - h);
          p.lineTo(cx + dx + 8, cy + 30 - h * 0.7);
          p.lineTo(cx + dx + 10, cy + 30);
          p.closePath();
          fillStroke(ctx, p, c, 3);
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.fillRect(cx + dx - 4, cy + 30 - h * 0.8, 3, h * 0.5);
        }
      } else if (t === 'spring') {
        fillStroke(ctx, ell(cx, cy + 8, 38, 26), '#bfb6a6', 4);
        const g = ctx.createRadialGradient(cx - 8, cy, 4, cx, cy + 8, 32);
        g.addColorStop(0, '#d8f6ff');
        g.addColorStop(1, '#4aa8e0');
        fillStroke(ctx, ell(cx, cy + 6, 30, 19), g, 0);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke(ell(cx, cy + 6, 16, 9));
      } else if (t === 'pedestal') {
        fillStroke(ctx, ell(cx, cy + 16, 38, 16), '#8a8498', 4);
        fillStroke(ctx, ell(cx, cy + 8, 38, 16), '#d8d2e2', 4);
        ctx.strokeStyle = '#e8b33a';
        ctx.lineWidth = 3;
        ctx.stroke(ell(cx, cy + 8, 26, 10));
      } else if (t === 'rock') {
        const r = 24 + rnd(x, y, 60) * 15;
        ctx.fillStyle = 'rgba(40,20,50,0.25)';
        ctx.fill(ell(cx + 4, cy + 26, r, 10));
        const p = new Path2D();
        p.moveTo(cx - r, cy + 24);
        p.bezierCurveTo(cx - r - 4, cy - 10, cx - 6, cy - r, cx + 10, cy - r + 6);
        p.bezierCurveTo(cx + r + 6, cy - 6, cx + r, cy + 24, cx + r - 4, cy + 26);
        p.closePath();
        const g = ctx.createLinearGradient(0, cy - r, 0, cy + 26);
        g.addColorStop(0, tone(P.rockFace, 0.32));
        g.addColorStop(1, P.rockFace);
        fillStroke(ctx, p, g, 2.5, tone(P.rockFace, -0.32));
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fill(ell(cx - 6, cy - r * 0.5, 9, 5, -0.4));
      }
    }

  // 나무는 위쪽 줄부터 그려 아래 나무가 앞에 온다
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (terr(x, y) === 'tree') drawTree(ctx, x * T + T / 2 + (rnd(x, y, 70) - 0.5) * 16, y * T + T * 0.86, String(P.tree), rnd(x, y, 71));

  // 둥지: 어두운 굴 입구와 빛나는 눈. 넓은 길의 입구(S 여러 칸)는 입구 칸을 모두 덮는 큰 굴 하나로 그린다
  for (const gate of w.map.gates) {
    const xs = gate.map((g) => g.x);
    const ys = gate.map((g) => g.y);
    const x0 = Math.min(...xs) * T;
    const x1 = (Math.max(...xs) + 1) * T;
    const y0 = Math.min(...ys) * T;
    const y1 = (Math.max(...ys) + 1) * T;
    // 돌로 두른 굴 입구(입구 칸 묶음을 감싸는 둥근 틀)와 그 안의 어둠
    const frame = new Path2D();
    frame.roundRect(x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12, 22);
    fillStroke(ctx, frame, '#7a6474', 4);
    const dark = new Path2D();
    dark.roundRect(x0 + 5, y0 + 5, x1 - x0 - 10, y1 - y0 - 10, 16);
    ctx.fillStyle = '#24162a';
    ctx.fill(dark);
    ctx.fillStyle = '#ff6a8a';
    for (const g of gate) for (const s of [-1, 1]) ctx.fill(ell(g.x * T + T / 2 + s * 9, g.y * T + T / 2 + 6, 4, 5));
  }

  // 진지(지킬 곳): 성벽 문과 깃발
  {
    // 넓은 길 끝의 진지는 여러 칸이다: 진지 칸마다 성벽 토막을 잇고, 대표 칸에 성문과 깃발을 세운다
    for (const t of w.map.camps) {
      const tx = t.x * T;
      const ty = t.y * T;
      const seg = new Path2D();
      seg.roundRect(tx + 6, ty + 2, T - 12, T - 4, 6);
      const sg = ctx.createLinearGradient(0, ty, 0, ty + T);
      sg.addColorStop(0, '#d8d0e4');
      sg.addColorStop(1, '#9890ac');
      fillStroke(ctx, seg, sg, 3);
    }
    const c = w.map.camp;
    const cx = c.x * T + T / 2;
    const cy = c.y * T + T / 2;
    ctx.fillStyle = 'rgba(40,20,50,0.25)';
    ctx.fill(ell(cx + 4, cy + 40, 50, 12));
    const wall = new Path2D();
    wall.roundRect(cx - 44, cy - 20, 88, 60, 10);
    const g = ctx.createLinearGradient(0, cy - 20, 0, cy + 40);
    g.addColorStop(0, '#e8e0f0');
    g.addColorStop(1, '#a8a0bc');
    fillStroke(ctx, wall, g, 4);
    for (let k = 0; k < 4; k++) fillStroke(ctx, (() => {
      const p = new Path2D();
      p.roundRect(cx - 44 + k * 24, cy - 34, 16, 18, 4);
      return p;
    })(), '#d8d0e4', 4);
    const gate = new Path2D();
    gate.moveTo(cx - 16, cy + 40);
    gate.lineTo(cx - 16, cy + 8);
    gate.arc(cx, cy + 8, 16, Math.PI, 0);
    gate.lineTo(cx + 16, cy + 40);
    gate.closePath();
    fillStroke(ctx, gate, '#8a5a3a', 4);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 34);
    ctx.lineTo(cx, cy - 74);
    ctx.stroke();
    const flag = new Path2D();
    flag.moveTo(cx, cy - 74);
    flag.quadraticCurveTo(cx + 22, cy - 78, cx + 40, cy - 70);
    flag.lineTo(cx + 34, cy - 60);
    flag.lineTo(cx + 40, cy - 50);
    flag.quadraticCurveTo(cx + 22, cy - 56, cx, cy - 52);
    flag.closePath();
    fillStroke(ctx, flag, '#e8506a', 3);
  }

  drawChapterLandmark(ctx, w);
  inkWash(ctx, W * T, H * T);
  return cv;
}

/** 둥근 동화풍 나무. 테마마다 잎 색과 모양이 다르다 */
function drawTree(ctx: Ctx, cx: number, by: number, theme: string, r0: number): void {
  const LEAF: Record<string, [string, string]> = {
    forest: ['#4caf50', '#7ed36a'],
    swamp: ['#5a8a3a', '#86b05a'],
    snow: ['#d8e6f4', '#ffffff'],
    autumn: ['#f08a3c', '#ffc04a'],
    night: ['#4a5aa0', '#7a8ad0'],
    meadow: ['#6cc95a', '#ffc0d8'],
    sea: ['#3aa070', '#6ad0a0'],
    ruins: ['#6a8a5a', '#98b880'],
    volcano: ['#6a4a42', '#9a6a52'],
    sky: ['#ffffff', '#fff0c8'],
  };
  const [leaf, light] = LEAF[theme] ?? LEAF.forest;
  const s = 0.9 + r0 * 0.25;
  ctx.fillStyle = 'rgba(40,20,50,0.25)';
  ctx.fill(ell(cx + 6, by, 34 * s, 10 * s));
  // 줄기
  const trunk = new Path2D();
  trunk.roundRect(cx - 8 * s, by - 40 * s, 16 * s, 40 * s, 5);
  fillStroke(ctx, trunk, theme === 'sky' ? '#e8d8b8' : '#9a6a42', 4);
  // 잎 덩어리 셋
  const blobs: [number, number, number][] = [
    [cx - 18 * s, by - 52 * s, 24 * s],
    [cx + 18 * s, by - 54 * s, 24 * s],
    [cx, by - 76 * s, 30 * s],
  ];
  const outline = new Path2D();
  for (const [x, y, r] of blobs) outline.addPath(ell(x, y, r + 3, r + 3));
  ctx.fillStyle = LINE;
  ctx.fill(outline);
  for (const [x, y, r] of blobs) {
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, tone(leaf, 0.3));
    g.addColorStop(1, tone(leaf, -0.15));
    ctx.fillStyle = g;
    ctx.fill(ell(x, y, r, r));
  }
  ctx.fillStyle = `${light}cc`;
  ctx.fill(ell(cx - 8 * s, by - 86 * s, 10 * s, 6 * s, -0.5));
  if (theme === 'meadow' || theme === 'forest') {
    ctx.fillStyle = theme === 'meadow' ? '#ff8fb8' : '#e84a4a';
    for (const [dx, dy] of [[-20, -48], [16, -62], [4, -84]]) ctx.fill(ell(cx + dx * s, by + dy * s, 4, 4));
  }
}

/** 잉크 고딕 마감: 약한 채도 정리, 넓은 얼룩, 가장자리 음영.
 *  챕터의 색과 밝기를 유지한다(10챕터 테마 공통) */
function inkWash(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  // 바닥은 조용하게, 색은 살리고 큰 음영만 둔다. 바닥에 빗금을 긋지 않는다.
  ctx.globalCompositeOperation = 'saturation';
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 1;
  // 먹 얼룩
  for (let i = 0; i < 40; i++) {
    const x = rnd(i, 91) * w;
    const y = rnd(i, 92) * h;
    const r = 30 + rnd(i, 93) * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(30,18,10,0.035)');
    g.addColorStop(1, 'rgba(30,18,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 가장자리 어둡게
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(10,6,4,0.12)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
