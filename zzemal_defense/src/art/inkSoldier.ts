// 전령 그림: 잉크 고딕(2026-12-13 그림 방향 8차, 사용자 선택). 병사는 27차부터 등불지기(inkHero.ts).
// 큰 머리 치비를 버리고 실제 비율(약 5등신)로, 빛바랜 색 + 굵은 먹선 + 오른쪽 빗금 명암.
// 얼굴은 작고 표정을 그리지 않는다(두건·투구 그늘). 112×136 캔버스, 발은 y≈118.

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

export const INK_SOLDIER_W = 112;
export const INK_SOLDIER_H = 136;

const INK = '#0b0807';
const SKIN = '#c9a882';
const LEATHER = '#4a3626';
const IRON = '#8a8a84';
const WOOD = '#6a4a2c';
const GOLD = '#c8a040';
const CX = 56;

// ---------- 색 ----------
function rgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}
/** 빛바랜 안료: 흙빛 회갈색에 섞고 조금 어둡게 */
function fade(c: string, t = 0.42): string {
  return mix(c, '#6b5a42', t);
}
function dark(c: string, t = 0.35): string {
  return mix(c, '#000000', t);
}

// ---------- 모양 ----------
function poly(pts: Pt[]): Path2D {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}
function smooth(pts: Pt[], r = 0.5): Path2D {
  const p = new Path2D();
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
  const m = mid(pts[n - 1], pts[0]);
  p.moveTo(m[0], m[1]);
  for (let i = 0; i < n; i++) {
    const mm = mid(pts[i], pts[(i + 1) % n]);
    p.quadraticCurveTo(pts[i][0], pts[i][1], mm[0], mm[1]);
  }
  p.closePath();
  return p;
}
function ell(cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  return p;
}
function stick(x1: number, y1: number, x2: number, y2: number, w: number): Path2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (w / 2);
  const ny = (dx / l) * (w / 2);
  return poly([
    [x1 + nx, y1 + ny],
    [x2 + nx, y2 + ny],
    [x2 - nx, y2 - ny],
    [x1 - nx, y1 - ny],
  ]);
}

/** 칠하고 → 빛 반대편(오른쪽 아래) 빗금 → 먹선 */
function ink(ctx: Ctx, p: Path2D, fill: string, lw = 2.4, hatch = true): void {
  ctx.fillStyle = fill;
  ctx.fill(p);
  if (hatch) {
    ctx.save();
    ctx.clip(p);
    ctx.beginPath();
    ctx.rect(CX + 1, 0, 80, 140);
    ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 1;
    for (let k = -40; k < 180; k += 3.4) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k - 60, 140);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (lw > 0) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.stroke(p);
  }
}
function line(ctx: Ctx, pts: Pt[], color: string, w: number): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 2.6;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

// ---------- 받침·몸 ----------


interface Kit {
  cloth: string;
  cloth2: string;
  accent: string;
  hair: string;
  lv: number;
}

/** 다리와 장화 */
function legs(ctx: Ctx, k: Kit, wide = 0, step = 0): void {
  ink(ctx, poly([[CX - 9 - wide, 88], [CX - 1, 88], [CX - 2 - step, 117], [CX - 10 - wide - step, 117]]), dark(k.cloth2, 0.25));
  ink(ctx, poly([[CX + 1, 88], [CX + 9 + wide, 88], [CX + 10 + wide + step, 117], [CX + 2 + step, 117]]), dark(k.cloth2, 0.25));
  ink(ctx, poly([[CX - 11 - wide - step, 109], [CX - 1 - step, 109], [CX - 1 - step, 118], [CX - 14 - wide - step, 118]]), LEATHER, 2);
  ink(ctx, poly([[CX + 1 + step, 109], [CX + 11 + wide + step, 109], [CX + 14 + wide + step, 118], [CX + 1 + step, 118]]), LEATHER, 2);
}

