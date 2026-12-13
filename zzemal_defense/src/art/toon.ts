// 치비 카툰 그림(2026-12-13 사용자 피드백: 도트를 버리고 캐릭터·적을 최대한 예쁘게).
// 외부 에셋 없이 Canvas2D 벡터로 그린다. 2~3등신, 큰 눈, 부드러운 진갈색 외곽선, 그라데이션 음영.
// 화면 한 칸(48px)의 두 배 해상도(96px)로 그리고 장면에서 0.5배로 줄여 또렷하게 보인다.
import { CHAPTERS, ENEMIES, SOLDIERS, type EnemyKind, type Soldier, type TowerKind } from '../config';

export const TOON_PREFIX = 'tn';
/** 한 칸의 그림 픽셀(화면 48px의 두 배) */
export const TOON_TILE = 96;

const LINE = '#3d2a3e';
const SKIN = '#ffdcc4';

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
const numHex = (n: number) => '#' + n.toString(16).padStart(6, '0');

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

function poly(pts: [number, number][]): Path2D {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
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

function shadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, a = 0.22): void {
  ctx.fillStyle = `rgba(40, 20, 50, ${a})`;
  ctx.fill(ellipse(cx, cy, rx, ry));
}

/** 반짝이는 큰 눈 한 쌍 */
function eyes(ctx: Ctx, cx: number, cy: number, gap: number, r: number, opt: { color?: string; brow?: 'angry' | 'none'; glow?: string; closed?: boolean } = {}): void {
  for (const s of [-1, 1]) {
    const x = cx + s * gap;
    if (opt.closed) {
      ctx.strokeStyle = LINE;
      ctx.lineWidth = r * 0.45;
      ctx.beginPath();
      ctx.arc(x, cy, r * 0.8, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      continue;
    }
    if (opt.glow) {
      const g = ctx.createRadialGradient(x, cy, 0, x, cy, r * 2.2);
      g.addColorStop(0, opt.glow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fill(ellipse(x, cy, r * 2.2, r * 2.2));
    }
    ctx.fillStyle = opt.color ?? '#2b1b30';
    ctx.fill(ellipse(x, cy, r, r * 1.25));
    // 눈동자 아래 색 반사
    ctx.fillStyle = opt.glow ? '#fff6c8' : 'rgba(120, 160, 255, 0.55)';
    ctx.fill(ellipse(x, cy + r * 0.55, r * 0.6, r * 0.35));
    ctx.fillStyle = '#ffffff';
    ctx.fill(ellipse(x - r * 0.35, cy - r * 0.45, r * 0.42, r * 0.42));
    ctx.fill(ellipse(x + r * 0.35, cy + r * 0.2, r * 0.18, r * 0.18));
    if (opt.brow === 'angry') {
      ctx.strokeStyle = LINE;
      ctx.lineWidth = r * 0.5;
      ctx.beginPath();
      ctx.moveTo(x - s * r * 1.1, cy - r * 1.9);
      ctx.lineTo(x + s * r * 0.9, cy - r * 1.45);
      ctx.stroke();
    }
  }
}

function blush(ctx: Ctx, cx: number, cy: number, gap: number, r: number, a = 0.45): void {
  ctx.fillStyle = `rgba(255, 110, 130, ${a})`;
  for (const s of [-1, 1]) ctx.fill(ellipse(cx + s * gap, cy, r, r * 0.6));
}

function mouth(ctx: Ctx, cx: number, cy: number, w: number, kind: 'smile' | 'o' | 'grin' | 'frown' = 'smile'): void {
  ctx.strokeStyle = LINE;
  ctx.lineWidth = Math.max(1.5, w * 0.28);
  ctx.beginPath();
  if (kind === 'o') {
    ctx.fillStyle = '#7a2a3a';
    ctx.fill(ellipse(cx, cy, w * 0.45, w * 0.55));
    return;
  }
  if (kind === 'frown') ctx.arc(cx, cy + w * 0.6, w * 0.6, Math.PI * 1.2, Math.PI * 1.8);
  else ctx.arc(cx, cy - w * 0.25, w * 0.6, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
  if (kind === 'grin') {
    ctx.fillStyle = '#ffffff';
    ctx.fill(poly([[cx - w * 0.3, cy + w * 0.12], [cx - w * 0.15, cy + w * 0.12], [cx - w * 0.22, cy + w * 0.4]]));
    ctx.fill(poly([[cx + w * 0.3, cy + w * 0.12], [cx + w * 0.15, cy + w * 0.12], [cx + w * 0.22, cy + w * 0.4]]));
  }
}

function crown(ctx: Ctx, cx: number, cy: number, w: number): void {
  const h = w * 0.55;
  const p = poly([
    [cx - w / 2, cy],
    [cx - w / 2, cy - h * 0.7],
    [cx - w / 4, cy - h * 0.35],
    [cx, cy - h],
    [cx + w / 4, cy - h * 0.35],
    [cx + w / 2, cy - h * 0.7],
    [cx + w / 2, cy],
  ]);
  paint(ctx, p, vgrad(ctx, cy - h, cy, '#ffcf3a', 0.4, -0.25), Math.max(2, w * 0.08));
  ctx.fillStyle = '#e8506a';
  ctx.fill(ellipse(cx, cy - h * 0.3, w * 0.09, w * 0.09));
}

function star(ctx: Ctx, cx: number, cy: number, r: number, fill: string, lw = 2): void {
  const pts: [number, number][] = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  paint(ctx, poly(pts), fill, lw);
}

function sparkle(ctx: Ctx, cx: number, cy: number, r: number, color = '#ffffff'): void {
  ctx.fillStyle = color;
  ctx.fill(poly([[cx, cy - r], [cx + r * 0.22, cy - r * 0.22], [cx + r, cy], [cx + r * 0.22, cy + r * 0.22], [cx, cy + r], [cx - r * 0.22, cy + r * 0.22], [cx - r, cy], [cx - r * 0.22, cy - r * 0.22]]));
}

// ---------- 병사 ----------

export const SOLDIER_W = 112;
export const SOLDIER_H = 136;

/** 병사가 서는 받침: 1단계 나무 방패 고리, 2단계 돌, 3단계 돌+금테, 영웅 금빛 */
function platform(ctx: Ctx, lv: number): void {
  const cx = 56;
  const cy = 122;
  shadow(ctx, cx, cy + 4, 40, 10, 0.25);
  const top = lv >= 4 ? '#ffd65a' : lv >= 2 ? '#b8b2c8' : '#c08a52';
  paint(ctx, ellipse(cx, cy + 3, 36, 11), tone(top, -0.35), 3);
  paint(ctx, ellipse(cx, cy, 36, 11), vgrad(ctx, cy - 11, cy + 11, top, 0.3, -0.1), 3);
  if (lv === 1) {
    // 나무 판자 결
    ctx.strokeStyle = tone(top, -0.3);
    ctx.lineWidth = 2;
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy - 9);
      ctx.lineTo(cx + dx + 2, cy + 9);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = lv >= 3 ? '#e8b33a' : tone(top, -0.25);
    ctx.lineWidth = lv >= 3 ? 3 : 2;
    ctx.stroke(ellipse(cx, cy, 28, 7.5));
  }
}

interface Pose {
  skin: string;
  hair: string;
  cloth: string;
  accent: string;
  lv: number;
}

/** 몸통·다리·머리·얼굴(병과 장비는 따로) */
function chibiBody(ctx: Ctx, P: Pose, opt: { bodyY?: number; armL?: [number, number]; armR?: [number, number] } = {}): void {
  const cx = 56;
  const by = opt.bodyY ?? 0;
  // 다리(장화)
  for (const s of [-1, 1]) paint(ctx, soft([[cx + s * 4 - 6, 98 + by], [cx + s * 4 + 6, 98 + by], [cx + s * 5 + 7, 118], [cx + s * 5 - 7, 118]], 4), vgrad(ctx, 98, 118, '#5a4038'), 3);
  // 몸통(아래로 퍼지는 튜닉)
  const body = soft([[cx - 13, 78 + by], [cx + 13, 78 + by], [cx + 19, 108 + by], [cx - 19, 108 + by]], 7);
  paint(ctx, body, vgrad(ctx, 78, 108, P.cloth), 3);
  // 허리띠
  ctx.fillStyle = tone(P.accent, -0.1);
  ctx.fillRect(cx - 16, 94 + by, 32, 4);
  ctx.fillStyle = '#ffe08a';
  ctx.fillRect(cx - 3, 93 + by, 6, 6);
  // 옷깃
  paint(ctx, poly([[cx - 8, 78 + by], [cx, 87 + by], [cx + 8, 78 + by]]), tone(P.cloth, 0.35), 2);
  // 팔(손)
  const aL = opt.armL ?? [cx - 19, 92];
  const aR = opt.armR ?? [cx + 19, 92];
  for (const [x, y] of [aL, aR]) {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x > cx ? cx + 11 : cx - 11, 82 + by);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.strokeStyle = tone(P.cloth, 0.1);
    ctx.lineWidth = 5;
    ctx.stroke();
    paint(ctx, ellipse(x, y, 5, 5), P.skin, 2.5);
  }
}

function chibiHead(ctx: Ctx, P: Pose, mood: 'smile' | 'grin' | 'o' = 'smile'): void {
  const cx = 56;
  const cy = 54;
  // 뒷머리
  paint(ctx, ellipse(cx, cy + 4, 30, 28), vgrad(ctx, cy - 24, cy + 32, P.hair, 0.15, -0.3), 3);
  // 얼굴
  paint(ctx, ellipse(cx, cy + 3, 26, 24), rgrad(ctx, cx, cy + 3, 26, P.skin), 3);
  // 앞머리(물결)
  const bang = new Path2D();
  bang.moveTo(cx - 28, cy + 2);
  bang.bezierCurveTo(cx - 30, cy - 30, cx + 30, cy - 30, cx + 28, cy + 2);
  bang.quadraticCurveTo(cx + 22, cy - 6, cx + 14, cy - 4);
  bang.quadraticCurveTo(cx + 8, cy - 12, cx, cy - 6);
  bang.quadraticCurveTo(cx - 8, cy - 12, cx - 14, cy - 4);
  bang.quadraticCurveTo(cx - 22, cy - 6, cx - 28, cy + 2);
  paint(ctx, bang, vgrad(ctx, cy - 28, cy, P.hair, 0.25, -0.1), 3);
  // 머리 윤기
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 12, 14, Math.PI * 1.15, Math.PI * 1.45);
  ctx.stroke();
  eyes(ctx, cx, cy + 8, 10, 4.2);
  blush(ctx, cx, cy + 17, 17, 5);
  mouth(ctx, cx, cy + 18, 5, mood);
}

