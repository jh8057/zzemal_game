// 그림 텍스처 모음. 병사는 등불지기(inkHero.ts, 28차), 전령은 잉크 고딕(inkSoldier.ts), 적은 그림자 군단(shadowArmy.ts), 여기는 아이콘과 텍스처 목록.
// 외부 에셋 없이 Canvas2D 벡터로 그린다(2026-12-13 그림 방향 8차: 치비 카툰 → 잉크 고딕).
// 화면 한 칸(48px)의 두 배 해상도(96px)로 그리고 장면에서 0.5배로 줄여 또렷하게 보인다.
import { ENEMY_FRAMES, drawShadowEnemy } from './shadowArmy';
import { drawHeroSoldier } from './inkHero';
import { drawInkHerald } from './inkSoldier';
import { CHAPTERS, ENEMIES, SOLDIERS, type EnemyKind, type Soldier } from '../config';

export const TOON_PREFIX = 'tn';
/** 한 칸의 그림 픽셀(화면 48px의 두 배) */
export const TOON_TILE = 96;

const LINE = '#3d2a3e';

// ---------- 색 도구 ----------

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}
/** amt > 0 이면 흰색 쪽, < 0 이면 검정 쪽으로 */
export function tone(h: string, amt: number): string {
  const [r, g, b] = hexRgb(h);
  const t = amt > 0 ? 255 : 0;
  const k = Math.abs(amt);
  return rgbHex(r + (t - r) * k, g + (t - g) * k, b + (t - b) * k);
}
function mix(a: string, b: string, t: number): string {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

// ---------- 그리기 도구 ----------

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number): { cv: HTMLCanvasElement; ctx: Ctx } {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { cv, ctx };
}

/** 위가 밝고 아래가 어두운 세로 그라데이션 */
function vgrad(ctx: Ctx, y0: number, y1: number, c: string, light = 0.28, dark = -0.18): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, tone(c, light));
  g.addColorStop(0.55, c);
  g.addColorStop(1, tone(c, dark));
  return g;
}
/** 왼쪽 위에서 빛을 받는 둥근 그라데이션 */
function rgrad(ctx: Ctx, cx: number, cy: number, r: number, c: string): CanvasGradient {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
  g.addColorStop(0, tone(c, 0.35));
  g.addColorStop(0.6, c);
  g.addColorStop(1, tone(c, -0.22));
  return g;
}

function paint(ctx: Ctx, path: Path2D, fill: string | CanvasGradient, lw = 3, stroke = LINE): void {
  ctx.fillStyle = fill;
  ctx.fill(path);
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke(path);
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  return p;
}


/** 꼭짓점을 둥글게 이은 다각형 */
function soft(pts: [number, number][], r = 6): Path2D {
  const p = new Path2D();
  const n = pts.length;
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  p.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    p.arcTo(cur[0], cur[1], ...mid(cur, next), r);
  }
  p.closePath();
  return p;
}








// ---------- 병사 ----------

/** 병사 그림: 등불지기 영웅(컨셉 방향 28차, inkHero.ts) */
export function drawSoldier(sd: Soldier, lv: number): HTMLCanvasElement {
  return drawHeroSoldier(sd, lv);
}

// ---------- 전령 ----------

/** 챕터 전령: 잉크 고딕(inkSoldier.ts), 달리기 4프레임 */
export function drawHerald(chapterId: number, frame: number): HTMLCanvasElement {
  return drawInkHerald(chapterId, frame);
}

// ---------- 적 ----------

/** 적 그림 크기(그림 픽셀). 반지름이 클수록 크다 */
export function enemySize(kind: EnemyKind): number {
  return Math.round(Math.max(68, ENEMIES[kind].radius * 300));
}

/** 적 그림: 그림자 군단(src/art/shadowArmy.ts, 2026-12-13 그림 방향 A) */
export function drawEnemy(kind: EnemyKind, frame: number): HTMLCanvasElement {
  return drawShadowEnemy(kind, frame, enemySize(kind));
}