/** 웃옷(허리 아래로 조금 퍼지는 겉옷) + 허리띠 */
function tunic(ctx: Ctx, k: Kit, hem = 96): void {
  ink(ctx, poly([[CX - 12, 56], [CX + 12, 56], [CX + 16, hem], [CX - 16, hem]]), k.cloth);
  ink(ctx, poly([[CX - 14, 78], [CX + 14, 78], [CX + 14, 82], [CX - 14, 82]]), LEATHER, 1.6, false);
  ink(ctx, poly([[CX - 2.5, 77], [CX + 2.5, 77], [CX + 2.5, 83], [CX - 2.5, 83]]), k.lv >= 3 ? GOLD : IRON, 1.4, false);
}


/** 팔(어깨 → 손) */
function arm(ctx: Ctx, from: Pt, to: Pt, k: Kit): void {
  line(ctx, [from, to], k.cloth, 6.5);
  ink(ctx, ell(to[0], to[1], 3.2, 3.2), SKIN, 1.8, false);
}

/** 머리(작은 얼굴, 표정 없음) */
function head(ctx: Ctx, _k: Kit, y = 44): void {
  ink(ctx, poly([[CX - 3, y + 6], [CX + 3, y + 6], [CX + 3, y + 12], [CX - 3, y + 12]]), dark(SKIN, 0.2), 1.6, false);
  ink(ctx, ell(CX, y, 7, 8.5), SKIN, 2.2);
  // 그늘진 눈매(가는 먹선 두 개)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(CX + s * 1.5, y - 0.5);
    ctx.lineTo(CX + s * 4.5, y - 1);
    ctx.stroke();
  }
}

/** 두건(머리를 덮고 어깨로 흘러내림) */
function hood(ctx: Ctx, color: string, tall = 0, y = 44): void {
  ink(ctx, smooth([[CX - 13, y + 14], [CX - 12, y - 6], [CX - 3, y - 15 - tall], [CX + 3, y - 15 - tall], [CX + 12, y - 6], [CX + 13, y + 14], [CX + 7, y + 10], [CX + 7, y - 2], [CX - 7, y - 2], [CX - 7, y + 10]], 0.4), color);
  // 두건 그늘
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fill(ell(CX, y - 2, 7, 3.5));
}


/** 챕터 전령: 깃발을 든 젊은 전령이 달린다(4프레임). 챕터마다 깃발 색이 다르다 */
export function drawInkHerald(chapterId: number, frame: number): HTMLCanvasElement {
  const COLORS = ['#a8343a', '#4a7a4a', '#3a5a8a', '#a8642a', '#6a4a8a', '#a84a6a', '#2a7a80', '#6a6a70', '#9a2a20', '#b89030'];
  const cv = document.createElement('canvas');
  cv.width = INK_SOLDIER_W;
  cv.height = INK_SOLDIER_H;
  const ctx = cv.getContext('2d')!;
  const flag = COLORS[(chapterId - 1) % COLORS.length];
  const k: Kit = { cloth: fade('#8a6a4a', 0.2), cloth2: fade('#5a4a3a', 0.2), accent: flag, hair: '#4a3020', lv: 1 };
  const bob = frame % 2 ? -3 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fill(ell(CX + 2, 121, 22, 5));
  ctx.translate(0, bob);
  const step = [0, 5, 0, -5][frame % 4];
  // 깃대와 깃발
  ink(ctx, stick(80, 104, 84, 18, 3.4), WOOD, 2);
  const wave = frame % 2 ? 3 : -2;
  ink(ctx, new Path2D(`M84,20 C92,${16 + wave} 100,${24 - wave} 110,${22 + wave} L106,32 L110,${42 + wave} C100,${44 - wave} 92,${36 + wave} 84,42 Z`), flag, 2);
  legs(ctx, k, 0, step);
  tunic(ctx, k);
  head(ctx, k);
  hood(ctx, flag, 2);
  arm(ctx, [CX + 12, 60], [81, 74], k);
  arm(ctx, [CX - 12, 60], [CX - 18 - step, 80], k);
  return cv;
}