// 병과별 장비 ---------------------------------------------------------

function pointyHat(ctx: Ctx, color: string, trim: string, tipX = 66, tipY = 2, brim = 40): void {
  const cx = 56;
  paint(ctx, ellipse(cx, 36, brim, 9), vgrad(ctx, 27, 45, color, 0.2, -0.25), 3);
  const cone = new Path2D();
  cone.moveTo(cx - 22, 36);
  cone.quadraticCurveTo(cx - 8, 14, tipX, tipY);
  cone.quadraticCurveTo(cx + 10, 18, cx + 22, 36);
  cone.closePath();
  paint(ctx, cone, vgrad(ctx, tipY, 36, color, 0.3, -0.15), 3);
  ctx.fillStyle = trim;
  ctx.fill(soft([[cx - 21, 30], [cx + 21, 30], [cx + 22, 36], [cx - 22, 36]], 2));
}

function staff(ctx: Ctx, x: number, top: number, orb: string, glow: string): void {
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, top + 8);
  ctx.lineTo(x + 2, 116);
  ctx.stroke();
  ctx.strokeStyle = '#a8743e';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  const g = ctx.createRadialGradient(x, top, 0, x, top, 18);
  g.addColorStop(0, glow);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fill(ellipse(x, top, 18, 18));
  paint(ctx, ellipse(x, top, 8, 8), rgrad(ctx, x, top, 8, orb), 2.5);
}

function gearBack(ctx: Ctx, cls: TowerKind, P: Pose): void {
  if (P.lv >= 2) {
    // 망토(2단계부터)
    const cape = soft([[42, 76], [70, 76], [80, 112], [32, 112]], 8);
    paint(ctx, cape, vgrad(ctx, 76, 112, P.lv >= 3 ? P.accent : tone(P.accent, -0.15), 0.15, -0.3), 3);
  }
  if (cls === 'arrow') {
    // 등의 화살통
    paint(ctx, soft([[64, 64], [76, 60], [84, 92], [72, 96]], 4), vgrad(ctx, 60, 96, '#a0683a'), 3);
    for (const [x, y] of [[69, 60], [74, 57], [79, 59]]) {
      ctx.fillStyle = '#f4f0e8';
      ctx.fill(poly([[x - 3, y], [x, y - 8], [x + 3, y]]));
    }
  }
}

