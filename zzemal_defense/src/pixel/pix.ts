// 작은 픽셀 그림을 코드로 그리는 도구. 외부 그림 파일 없이 모든 픽셀 아트를 직접 만든다(저작권 걱정 없음).
// 그림은 16픽셀 기준 좌표로 적는다. Pix.unit을 바꾸면 같은 그림을 다른 해상도로 뽑는다
// (0.75 → 12픽셀 레트로, 1.5 → 24픽셀 고해상도). 원·삼각형은 픽셀 중심이 안에 들어가는지로 칠한다.

export type Color = string | null;

export class Pix {
  /** 그림 배율: 16픽셀 기준 좌표 1이 실제 몇 픽셀인지 */
  static unit = 1;

  readonly k: number;
  readonly w: number; // 실제 픽셀 크기
  readonly h: number;
  readonly px: Color[];

  constructor(
    readonly lw: number, // 16픽셀 기준 크기
    readonly lh: number,
  ) {
    this.k = Pix.unit;
    this.w = Math.max(1, Math.round(lw * this.k));
    this.h = Math.max(1, Math.round(lh * this.k));
    this.px = new Array<Color>(this.w * this.h).fill(null);
  }

  private getP(x: number, y: number): Color {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.px[y * this.w + x];
  }

  private setP(x: number, y: number, c: Color): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }

  /** 기준 좌표 한 칸을 칠한다(배율이 크면 여러 픽셀, 작으면 한 픽셀) */
  set(x: number, y: number, c: Color): this {
    const x0 = Math.floor(x * this.k);
    const y0 = Math.floor(y * this.k);
    const x1 = Math.max(x0 + 1, Math.floor((x + 1) * this.k));
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * this.k));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) this.setP(i, j, c);
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: Color): this {
    const x0 = Math.round(x * this.k);
    const y0 = Math.round(y * this.k);
    const x1 = Math.max(x0 + 1, Math.round((x + w) * this.k));
    const y1 = Math.max(y0 + 1, Math.round((y + h) * this.k));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) this.setP(i, j, c);
    return this;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: Color): this {
    const k = this.k;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const dx = ((x + 0.5) / k - cx) / rx;
        const dy = ((y + 0.5) / k - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.setP(x, y, c);
      }
    return this;
  }

  disc(cx: number, cy: number, r: number, c: Color): this {
    return this.ellipse(cx, cy, r, r, c);
  }

  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: Color): this {
    const s = (ax: number, ay: number, bx: number, by: number, px: number, py: number) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    const k = this.k;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const px = (x + 0.5) / k;
        const py = (y + 0.5) / k;
        const a = s(x0, y0, x1, y1, px, py);
        const b = s(x1, y1, x2, y2, px, py);
        const d = s(x2, y2, x0, y0, px, py);
        if ((a >= 0 && b >= 0 && d >= 0) || (a <= 0 && b <= 0 && d <= 0)) this.setP(x, y, c);
      }
    return this;
  }

  /** 칠한 픽셀을 둘러싼 빈 칸(상하좌우)에 1픽셀 테두리를 두른다 */
  outline(c: string): this {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.getP(x, y) !== null) continue;
        if (this.getP(x - 1, y) || this.getP(x + 1, y) || this.getP(x, y - 1) || this.getP(x, y + 1)) add.push(y * this.w + x);
      }
    for (const i of add) this.px[i] = c;
    return this;
  }

  /** 빈 칸에만 칠한다(그림자처럼 밑에 깔 때) */
  under(fn: (p: Pix) => void): this {
    const prev = Pix.unit;
    Pix.unit = this.k;
    const tmp = new Pix(this.lw, this.lh);
    Pix.unit = prev;
    fn(tmp);
    for (let i = 0; i < this.px.length; i++) if (this.px[i] === null && tmp.px[i] !== null) this.px[i] = tmp.px[i];
    return this;
  }

  /** 모든 픽셀 색을 바꾼다(그림 버전별 후처리) */
  map(fn: (c: string, x: number, y: number, p: Pix) => Color): this {
    const out = this.px.map((c, i) => (c ? fn(c, i % this.w, Math.floor(i / this.w), this) : null));
    for (let i = 0; i < out.length; i++) this.px[i] = out[i];
    return this;
  }

  at(x: number, y: number): Color {
    return this.getP(x, y);
  }

  drawTo(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.px[y * this.w + x];
        if (!c) continue;
        ctx.fillStyle = c;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
  }

  toCanvas(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    this.drawTo(cv.getContext('2d')!, 0, 0);
    return cv;
  }
}

/** 좌표로 정해지는 0~1 값(무작위 아님, 그릴 때마다 같다) */
export function hash(x: number, y: number, s = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

// ---------- 색 도구 ----------

export type RGB = [number, number, number];

export function parseColor(c: string): { rgb: RGB; a: number } | null {
  if (c.startsWith('#') && c.length === 7) return { rgb: [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)], a: 1 };
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const v = m[1].split(',').map((s) => parseFloat(s));
  return { rgb: [v[0], v[1], v[2]], a: v[3] ?? 1 };
}

export const hex = (r: RGB) => '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** 밝게(+)·어둡게(-) */
export function shade(c: string, amt: number): string {
  const p = parseColor(c);
  if (!p || p.a < 1) return c;
  const t = amt > 0 ? 255 : 0;
  const f = Math.abs(amt);
  return hex(p.rgb.map((v) => v + (t - v) * f) as RGB);
}
