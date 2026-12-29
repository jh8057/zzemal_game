// 그림체. 같은 밑그림(SVG)을 '사실' 또는 '레트로'로 다시 칠한다. 모든 그림이 이 파일을 지나므로 그림체는 여기서만 바뀐다.
export type Style = 'real' | 'retro';
export type Px = { w: number; h: number; d: Uint8ClampedArray };

export const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.round(w)); el.height = Math.max(1, Math.round(h));
  return [el, el.getContext('2d', { willReadFrequently: true })!];
};
/** 그림 전용 난수. 규칙의 난수(rng.ts)와 섞이지 않고, 같은 씨앗이면 늘 같은 그림이 나온다 */
export const noiseRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (x: number, y: number): number => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
/** 부드러운 얼룩 0~1 */
export function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1);
  return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b;
}

// ── 레트로: 어두운 숲의 정해진 색만 쓴다 ──
const PALETTE = ('15121d 231c30 362d49 51496a 7a7f9b aab6c0 e4e8d8 0f1f1d 17332a 23492f 3a6636 5f8a3d 93ab4c cfd07a ' +
  '271817 41281f 61402b 87603c b18a55 dcc089 f7ecc9 47152a 7a2230 b03a32 d9673a f0a04a fbdc82 16244a 25477a 3c7a9c 78bcc2 3a234f 633b7b 9668a4 35373e 585b61 878a8c')
  .split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
const nearest = new Map<number, number[]>();
export function snap(r: number, g: number, b: number): number[] {
  const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
  let hit = nearest.get(k);
  if (!hit) {
    let best = Infinity;
    for (const p of PALETTE) {
      const m = (p[0] + r) / 2, dr = p[0] - r, dg = p[1] - g, db = p[2] - b;
      const d = (2 + m / 256) * dr * dr + 4 * dg * dg + (2 + (255 - m) / 256) * db * db;
      if (d < best) { best = d; hit = p; }
    }
    nearest.set(k, hit!);
  }
  return hit!;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47;
/** 화소를 정해진 색으로 맞춘다. dither가 크면 두 색을 바둑판처럼 섞는다 */
export function quantize(ctx: CanvasRenderingContext2D, dither = 0, outline = false): void {
  const { width: w, height: h } = ctx.canvas, im = ctx.getImageData(0, 0, w, h), d = im.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (d[o + 3] < 118) { d[o + 3] = 0; continue; }
    const t = dither * bayer(i % w, (i / w) | 0);
    const c = snap(clamp(d[o] + t), clamp(d[o + 1] + t), clamp(d[o + 2] + t));
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; solid[i] = 1;
  }
  if (outline) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (solid[i]) continue;
    if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) { d[i * 4] = 21; d[i * 4 + 1] = 18; d[i * 4 + 2] = 29; d[i * 4 + 3] = 255; }
  }
  ctx.putImageData(im, 0, 0);
}
const clamp = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

// ── 부피: 윤곽에서 부풀린 높이로 빛을 계산한다 ──
function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  let a = src;
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(w * h), c = new Float32Array(w * h), k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w; x++) { if (x + r < w) s += a[y * w + x + r]; if (x - r - 1 >= 0) s -= a[y * w + x - r - 1]; if (x >= 0) b[y * w + x] = s * k; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += b[(y + r) * w + x]; if (y - r - 1 >= 0) s -= b[(y - r - 1) * w + x]; if (y >= 0) c[y * w + x] = s * k; } }
    a = c;
  }
  return a;
}
interface Relief { light: Float32Array; gx: Float32Array; gy: Float32Array; detail: Float32Array }
function relief(d: Uint8ClampedArray, w: number, h: number, unit: number): Relief {
  const n = w * h, alpha = new Float32Array(n), lum = new Float32Array(n);
  for (let i = 0; i < n; i++) { alpha[i] = d[i * 4 + 3] / 255; lum[i] = alpha[i] * (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; }
  const big = blur(alpha, w, h, Math.max(1, Math.round(unit * 9))), mid = blur(alpha, w, h, Math.max(1, Math.round(unit * 3))), soft = blur(lum, w, h, Math.max(1, Math.round(unit * 1.6)));
  const H = new Float32Array(n);
  for (let i = 0; i < n; i++) H[i] = (big[i] * 15 + mid[i] * 4 + soft[i] * 5) * unit;
  const light = new Float32Array(n), gx = new Float32Array(n), gy = new Float32Array(n), detail = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y ? i - w : i, v = y < h - 1 ? i + w : i;
    const a = (H[l] - H[r]) * 1.5, b = (H[u] - H[v]) * 1.5, len = Math.hypot(a, b, 1);
    gx[i] = a; gy[i] = b;
    light[i] = (-0.42 * a - 0.72 * b + 0.56) / len;
    detail[i] = Math.abs(lum[l] - lum[r]) + Math.abs(lum[u] - lum[v]);
  }
  return { light, gx, gy, detail: blur(detail, w, h, Math.max(1, Math.round(unit * 1.5))) };
}