function gearFront(ctx: Ctx, cls: TowerKind, P: Pose): void {
  const cx = 56;
  switch (cls) {
    case 'arrow': {
      // 깃털 모자 + 활
      paint(ctx, soft([[cx - 26, 30], [cx + 24, 26], [cx + 18, 12], [cx - 6, 8], [cx - 22, 16]], 8), vgrad(ctx, 8, 32, P.cloth, 0.3, -0.2), 3);
      ctx.fillStyle = tone(P.cloth, -0.25);
      ctx.fillRect(cx - 24, 24, 46, 5);
      const feather = new Path2D();
      feather.moveTo(cx + 14, 20);
      feather.quadraticCurveTo(cx + 38, 0, cx + 34, -4 + 8);
      feather.quadraticCurveTo(cx + 26, 14, cx + 14, 20);
      paint(ctx, feather, P.accent, 2.5);
      // 활
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx - 28, 92, 22, -Math.PI * 0.45, Math.PI * 0.45, false);
      ctx.stroke();
      ctx.strokeStyle = '#b97a3c';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = '#f4f0e8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 28 + 22 * Math.cos(-Math.PI * 0.45), 92 + 22 * Math.sin(-Math.PI * 0.45));
      ctx.lineTo(cx - 28 + 22 * Math.cos(Math.PI * 0.45), 92 + 22 * Math.sin(Math.PI * 0.45));
      ctx.stroke();
      break;
    }
    case 'frost':
      pointyHat(ctx, P.cloth, P.accent, 70, 0);
      star(ctx, 56, 24, 6, '#e8f6ff');
      staff(ctx, 30, 70, '#9ad8ff', 'rgba(190,235,255,0.9)');
      sparkle(ctx, 22, 62, 5);
      break;
    case 'oven': {
      // 넓은 챙 모자 + 불꽃 지팡이
      paint(ctx, ellipse(cx, 34, 42, 10), vgrad(ctx, 24, 44, P.cloth, 0.15, -0.3), 3);
      paint(ctx, soft([[cx - 18, 34], [cx + 18, 34], [cx + 12, 10], [cx - 10, 12]], 6), vgrad(ctx, 10, 34, P.cloth, 0.3, -0.1), 3);
      ctx.fillStyle = P.accent;
      ctx.fillRect(cx - 17, 27, 34, 5);
      staff(ctx, 30, 70, '#ff7a3a', 'rgba(255,170,60,0.9)');
      const fl = new Path2D();
      fl.moveTo(30, 52);
      fl.quadraticCurveTo(22, 64, 30, 70);
      fl.quadraticCurveTo(38, 64, 30, 52);
      paint(ctx, fl, '#ffd24a', 0);
      break;
    }
    case 'drum': {
      // 깃털 달린 악대 모자 + 북
      paint(ctx, soft([[cx - 18, 34], [cx + 18, 34], [cx + 15, 8], [cx - 15, 8]], 4), vgrad(ctx, 8, 34, P.cloth, 0.25, -0.2), 3);
      ctx.fillStyle = P.accent;
      ctx.fillRect(cx - 17, 28, 34, 5);
      paint(ctx, ellipse(cx, 6, 6, 10), '#ffffff', 2.5);
      paint(ctx, ellipse(cx, 98, 18, 14), vgrad(ctx, 84, 112, '#e85a5a'), 3);
      paint(ctx, ellipse(cx, 89, 18, 6), '#fff4dc', 3);
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 2;
      for (const dx of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx - 4, 94);
        ctx.lineTo(cx + dx + 4, 108);
        ctx.stroke();
      }
      for (const s of [-1, 1]) {
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx + s * 19, 92);
        ctx.lineTo(cx + s * 8, 80);
        ctx.stroke();
        paint(ctx, ellipse(cx + s * 8, 80, 3.5, 3.5), '#fff4dc', 2);
      }
      break;
    }
    case 'vine': {
      // 잎사귀 화관 + 덩굴 채찍
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (1.05 + (k / 6) * 0.9);
        const x = cx + Math.cos(a) * 26;
        const y = 44 + Math.sin(a) * 24;
        paint(ctx, ellipse(x, y, 8, 5, a + Math.PI / 2), vgrad(ctx, y - 6, y + 6, '#6ccf5a'), 2.5);
      }
      paint(ctx, ellipse(cx + 14, 22, 6, 6), P.accent, 2.5);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 7;
      const v = new Path2D();
      v.moveTo(36, 92);
      v.bezierCurveTo(14, 80, 22, 60, 12, 54);
      ctx.stroke(v);
      ctx.strokeStyle = '#4caf50';
      ctx.lineWidth = 3.5;
      ctx.stroke(v);
      paint(ctx, ellipse(18, 70, 5, 3, -0.6), '#7ee06a', 2);
      paint(ctx, ellipse(13, 54, 4, 4), P.accent, 2);
      break;
    }
    case 'catapult': {
      // 둥근 투구 + 머리 위로 든 돌
      const helm = new Path2D();
      helm.moveTo(cx - 28, 40);
      helm.bezierCurveTo(cx - 28, 6, cx + 28, 6, cx + 28, 40);
      helm.closePath();
      paint(ctx, helm, vgrad(ctx, 12, 40, '#b8c0cc', 0.35, -0.2), 3);
      ctx.fillStyle = P.accent;
      ctx.fillRect(cx - 2, 12, 4, 26);
      paint(ctx, soft([[cx - 30, 36], [cx + 30, 36], [cx + 30, 42], [cx - 30, 42]], 3), '#8a929e', 3);
      paint(ctx, ellipse(cx + 30, 70, 14, 12), rgrad(ctx, cx + 30, 70, 14, '#9a8e80'), 3);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill(ellipse(cx + 26, 65, 4, 3));
      break;
    }
    case 'storm':
      pointyHat(ctx, P.cloth, P.accent, 42, 2);
      paint(ctx, poly([[60, 14], [52, 26], [58, 26], [54, 36], [66, 22], [60, 22], [64, 14]]), '#ffe14a', 2);
      staff(ctx, 30, 68, '#ffe14a', 'rgba(255,240,120,0.95)');
      ctx.strokeStyle = '#fff6a0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(16, 58);
      ctx.lineTo(22, 64);
      ctx.lineTo(18, 66);
      ctx.lineTo(24, 74);
      ctx.stroke();
      break;
    case 'poison': {
      // 꺾인 마녀 모자 + 거품 나는 약병
      paint(ctx, ellipse(cx, 36, 40, 9), vgrad(ctx, 27, 45, P.cloth, 0.2, -0.3), 3);
      const hat = new Path2D();
      hat.moveTo(cx - 20, 36);
      hat.quadraticCurveTo(cx - 6, 18, cx + 4, 10);
      hat.quadraticCurveTo(cx + 20, 2, cx + 30, 12);
      hat.quadraticCurveTo(cx + 16, 14, cx + 14, 22);
      hat.quadraticCurveTo(cx + 18, 30, cx + 20, 36);
      hat.closePath();
      paint(ctx, hat, vgrad(ctx, 4, 36, P.cloth, 0.3, -0.15), 3);
      ctx.fillStyle = P.accent;
      ctx.fillRect(cx - 19, 30, 38, 5);
      paint(ctx, soft([[22, 80], [34, 80], [40, 104], [16, 104]], 6), vgrad(ctx, 80, 104, '#8ee05a', 0.3, -0.2), 3);
      paint(ctx, soft([[24, 72], [32, 72], [32, 80], [24, 80]], 2), '#c8a070', 2.5);
      for (const [x, y, r] of [[26, 66, 3], [32, 60, 2.2], [28, 54, 1.6]] as const) paint(ctx, ellipse(x, y, r, r), '#b8f08a', 1.5);
      break;
    }
  }
}

