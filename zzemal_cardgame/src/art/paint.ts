// 그림체: 굵은 먹선, 검게 떨어지는 그림자, 강한 색 대비, 뒤에서 치는 색 빛. 모든 그림이 이 파일의 ink()를 지난다.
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
export type Rgb = [number, number, number];
export const INK: Rgb = [13, 7, 20];
export const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 상자 흐리기 두 번. 높이와 선의 굵기를 만드는 데 쓴다 */
function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  let a = src;
  r = Math.max(1, Math.round(r));
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(w * h), c = new Float32Array(w * h), k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w; x++) { if (x + r < w) s += a[y * w + x + r]; if (x - r - 1 >= 0) s -= a[y * w + x - r - 1]; if (x >= 0) b[y * w + x] = s * k; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += b[(y + r) * w + x]; if (y - r - 1 >= 0) s -= b[(y - r - 1) * w + x]; if (y >= 0) c[y * w + x] = s * k; } }
    a = c;
  }
  return a;
}

export interface InkOptions {
  /** 밑그림 한 칸이 몇 화소인지. 선 굵기와 붓 자국의 기준 */
  unit: number;
  /** 뒤에서 치는 빛의 색 */
  rim?: Rgb;
  line?: number;  // 선 굵기 배율
  dark?: number;  // 그림자가 덮는 정도(보통 0.1)
  round?: number; // 둥근 부피의 크기
}
/** 납작한 밑그림에 그림자 덩어리, 먹선, 테두리 빛을 얹는다 */
export function ink(ctx: CanvasRenderingContext2D, o: InkOptions): void {
  const { width: w, height: h } = ctx.canvas, im = ctx.getImageData(0, 0, w, h), d = im.data, n = w * h, u = o.unit, thick = (o.line ?? 1) * u;
  const rim = o.rim ?? [255, 122, 62], dark = o.dark ?? 0.1;
  const alpha = new Float32Array(n), lum = new Float32Array(n), edge = new Float32Array(n);
  for (let i = 0; i < n; i++) { alpha[i] = d[i * 4 + 3] / 255; lum[i] = alpha[i] * (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; }
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x, a = i * 4, b = a + 4, e = a + w * 4;
    if (alpha[i] < 0.9 || alpha[i + 1] < 0.9 || alpha[i + w] < 0.9) continue;
    const q = Math.max(Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]), Math.abs(d[a] - d[e]) + Math.abs(d[a + 1] - d[e + 1]) + Math.abs(d[a + 2] - d[e + 2]));
    edge[i] = Math.min(1, Math.max(0, q - 12) / 34);
  }
  const R = o.round ?? 10, big = blur(alpha, w, h, u * R), mid = blur(alpha, w, h, u * R * 0.4), form = blur(lum, w, h, u * 2.6);
  const lines = blur(edge, w, h, thick * 0.75), halo = blur(alpha, w, h, thick * 1.7);
  const H = new Float32Array(n);
  for (let i = 0; i < n; i++) H[i] = (big[i] * R * 1.6 + mid[i] * R * 0.55 + form[i] * 7) * u;
  const rx = Math.max(1, Math.round(u * 3.4)), ry = Math.max(1, Math.round(u * 1.8)), sh = Math.max(1, Math.round(thick * 0.8));
  const out = new Uint8ClampedArray(d.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = i * 4, a = alpha[i];
    // 바깥 먹선: 오른쪽 아래로 갈수록 굵다
    const back = halo[Math.max(0, y - sh) * w + Math.max(0, x - sh)];
    if (a < 0.02 && halo[i] < 0.14 && back < 0.29) continue;
    const wob = noise(x / (u * 7), y / (u * 7)) - 0.5;
    const outer = Math.max(smooth(0.2, 0.32, halo[i] + wob * 0.08), smooth(0.3, 0.42, back));
    if (a < 0.02) { if (outer > 0) { out[k] = INK[0]; out[k + 1] = INK[1]; out[k + 2] = INK[2]; out[k + 3] = outer * 255; } continue; }
    const l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, t = y ? i - w : i, b = y < h - 1 ? i + w : i;
    const gx = (H[l] - H[r]) * 1.3, gy = (H[t] - H[b]) * 1.3, len = Math.hypot(gx, gy, 1);
    const grain = wob * 0.2 + (noise(x / (u * 1.6), y / (u * 5)) - 0.5) * 0.08;
    const L = (-0.5 * gx - 0.66 * gy + 0.56) / len + grain - dark;
    const lit = smooth(0.8, 0.86, L), half = smooth(0.4, 0.46, L), deep = smooth(0.02, 0.1, L);
    const g = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11;
    // 빛이 닿는 가장자리: 그늘진 오른쪽에서만 색 빛이 선명하게 끊긴다
    const edgeOut = 1 - Math.min(alpha[y * w + Math.min(w - 1, x + rx)], alpha[Math.min(h - 1, y + ry) * w + Math.min(w - 1, x + rx)]);
    const glow = edgeOut === 0 ? 0 : edgeOut * (1 - half * 0.7) * (gx > 0 ? 1 : 0) * smooth(0.24, 0.3, noise(x / (u * 16), y / (u * 13)));
    const stroke = smooth(0.2, 0.36, lines[i] * (1.25 - half * 0.35));
    for (let c = 0; c < 3; c++) {
      let v = Math.max(0, g + (d[k + c] - g) * 1.42);
      const shadow = v * 0.36 + [22, 8, 44][c] * 0.75;
      v = shadow + (v - shadow) * half;
      v = INK[c] + (v - INK[c]) * (0.12 + deep * 0.88);
      v += lit * ([255, 236, 190][c] - v) * 0.36;
      v += glow * (rim[c] - v) * 0.95;
      v += stroke * (INK[c] - v);
      v = v * a + INK[c] * (1 - a);
      out[k + c] = v;
    }
    out[k + 3] = Math.max(a, outer) * 255;
  }
  im.data.set(out);
  ctx.putImageData(im, 0, 0);
}

const svgImage = (svg: string): Promise<HTMLImageElement> => new Promise((ok, no) => {
  const img = new Image();
  img.onload = () => ok(img); img.onerror = no;
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
});
/** 먹선이 잘리지 않게 그림 둘레에 두는 여백의 비율 */
export const PAD = 0.06;
export interface PaintOptions extends Partial<InkOptions> { w: number; h: number; scale?: number; raw?: boolean }
/** 밑그림을 새 그림체로 칠한 캔버스. w, h는 화면에 놓일 크기(1280×720 기준)이고, 둘레에 PAD만큼 여백이 붙는다 */
export async function paint(svg: string, o: PaintOptions): Promise<HTMLCanvasElement> {
  const [, , bw, bh] = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/)!.slice(1).map(Number);
  const k = o.scale ?? 1.6, w = o.w * k, h = o.h * k, fit = Math.min(w / bw, h / bh);
  const [el, ctx] = canvas(w * (1 + PAD * 2), h * (1 + PAD * 2));
  const img = await svgImage(svg.replace('<svg ', `<svg width="${bw * fit}" height="${bh * fit}" `));
  ctx.drawImage(img, w * PAD + (w - bw * fit) / 2, h * PAD + (h - bh * fit), bw * fit, bh * fit);
  if (!o.raw) ink(ctx, { ...o, unit: o.unit ? o.unit * k : fit * Math.max(1, bw / 210) });
  return el;
}