/** 사실: 빛과 털결, 붓 자국을 얹는다. unit은 밑그림 한 칸이 몇 화소인지 */
function real(ctx: CanvasRenderingContext2D, unit: number, seed: number, coat: number): void {
  const { width: w, height: h } = ctx.canvas, im = ctx.getImageData(0, 0, w, h), d = im.data, { light, gx, gy, detail } = relief(d, w, h, unit);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (!d[o + 3]) continue;
    const x = i % w, y = (i / w) | 0;
    const grain = (noise(x / (unit * 2.2), y / (unit * 2.2)) - 0.5) * 0.24 + (noise(x / (unit * 11), y / (unit * 11)) - 0.5) * 0.3;
    const L = Math.max(0.16, 0.3 + light[i] * 0.98 + grain * 0.8), g = d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11;
    const cool = 1 - Math.min(1, L);
    for (let k = 0; k < 3; k++) { const v = (d[o + k] * 0.68 + g * 0.32) * L; d[o + k] = clamp(v * [1.02 - cool * 0.22, 0.99 - cool * 0.08, 0.92 + cool * 0.16][k] + (L > 1.05 ? (L - 1.05) * 90 : 0)); }
  }
  ctx.putImageData(im, 0, 0);
  if (!coat) return;
  // 털과 결: 몸의 둥근 면을 따라 아래로 눕는다
  const r = noiseRandom(seed), n = Math.round((w * h) / (unit * unit) * 0.62 * coat);
  ctx.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    const x = (r() * w) | 0, y = (r() * h) | 0, i = y * w + x, o = i * 4;
    if (d[o + 3] < 200 || detail[i] > 0.05) continue;
    const flow = Math.atan2(gy[i] * 0.6 + 0.75, gx[i] * 0.9 - 0.45) + (r() - 0.5) * 0.7, len = unit * (1.8 + r() * 3.2) * (1 - detail[i] * 14);
    const m = 0.72 + r() * 0.62;
    ctx.strokeStyle = `rgba(${clamp(d[o] * m) | 0},${clamp(d[o + 1] * m) | 0},${clamp(d[o + 2] * m) | 0},.62)`;
    ctx.lineWidth = unit * (0.35 + r() * 0.45);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(flow) * len * 0.5, y + Math.sin(flow) * len * 0.5, x + Math.cos(flow + 0.25) * len, y + Math.sin(flow + 0.25) * len); ctx.stroke();
  }
}
/** 레트로: 작은 화소로 줄이고, 빛을 네 단계로 끊고, 테두리를 두른다 */
function retro(ctx: CanvasRenderingContext2D): void {
  const { width: w, height: h } = ctx.canvas, im = ctx.getImageData(0, 0, w, h), d = im.data, { light } = relief(d, w, h, 0.45);
  for (let i = 0; i < w * h; i++) {
    const L = light[i], k = L > 0.86 ? 1.22 : L > 0.5 ? 0.98 : L > 0.2 ? 0.74 : 0.52, a = d[i * 4 + 3];
    if (a) for (let c = 0; c < 3; c++) { const v = d[i * 4 + c]; d[i * 4 + c] = clamp((v - 118) * 1.12 + 112) * k; }
  }
  ctx.putImageData(im, 0, 0);
  quantize(ctx, 0, true);
}

const svgImage = (svg: string): Promise<HTMLImageElement> => new Promise((ok, no) => {
  const img = new Image();
  img.onload = () => ok(img); img.onerror = no;
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
});
export interface PaintOptions { w: number; h: number; coat?: number; pad?: number; fine?: number }
/** 밑그림을 고른 그림체로 칠한 캔버스. 크기는 화면에 놓일 크기(1280×720 기준)다. 레트로는 화면 네 칸을 한 화소로 삼는다 */
export async function paint(svg: string, style: Style, o: PaintOptions): Promise<HTMLCanvasElement> {
  const [, , bw, bh] = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/)!.slice(1).map(Number);
  const k = style === 'retro' ? 1 / (o.fine ?? 4) : 1.6, pad = o.pad ?? 0;
  const w = Math.round(o.w * k), h = Math.round(o.h * k);
  const fit = Math.min(w / bw, h / bh);
  const [el, ctx] = canvas(w + pad * 2, h + pad * 2);
  // Safari도 또렷하게 줄이도록 밑그림을 목표 크기로 그려 넣는다
  const img = await svgImage(svg.replace('<svg ', `<svg width="${bw * fit * (style === 'retro' ? 4 : 1)}" height="${bh * fit * (style === 'retro' ? 4 : 1)}" `));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, pad + (w - bw * fit) / 2, pad + (h - bh * fit) / 2, bw * fit, bh * fit);
  if (style === 'retro') retro(ctx); else real(ctx, fit, svg.length, o.coat ?? 1);
  return el;
}
/** 화소를 그대로 키운다. 브라우저가 확대하며 번지는 것을 막는다 */
export function enlarge(src: HTMLCanvasElement, k: number): HTMLCanvasElement {
  const [el, ctx] = canvas(src.width * k, src.height * k);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, el.width, el.height);
  return el;
}