/** 단계 표시: 3단계 금빛 별, 영웅은 머리 위 별관 */
function rankMarks(ctx: Ctx, lv: number): void {
  if (lv >= 4) {
    crown(ctx, 56, 2 + 14, 26);
    sparkle(ctx, 14, 40, 7, '#fff6c0');
    sparkle(ctx, 98, 56, 6, '#fff6c0');
    sparkle(ctx, 92, 18, 4, '#ffffff');
  } else if (lv === 3) star(ctx, 92, 22, 8, '#ffd54a');
  else if (lv === 2) star(ctx, 92, 22, 6, '#e8e8f0');
}

export function drawSoldier(sd: Soldier, lv: number): HTMLCanvasElement {
  const { cv, ctx } = canvas(SOLDIER_W, SOLDIER_H);
  const P: Pose = { skin: sd.look.skin ?? SKIN, hair: sd.look.hair, cloth: sd.look.cloth, accent: sd.look.accent, lv };
  if (lv >= 4) {
    const g = ctx.createRadialGradient(56, 74, 6, 56, 74, 60);
    g.addColorStop(0, 'rgba(255, 236, 140, 0.75)');
    g.addColorStop(1, 'rgba(255, 236, 140, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SOLDIER_W, SOLDIER_H);
  }
  platform(ctx, lv);
  gearBack(ctx, sd.cls, P);
  const arms: Partial<Record<TowerKind, { armL?: [number, number]; armR?: [number, number] }>> = {
    arrow: { armL: [30, 92] },
    frost: { armL: [31, 88] },
    oven: { armL: [31, 88] },
    storm: { armL: [31, 86] },
    poison: { armL: [30, 90] },
    catapult: { armR: [80, 78] },
    vine: { armL: [36, 92] },
  };
  chibiBody(ctx, P, arms[sd.cls] ?? {});
  chibiHead(ctx, P, sd.cls === 'drum' || sd.cls === 'storm' ? 'grin' : 'smile');
  gearFront(ctx, sd.cls, P);
  rankMarks(ctx, lv);
  return cv;
}

// ---------- 전령 ----------

/** 챕터 전령: 깃발을 든 꼬마 전령. 챕터마다 옷 색이 다르다. 달리기 4프레임 */
export function drawHerald(chapterId: number, frame: number): HTMLCanvasElement {
  const COLORS = ['#e8506a', '#4caf6a', '#5b8def', '#f08a3c', '#9b59b6', '#f06292', '#2a9ab0', '#8a929e', '#d8402f', '#f2c14e'];
  const cloth = COLORS[(chapterId - 1) % COLORS.length];
  const { cv, ctx } = canvas(SOLDIER_W, SOLDIER_H);
  const P: Pose = { skin: SKIN, hair: '#7a4a2a', cloth, accent: '#ffe08a', lv: 1 };
  const bob = frame % 2 ? -4 : 0;
  ctx.translate(0, bob);
  shadow(ctx, 56, 124 - bob, 22, 6);
  // 깃발
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(80, 96);
  ctx.lineTo(84, 22);
  ctx.stroke();
  const wave = frame % 2 ? 4 : -2;
  paint(ctx, soft([[84, 22], [108, 28 + wave], [104, 40], [84, 44]], 3), vgrad(ctx, 22, 44, '#ffd54a'), 2.5);
  star(ctx, 95, 33 + wave / 2, 5, cloth, 1.5);
  // 다리 번갈아
  const step = [0, 6, 0, -6][frame % 4];
  for (const s of [-1, 1]) paint(ctx, soft([[56 + s * 4 - 6, 98], [56 + s * 4 + 6, 98], [56 + s * 4 + s * step * 0.6 + 7, 118], [56 + s * 4 + s * step * 0.6 - 7, 118]], 4), '#5a4038', 3);
  const body = soft([[43, 78], [69, 78], [75, 106], [37, 106]], 7);
  paint(ctx, body, vgrad(ctx, 78, 106, cloth), 3);
  ctx.fillStyle = '#ffe08a';
  ctx.fillRect(40, 94, 32, 4);
  chibiHead(ctx, P, 'o');
  // 깃털 모자
  paint(ctx, soft([[30, 30], [80, 26], [74, 12], [50, 8], [34, 16]], 8), vgrad(ctx, 8, 32, cloth, 0.3, -0.2), 3);
  paint(ctx, ellipse(78, 14, 4, 10, 0.6), '#ffffff', 2);
  return cv;
}

// ---------- 적 ----------

/** 적 그림 크기(그림 픽셀). 반지름이 클수록 크다 */
export function enemySize(kind: EnemyKind): number {
  return Math.round(Math.max(68, ENEMIES[kind].radius * 300));
}

/** 다른 적 모양을 빌려 쓰는 보스(config의 look)와 색 */
function baseLook(kind: EnemyKind): { look: string; color?: string } {
  const d = ENEMIES[kind];
  if (d.look) return { look: d.look, color: d.color !== undefined ? numHex(d.color) : undefined };
  return { look: kind };
}

/** 100×100 상자 안에 그린다(땅은 y≈84, 가운데 x=50). 장면에서 originY 0.75에 맞춘다 */
export function drawEnemy(kind: EnemyKind, frame: number): HTMLCanvasElement {
  const S = enemySize(kind);
  const { cv, ctx } = canvas(S, S);
  ctx.scale(S / 100, S / 100);
  const def = ENEMIES[kind];
  const { look, color } = baseLook(kind);
  const f = frame % 4;
  // 프레임마다 살짝 눌렸다 늘어난다(걷는 느낌). 장면이 위아래 움직임을 따로 더한다
  const sq = [1.0, 0.95, 1.0, 1.04][f];
  const step = [0, 1, 0, -1][f];
  const flying = !!def.flying;
  if (!flying) shadow(ctx, 50, 84, 26, 6);
  ctx.save();
  ctx.translate(50, 84);
  ctx.scale(1 / Math.sqrt(sq), sq);
  ctx.translate(-50, -84);
  drawLook(ctx, look, color, step, f);
  ctx.restore();
  if (def.boss && look !== 'toad' && look !== 'queen' && look !== 'snowking') crown(ctx, 50, crownY(look), 22);
  if (def.boss) {
    // 보스: 은은한 붉은 기운
    ctx.globalCompositeOperation = 'destination-over';
    const g = ctx.createRadialGradient(50, 55, 10, 50, 55, 50);
    g.addColorStop(0, 'rgba(255, 90, 110, 0.35)');
    g.addColorStop(1, 'rgba(255, 90, 110, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 100, 100);
    ctx.globalCompositeOperation = 'source-over';
  }
  return cv;
}

function crownY(look: string): number {
  switch (look) {
    case 'giant':
    case 'golem':
      return 20;
    case 'bat':
    case 'fairy':
      return 30;
    case 'gatekeeper':
      return 16;
    default:
      return 24;
  }
}

/** 짧은 다리 두 개(걷기 프레임에 따라 엇갈린다) */
function stubFeet(ctx: Ctx, color: string, step: number, gap = 12, y = 78): void {
  for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * gap + step * 3, y + (s === step ? -3 : 0), 8, 6), vgrad(ctx, y - 6, y + 6, color), 2.5);
}