function iconCanvas(draw: (ctx: Ctx) => void): HTMLCanvasElement {
  const { cv, ctx } = canvas(24, 24);
  draw(ctx);
  return cv;
}

export const TOON_ICONS: [string, () => HTMLCanvasElement][] = [
  [
    'icon-heart',
    () =>
      iconCanvas((ctx) => {
        const p = new Path2D();
        p.moveTo(12, 21);
        p.bezierCurveTo(2, 14, 1, 6, 7, 4);
        p.bezierCurveTo(10, 3, 12, 6, 12, 7);
        p.bezierCurveTo(12, 6, 14, 3, 17, 4);
        p.bezierCurveTo(23, 6, 22, 14, 12, 21);
        paint(ctx, p, vgrad(ctx, 3, 21, '#ff5a7a', 0.3, -0.15), 2);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fill(ellipse(7.5, 8, 2, 1.5, -0.6));
      }),
  ],
  [
    'icon-coin',
    () =>
      iconCanvas((ctx) => {
        paint(ctx, ellipse(12, 12, 9, 9), rgrad(ctx, 12, 12, 9, '#ffcc3a'), 2);
        ctx.strokeStyle = '#d09020';
        ctx.lineWidth = 1.5;
        ctx.stroke(ellipse(12, 12, 5.5, 5.5));
      }),
  ],
  [
    'icon-skull',
    () =>
      iconCanvas((ctx) => {
        paint(ctx, ellipse(12, 11, 8, 7.5), '#f4eee0', 2);
        ctx.fillStyle = LINE;
        ctx.fill(ellipse(9, 11, 2, 2.4));
        ctx.fill(ellipse(15, 11, 2, 2.4));
      }),
  ],
  [
    'icon-flag',
    () =>
      iconCanvas((ctx) => {
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(6, 22);
        ctx.lineTo(6, 3);
        ctx.stroke();
        paint(ctx, soft([[6, 3], [20, 6], [17, 10], [20, 14], [6, 14]], 1.5), '#e8506a', 2);
      }),
  ],
  [
    'icon-lock',
    () =>
      iconCanvas((ctx) => {
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(12, 10, 5, Math.PI, 0);
        ctx.stroke();
        paint(ctx, soft([[5, 10], [19, 10], [19, 21], [5, 21]], 3), '#ffcc3a', 2);
      }),
  ],
];

// ---------- 모든 텍스처 ----------

/** 병사(병사마다 4단계)·병과 대표(첫 병사)·적(8프레임)·전령 텍스처: [이름, 캔버스] */
export function buildToonSprites(): [string, HTMLCanvasElement][] {
  const out: [string, HTMLCanvasElement][] = [];
  const P = TOON_PREFIX;
  for (const sd of SOLDIERS) {
    for (const lv of [1, 2, 3, 4]) {
      const key = `${P}-s-${sd.id}-${lv}`;
      out.push([key, drawSoldier(sd, lv)], [`${key}-blink`, drawHeroSoldier(sd, lv, true)]);
    }
  }
  const classes = [...new Set(SOLDIERS.map((s) => s.cls))];
  for (const cls of classes) {
    const first = SOLDIERS.find((s) => s.cls === cls)!;
    for (const lv of [1, 2, 3, 4]) out.push([`${P}-${cls}-${lv}`, drawSoldier(first, lv)]);
  }
  for (const kind of Object.keys(ENEMIES) as EnemyKind[]) for (let f = 0; f < ENEMY_FRAMES; f++) out.push([`${P}-${kind}-${f}`, drawEnemy(kind, f)]);
  for (const ch of CHAPTERS) for (const f of [0, 1, 2, 3]) out.push([`${P}-herald-${ch.id}-${f}`, drawHerald(ch.id, f)]);
  return out;
}

export { mix as mixColor };