function drawLook(ctx: Ctx, look: string, color: string | undefined, step: number, f: number): void {
  switch (look) {
    case 'mushroom': {
      stubFeet(ctx, '#e8d0a8', step, 9);
      paint(ctx, soft([[36, 50], [64, 50], [66, 80], [34, 80]], 12), vgrad(ctx, 50, 80, '#fff0d6'), 3);
      eyes(ctx, 50, 64, 7, 3.6, { brow: 'angry' });
      blush(ctx, 50, 71, 11, 3.5);
      mouth(ctx, 50, 73, 4, 'grin');
      const cap = new Path2D();
      cap.moveTo(18, 54);
      cap.bezierCurveTo(16, 18, 84, 18, 82, 54);
      cap.quadraticCurveTo(50, 46, 18, 54);
      paint(ctx, cap, rgrad(ctx, 50, 38, 34, color ?? '#e8433f'), 3);
      for (const [x, y, r] of [[36, 36, 5], [56, 30, 6], [70, 44, 4], [44, 47, 3.5]] as const) paint(ctx, ellipse(x, y, r, r * 0.85), '#fff8ee', 0);
      break;
    }
    case 'squirrel': {
      const c = color ?? '#d9843a';
      const tail = new Path2D();
      tail.moveTo(30, 70);
      tail.bezierCurveTo(4, 60, 6, 22, 26, 22);
      tail.bezierCurveTo(40, 22, 40, 40, 30, 44);
      tail.bezierCurveTo(26, 52, 36, 60, 38, 66);
      paint(ctx, tail, vgrad(ctx, 20, 70, tone(c, 0.1)), 3);
      stubFeet(ctx, tone(c, -0.2), step, 9);
      paint(ctx, ellipse(52, 62, 20, 20), rgrad(ctx, 52, 62, 20, c), 3);
      paint(ctx, ellipse(52, 68, 11, 10), '#fbe6c8', 0);
      for (const s of [-1, 1]) paint(ctx, ellipse(52 + s * 12, 40, 6, 9, s * 0.3), c, 3);
      // 도적 가면
      ctx.fillStyle = '#3a2a3a';
      ctx.fill(soft([[34, 54], [70, 54], [70, 63], [34, 63]], 4));
      eyes(ctx, 52, 58, 8, 3.2, { color: '#ffffff', glow: undefined });
      ctx.fillStyle = '#2b1b30';
      for (const s of [-1, 1]) ctx.fill(ellipse(52 + s * 8, 58.5, 2, 2.4));
      paint(ctx, ellipse(52, 68, 2.5, 2), '#5a2a3a', 0);
      mouth(ctx, 52, 72, 4, 'grin');
      break;
    }
    case 'turtle': {
      const c = color ?? '#6cbf5a';
      for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * 22, 78 + (s === step ? -2 : 0), 8, 6), c, 2.5);
      paint(ctx, ellipse(80, 62, 12, 11), rgrad(ctx, 80, 62, 12, c), 3);
      eyes(ctx, 82, 60, 4.5, 2.6, { brow: 'angry' });
      mouth(ctx, 83, 67, 3, 'smile');
      const shell = new Path2D();
      shell.moveTo(20, 74);
      shell.bezierCurveTo(18, 30, 78, 30, 76, 74);
      shell.closePath();
      paint(ctx, shell, rgrad(ctx, 48, 52, 30, '#a59a8a'), 3);
      ctx.strokeStyle = tone('#a59a8a', -0.3);
      ctx.lineWidth = 2.5;
      ctx.stroke(poly([[38, 50], [58, 50], [64, 62], [48, 70], [32, 62]]));
      ctx.fillStyle = 'rgba(120, 190, 90, 0.7)';
      ctx.fill(ellipse(42, 42, 6, 3));
      paint(ctx, soft([[18, 70], [78, 70], [78, 76], [18, 76]], 3), '#8a7a66', 2.5);
      break;
    }
    case 'giant':
    case 'golem': {
      const crystal = look === 'golem';
      const c = color ?? (crystal ? '#9a7ae0' : '#9a96a8');
      for (const s of [-1, 1]) paint(ctx, soft([[50 + s * 14 - 9, 70], [50 + s * 14 + 9, 70], [50 + s * 14 + 10, 86 + (s === step ? -3 : 0)], [50 + s * 14 - 10, 86 + (s === step ? -3 : 0)]], 4), tone(c, -0.15), 3);
      const body = crystal
        ? poly([[50, 18], [76, 34], [80, 66], [64, 78], [36, 78], [20, 66], [24, 34]])
        : soft([[28, 26], [72, 24], [84, 52], [76, 78], [24, 78], [16, 52]], 14);
      paint(ctx, body, rgrad(ctx, 50, 50, 34, c), 3);
      if (crystal) {
        ctx.strokeStyle = tone(c, 0.4);
        ctx.lineWidth = 2;
        ctx.stroke(poly([[50, 18], [50, 78]]));
        ctx.stroke(poly([[24, 34], [50, 46], [76, 34]]));
      } else {
        // 이끼
        const moss = new Path2D();
        moss.moveTo(28, 28);
        moss.quadraticCurveTo(50, 14, 72, 26);
        moss.quadraticCurveTo(66, 36, 58, 30);
        moss.quadraticCurveTo(48, 38, 40, 30);
        moss.quadraticCurveTo(32, 36, 28, 28);
        paint(ctx, moss, '#7cc85a', 2.5);
      }
      for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * 32, 58 + s * step * 2, 9, 12), tone(c, -0.08), 3);
      eyes(ctx, 50, 52, 10, 4, { glow: crystal ? 'rgba(255,240,180,0.9)' : 'rgba(255,220,120,0.8)', color: '#fff3a0' });
      mouth(ctx, 50, 64, 5, 'frown');
      break;
    }
    case 'shadow':
    case 'ghost': {
      const c = color ?? '#6a4e9a';
      const wob = [0, 2, 0, -2][f];
      const body = new Path2D();
      body.moveTo(22, 76);
      body.bezierCurveTo(14, 14, 86, 14, 78, 76);
      for (let k = 0; k < 4; k++) body.quadraticCurveTo(72 - k * 14, 86 + (k % 2 ? wob : -wob), 64 - k * 14 + 0, 76);
      body.closePath();
      paint(ctx, body, vgrad(ctx, 20, 84, c, 0.25, -0.3), 3);
      eyes(ctx, 50, 50, 10, 4.2, { glow: 'rgba(255,230,120,0.9)', color: '#ffe680' });
      mouth(ctx, 50, 64, 6, 'o');
      if (look === 'ghost') {
        // 빈 갑옷 투구
        const helm = new Path2D();
        helm.moveTo(26, 40);
        helm.bezierCurveTo(26, 10, 74, 10, 74, 40);
        helm.lineTo(26, 40);
        paint(ctx, helm, vgrad(ctx, 14, 40, '#c8ccd8', 0.35, -0.2), 3);
        ctx.fillStyle = '#5a5e6a';
        ctx.fillRect(36, 30, 28, 4);
        paint(ctx, ellipse(50, 12, 4, 8), '#e8506a', 2);
      }
      break;
    }
    case 'toad': {
      const c = color ?? '#5ab84a';
      for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * 24, 78, 10, 6), tone(c, -0.15), 2.5);
      paint(ctx, ellipse(50, 60, 32, 22), rgrad(ctx, 50, 60, 32, c), 3);
      paint(ctx, ellipse(50, 68, 20, 12), '#e8f0b0', 0);
      for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * 15, 40, 10, 10), rgrad(ctx, 50 + s * 15, 40, 10, c), 3);
      eyes(ctx, 50, 41, 15, 4.4, { brow: 'angry' });
      const m = new Path2D();
      m.moveTo(30, 60);
      m.quadraticCurveTo(50, 72, 70, 60);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 3;
      ctx.stroke(m);
      blush(ctx, 50, 58, 22, 4);
      crown(ctx, 50, 32, 20);
      break;
    }
    case 'queen': {
      const c = color ?? '#4a9a4a';
      const body = new Path2D();
      const pts = 14;
      for (let k = 0; k <= pts; k++) {
        const a = (k / pts) * Math.PI * 2;
        const r = k % 2 ? 26 : 33;
        const x = 50 + Math.cos(a) * r;
        const y = 56 + Math.sin(a) * r * 0.85;
        if (k) body.lineTo(x, y);
        else body.moveTo(x, y);
      }
      body.closePath();
      paint(ctx, body, rgrad(ctx, 50, 56, 32, c), 3);
      for (const [x, y] of [[30, 66], [70, 64], [40, 76], [62, 76]] as const) paint(ctx, ellipse(x, y, 5, 5), '#ff6f8f', 2);
      eyes(ctx, 50, 56, 9, 4, { brow: 'angry', glow: 'rgba(255,120,160,0.6)' });
      mouth(ctx, 50, 67, 5, 'grin');
      // 장미 왕관
      for (const s of [-1, 0, 1]) paint(ctx, ellipse(50 + s * 12, 26 + Math.abs(s) * 4, 7, 7), rgrad(ctx, 50 + s * 12, 26, 7, '#ff4a7a'), 2.5);
      break;
    }
    case 'wolf': {
      const c = color ?? '#b8cce8';
      for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * 16 + step * s * 2, 79, 7, 6), tone(c, -0.15), 2.5);
      const tail = new Path2D();
      tail.moveTo(24, 64);
      tail.quadraticCurveTo(6, 52, 12, 36);
      tail.quadraticCurveTo(22, 50, 30, 56);
      paint(ctx, tail, c, 3);
      paint(ctx, ellipse(48, 64, 24, 16), rgrad(ctx, 48, 64, 24, c), 3);
      paint(ctx, ellipse(64, 46, 18, 16), rgrad(ctx, 64, 46, 18, c), 3);
      for (const s of [-1, 1]) paint(ctx, poly([[64 + s * 10, 36], [64 + s * 16, 18], [64 + s * 4, 30]]), c, 3);
      paint(ctx, ellipse(74, 52, 9, 6), '#f4f6ff', 2.5);
      paint(ctx, ellipse(81, 50, 3, 2.5), '#2b1b30', 0);
      eyes(ctx, 62, 44, 7, 3.2, { brow: 'angry', glow: 'rgba(160,220,255,0.7)' });
      break;
    }
    case 'snowking': {
      paint(ctx, ellipse(50, 66, 26, 20), rgrad(ctx, 50, 66, 26, '#f4f8ff'), 3);
      paint(ctx, ellipse(50, 38, 18, 16), rgrad(ctx, 50, 38, 18, '#ffffff'), 3);
      for (const y of [58, 68]) paint(ctx, ellipse(50, y, 2.6, 2.6), '#3a3a4a', 0);
      eyes(ctx, 50, 36, 7, 3);
      paint(ctx, poly([[50, 41], [64, 44], [50, 45]]), '#ff8a3a', 2);
      ctx.strokeStyle = '#e8506a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(34, 50);
      ctx.quadraticCurveTo(50, 56, 66, 50);
      ctx.stroke();
      crown(ctx, 50, 24, 22);
      break;
    }
    case 'mole':
    case 'digger': {
      const c = color ?? (look === 'digger' ? '#a07a5a' : '#7a5a48');
      for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * 16, 80, 8, 5), '#f4b8b0', 2.5);
      paint(ctx, ellipse(50, 60, 26, 22), rgrad(ctx, 50, 60, 26, c), 3);
      paint(ctx, ellipse(50, 66, 14, 11), tone(c, 0.35), 0);
      eyes(ctx, 50, 54, 8, 2.6, { closed: look === 'mole' });
      paint(ctx, ellipse(50, 62, 5, 4), '#ff8fa3', 2.5);
      for (const s of [-1, 1]) {
        paint(ctx, ellipse(50 + s * 26, 66 + s * step, 7, 6), '#f4b8b0', 2.5);
      }
      if (look === 'mole') {
        const helm = new Path2D();
        helm.moveTo(26, 46);
        helm.bezierCurveTo(26, 24, 74, 24, 74, 46);
        helm.closePath();
        paint(ctx, helm, vgrad(ctx, 26, 46, '#ffcc3a'), 3);
        paint(ctx, ellipse(50, 34, 5, 5), '#fffbe0', 2);
      } else {
        // 삽
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(78, 70);
        ctx.lineTo(86, 34);
        ctx.stroke();
        paint(ctx, soft([[80, 22], [94, 24], [92, 38], [82, 36]], 4), '#b8c0cc', 2.5);
      }
      break;
    }
    case 'bear': {
      const c = color ?? '#9a6a46';
      for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * 16, 80 + (s === step ? -2 : 0), 10, 6), tone(c, -0.2), 2.5);
      paint(ctx, ellipse(50, 64, 30, 22), rgrad(ctx, 50, 64, 30, c), 3);
      paint(ctx, ellipse(50, 40, 22, 19), rgrad(ctx, 50, 40, 22, c), 3);
      for (const s of [-1, 1]) {
        paint(ctx, ellipse(50 + s * 17, 24, 7, 7), c, 3);
        paint(ctx, ellipse(50 + s * 17, 24, 3.5, 3.5), '#e8b898', 0);
      }
      paint(ctx, ellipse(50, 48, 10, 7), '#f0d0b0', 2.5);
      paint(ctx, ellipse(50, 45, 3.5, 2.6), '#3a2a2a', 0);
      eyes(ctx, 50, 37, 9, 3.2, { closed: true });
      // 단풍잎
      paint(ctx, poly([[64, 16], [68, 22], [74, 20], [70, 26], [74, 30], [66, 28], [64, 34], [62, 28], [54, 30], [58, 26], [54, 20], [60, 22]]), '#f05a2a', 2);
      break;
    }
    case 'gatekeeper': {
      const c = color ?? '#fff0b8';
      const flap = [0, 6, 0, -6][f];
      for (const s of [-1, 1]) {
        const wing = new Path2D();
        wing.moveTo(50 + s * 14, 48);
        wing.quadraticCurveTo(50 + s * 44, 24 + flap, 50 + s * 46, 50 + flap);
        wing.quadraticCurveTo(50 + s * 36, 58, 50 + s * 14, 60);
        paint(ctx, wing, vgrad(ctx, 24, 60, '#ffffff', 0.1, -0.15), 3);
      }
      paint(ctx, ellipse(50, 54, 22, 24), rgrad(ctx, 50, 54, 22, c), 3);
      star(ctx, 50, 66, 6, '#ffd54a');
      eyes(ctx, 50, 50, 8, 3.6, { glow: 'rgba(160,200,255,0.7)' });
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 3;
      ctx.stroke(ellipse(50, 22, 14, 4));
      break;
    }
    case 'hedgehog': {
      const c = color ?? '#a8784a';
      for (const s of [-1, 1]) paint(ctx, ellipse(50 + s * 14 + step * 2, 80, 7, 5), '#5a3a2a', 2.5);
      const spikes = new Path2D();
      for (let k = 0; k <= 12; k++) {
        const a = Math.PI * (1 + k / 12);
        const r = k % 2 ? 26 : 34;
        const x = 46 + Math.cos(a) * r;
        const y = 66 + Math.sin(a) * r;
        if (k) spikes.lineTo(x, y);
        else spikes.moveTo(x, y);
      }
      spikes.closePath();
      paint(ctx, spikes, vgrad(ctx, 30, 70, tone(c, -0.3)), 3);
      paint(ctx, ellipse(58, 66, 20, 14), rgrad(ctx, 58, 66, 20, '#f2d2a8'), 3);
      eyes(ctx, 62, 62, 6, 3, { brow: 'angry' });
      paint(ctx, ellipse(76, 66, 3.5, 3), '#3a2a2a', 0);
      blush(ctx, 62, 70, 10, 3);
      if (color) {
        // 고슴도치 기사: 투구
        const helm = new Path2D();
        helm.moveTo(40, 56);
        helm.bezierCurveTo(40, 36, 76, 36, 76, 56);
        helm.closePath();
        paint(ctx, helm, vgrad(ctx, 38, 56, '#c8ccd8', 0.35, -0.2), 3);
      }
      break;
    }
    case 'jelly':
    case 'jellet': {
      const c = color ?? (look === 'jellet' ? '#ff8fb8' : '#5ad0c8');
      const wob = [0, 3, 0, -2][f];
      const body = new Path2D();
      body.moveTo(18, 80);
      body.bezierCurveTo(14 - wob, 28, 86 + wob, 28, 82, 80);
      body.quadraticCurveTo(50, 86, 18, 80);
      ctx.globalAlpha = 0.92;
      paint(ctx, body, vgrad(ctx, 30, 84, c, 0.4, -0.15), 3);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fill(ellipse(34, 46, 7, 4, -0.5));
      eyes(ctx, 50, 58, 10, 4);
      blush(ctx, 50, 67, 18, 4.5);
      mouth(ctx, 50, 68, 5, 'smile');
      break;
    }
    case 'fairy': {
      const c = color ?? '#ffb4d8';
      const flap = [0, 5, 0, -5][f];
      for (const s of [-1, 1]) {
        ctx.globalAlpha = 0.8;
        paint(ctx, ellipse(50 + s * 20, 42 + flap * 0.4, 16, 10 + flap * 0.3, s * -0.6), '#e8f8ff', 2.5);
        ctx.globalAlpha = 1;
      }
      paint(ctx, soft([[40, 58], [60, 58], [66, 76], [34, 76]], 8), vgrad(ctx, 58, 76, c), 3);
      paint(ctx, ellipse(50, 46, 15, 14), rgrad(ctx, 50, 46, 15, SKIN), 3);
      paint(ctx, ellipse(50, 36, 15, 7), '#ffd84a', 2.5);
      eyes(ctx, 50, 47, 6, 2.8);
      blush(ctx, 50, 53, 9, 3);
      sparkle(ctx, 76, 70, 6, '#fff6a0');
      paint(ctx, ellipse(50, 28, 5, 5), '#ff6f8f', 2);
      break;
    }
    case 'bat': {
      const c = color ?? '#7a5ab0';
      const flap = [0, 10, 0, -8][f];
      for (const s of [-1, 1]) {
        const wing = new Path2D();
        wing.moveTo(50 + s * 10, 48);
        wing.quadraticCurveTo(50 + s * 36, 26 + flap, 50 + s * 44, 44 + flap);
        wing.quadraticCurveTo(50 + s * 36, 46 + flap * 0.5, 50 + s * 32, 56);
        wing.quadraticCurveTo(50 + s * 24, 52, 50 + s * 12, 60);
        paint(ctx, wing, vgrad(ctx, 30, 60, tone(c, -0.15)), 3);
      }
      paint(ctx, ellipse(50, 52, 15, 14), rgrad(ctx, 50, 52, 15, c), 3);
      for (const s of [-1, 1]) paint(ctx, poly([[50 + s * 5, 42], [50 + s * 12, 28], [50 + s * 13, 44]]), c, 2.5);
      eyes(ctx, 50, 50, 6, 3, { glow: 'rgba(255,90,140,0.6)', color: '#ff6f8f' });
      mouth(ctx, 50, 58, 3.5, 'grin');
      break;
    }
    case 'blob':
    default: {
      // 색만 정해진 보스: 둥근 몸 + 특징 하나(메기 수염, 도롱뇽 꼬리, 불새 날개, 갑옷 유령 투구)
      const c = color ?? '#9ad0a0';
      if (c === '#9fa8c0') return drawLook(ctx, 'ghost', '#8a90b8', step, f);
      if (c === '#d64545') {
        const flap = [0, 8, 0, -6][f];
        for (const s of [-1, 1]) {
          const wing = new Path2D();
          wing.moveTo(50 + s * 14, 50);
          wing.quadraticCurveTo(50 + s * 44, 24 + flap, 50 + s * 42, 54 + flap);
          wing.quadraticCurveTo(50 + s * 28, 60, 50 + s * 14, 62);
          paint(ctx, wing, vgrad(ctx, 24, 62, '#ff9a4a'), 3);
        }
      }
      if (c === '#f08a3c') {
        const tail = new Path2D();
        tail.moveTo(24, 66);
        tail.quadraticCurveTo(4, 70, 8, 52);
        tail.quadraticCurveTo(14, 62, 28, 58);
        paint(ctx, tail, c, 3);
        stubFeet(ctx, tone(c, -0.15), step, 16);
      }
      paint(ctx, ellipse(50, 58, 28, 24), rgrad(ctx, 50, 58, 28, c), 3);
      paint(ctx, ellipse(50, 66, 16, 10), tone(c, 0.4), 0);
      eyes(ctx, 50, 54, 10, 4, { brow: 'angry' });
      mouth(ctx, 50, 66, 6, 'grin');
      if (c === '#4f9dab') {
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 2.5;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(50 + s * 8, 64);
          ctx.quadraticCurveTo(50 + s * 24, 64, 50 + s * 30, 74);
          ctx.stroke();
        }
      }
      break;
    }
  }
}

// ---------- 아이콘 ----------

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

/** 병사(병사마다 4단계)·병과 대표(첫 병사)·적(4프레임)·전령 텍스처: [이름, 캔버스] */
export function buildToonSprites(): [string, HTMLCanvasElement][] {
  const out: [string, HTMLCanvasElement][] = [];
  const P = TOON_PREFIX;
  for (const sd of SOLDIERS) for (const lv of [1, 2, 3, 4]) out.push([`${P}-s-${sd.id}-${lv}`, drawSoldier(sd, lv)]);
  const classes = [...new Set(SOLDIERS.map((s) => s.cls))];
  for (const cls of classes) {
    const first = SOLDIERS.find((s) => s.cls === cls)!;
    for (const lv of [1, 2, 3, 4]) out.push([`${P}-${cls}-${lv}`, drawSoldier(first, lv)]);
  }
  for (const kind of Object.keys(ENEMIES) as EnemyKind[]) for (const f of [0, 1, 2, 3]) out.push([`${P}-${kind}-${f}`, drawEnemy(kind, f)]);
  for (const ch of CHAPTERS) for (const f of [0, 1, 2, 3]) out.push([`${P}-herald-${ch.id}-${f}`, drawHerald(ch.id, f)]);
  return out;
}

export { mix as mixColor };
