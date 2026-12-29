// 숲의 땅, 나무, 배경. 두 그림체가 같은 배치를 쓰고 칠하는 법만 다르다.
import { bayer, canvas, noise, noiseRandom, quantize, type Style } from './paint.ts';

/** 맵 한 칸의 화면 크기(1280×720 기준). 레트로는 화면 네 칸이 한 화소다 */
export const TILE = 64;
export const unitOf = (s: Style): number => (s === 'retro' ? 0.25 : 1);
type Rgb = [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const css = (c: Rgb, m = 1, a = 1): string => `rgba(${Math.min(255, c[0] * m) | 0},${Math.min(255, c[1] * m) | 0},${Math.min(255, c[2] * m) | 0},${a})`;

export const CHUNK = 8;
/** 땅 한 조각(8×8칸). 칸 경계가 보이지 않게 얼룩으로 휘어 섞는다 */
export function groundChunk(rows: string[], cx: number, cy: number, style: Style, bridges: boolean): HTMLCanvasElement {
  const real = style === 'real', per = real ? 32 : 16, size = CHUNK * per;
  const [el, ctx] = canvas(size, size), im = ctx.createImageData(size, size), d = im.data;
  const kind = (x: number, y: number, set: string) => (set.includes(rows[y]?.[x] ?? '#') ? 1 : 0);
  const field = (u: number, v: number, set: string): number => {
    const x = Math.floor(u - 0.5), y = Math.floor(v - 0.5), a = u - 0.5 - x, b = v - 0.5 - y;
    return (kind(x, y, set) * (1 - a) + kind(x + 1, y, set) * a) * (1 - b) + (kind(x, y + 1, set) * (1 - a) + kind(x + 1, y + 1, set) * a) * b;
  };
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const u = cx * CHUNK + (px + 0.5) / per, v = cy * CHUNK + (py + 0.5) / per;
    const wu = u + (noise(u * 1.7, v * 1.7) - 0.5) * 0.9 + (noise(u * 5, v * 5 + 40) - 0.5) * 0.3, wv = v + (noise(u * 1.7 + 90, v * 1.7) - 0.5) * 0.9 + (noise(u * 5 + 30, v * 5) - 0.5) * 0.3;
    const wood = field(wu, wv, '#'), path = field(wu, wv, ':'), water = field(wu, wv, '~='), tall = field(wu, wv, ',');
    const n1 = noise(u * 0.7, v * 0.7), n2 = noise(u * 3.1, v * 3.1), n3 = noise(u * 9, v * 9);
    let c: Rgb = mix([52, 74, 38], [98, 112, 52], n1 * 0.7 + n2 * 0.3);
    c = mix(c, [44, 70, 40], tall * 0.6);
    c = mix(c, mix([86, 66, 45], [128, 102, 70], n2 * 0.6 + n3 * 0.4), smooth(0.34, 0.6, path));
    c = mix(c, real ? mix([26, 32, 22], [58, 48, 32], n2) : mix([18, 34, 32], [28, 58, 44], n2), smooth(0.25, 0.75, wood) * 0.92);
    const shore = smooth(0.3, 0.46, water);
    c = mix(c, [52, 42, 32], shore);
    c = mix(c, mix([20, 42, 74], [44, 92, 116], n1 * 0.6 + n2 * 0.4), smooth(0.46, 0.62, water));
    const g = 0.86 + (n3 - 0.5) * (real ? 0.34 : 0.12) + (n2 - 0.5) * 0.2 + (real ? (noise(px * 0.9, py * 0.9) - 0.5) * 0.2 : 0);
    const o = (py * size + px) * 4;
    d[o] = c[0] * g; d[o + 1] = c[1] * g; d[o + 2] = c[2] * g; d[o + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  const k = real ? TILE : 16;
  const [out, o] = real ? canvas(CHUNK * k, CHUNK * k) : [el, ctx];
  if (real) { o.imageSmoothingQuality = 'high'; o.drawImage(el, 0, 0, out.width, out.height); }
  const r = noiseRandom(cx * 971 + cy * 7919 + 5);
  // 풀, 낙엽, 돌
  for (let i = 0; i < CHUNK * CHUNK * (real ? 46 : 7); i++) {
    const u = r() * CHUNK, v = r() * CHUNK, t = rows[Math.floor(cy * CHUNK + v)]?.[Math.floor(cx * CHUNK + u)] ?? '#';
    const x = u * k, y = v * k, q = r();
    if (t === '.' || (t === ':' && q < 0.1) || t === ',') {
      const tone: Rgb = q < 0.5 ? [112, 128, 60] : [62, 88, 42];
      if (real) for (let b = 0; b < 3; b++) { o.strokeStyle = css(tone, 0.6 + r() * 0.6, 0.65); o.lineWidth = 0.7 + r(); o.beginPath(); o.moveTo(x + b * 2, y); o.quadraticCurveTo(x + b * 2 + (r() - 0.5) * 4, y - 5, x + b * 2 + (r() - 0.5) * 9, y - 6 - r() * 8); o.stroke(); }
      else { o.fillStyle = css(tone); o.fillRect(x | 0, y | 0, 1, 2); o.fillRect((x | 0) + 1, (y | 0) + 1, 1, 1); }
    } else if (t === ':' && q < 0.3) {
      const s = real ? 1.5 + r() * 4 : 1; o.fillStyle = css([150, 134, 108], 0.5 + r() * 0.5, real ? 0.7 : 1);
      if (real) { o.beginPath(); o.ellipse(x, y, s, s * 0.65, r() * 3, 0, 7); o.fill(); } else o.fillRect(x | 0, y | 0, 2, 1);
    } else if (t === '#' && real && q < 0.6) { o.fillStyle = css(q < 0.2 ? [126, 82, 40] : [70, 62, 36], 0.5 + r() * 0.6, 0.6); o.beginPath(); o.ellipse(x, y, 2 + r() * 3, 1.4, r() * 3, 0, 7); o.fill(); }
  }
  // 나무 다리
  if (bridges) for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) if (rows[cy * CHUNK + y]?.[cx * CHUNK + x] === '=') {
    const edge = [rows[cy * CHUNK + y - 1]?.[cx * CHUNK + x] !== '=', rows[cy * CHUNK + y + 1]?.[cx * CHUNK + x] !== '='];
    for (let p = 0; p < 4; p++) {
      const w = k / 4, X = x * k + p * w, Y = y * k, m = 0.75 + noise(cx * 80 + x * 4 + p, 3) * 0.5;
      o.fillStyle = '#17110d'; o.fillRect(X, Y, w, k);
      o.fillStyle = css([118, 88, 58], m); o.fillRect(X, Y, w - (real ? 2 : 1), k);
      if (real) for (let g = 0; g < 7; g++) { o.fillStyle = `rgba(30,18,10,${0.12 + r() * 0.2})`; o.fillRect(X + r() * w * 0.9, Y, 0.8, k); }
    }
    o.fillStyle = css([74, 52, 34]);
    if (edge[0]) o.fillRect(x * k, y * k, k, k * 0.14);
    if (edge[1]) o.fillRect(x * k, y * k + k * 0.86, k, k * 0.14);
  }
  if (!real) quantize(o, 13);
  return out;
}

// ── 나무 ──
type Dab = { x: number; y: number; z: number; l: number };
function trunk(ctx: CanvasRenderingContext2D, x: number, top: number, bottom: number, w: number, r: () => number, tone: Rgb): void {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, css(tone, 1.25)); g.addColorStop(0.35, css(tone, 1)); g.addColorStop(1, css(tone, 0.34));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x - w * 0.32, top); ctx.bezierCurveTo(x - w * 0.4, bottom - w, x - w * 0.5, bottom - w * 0.4, x - w * 1.05, bottom);
  ctx.quadraticCurveTo(x, bottom + w * 0.35, x + w * 1.05, bottom); ctx.bezierCurveTo(x + w * 0.5, bottom - w * 0.4, x + w * 0.4, bottom - w, x + w * 0.32, top); ctx.fill();
  for (let i = 0; i < 46 && w > 8; i++) { const X = x + (r() - 0.5) * w * 0.72, Y = top + r() * (bottom - top); ctx.strokeStyle = r() < 0.6 ? 'rgba(14,10,8,.4)' : 'rgba(190,170,135,.16)'; ctx.lineWidth = 0.6 + r() * 1.4; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + (r() - 0.5) * 3, Y + 6 + r() * 16); ctx.stroke(); }
}
function leaves(ctx: CanvasRenderingContext2D, dabs: Dab[], tones: [Rgb, Rgb, Rgb], size: number, r: () => number, square: boolean): void {
  dabs.sort((a, b) => a.z - b.z);
  for (const q of dabs) {
    const l = Math.max(0, Math.min(1, q.l + (r() - 0.5) * (square ? 0.1 : 0.34))), c = l < 0.5 ? mix(tones[0], tones[1], l * 2) : mix(tones[1], tones[2], l * 2 - 1);
    ctx.fillStyle = css(c);
    if (square) { ctx.fillRect(Math.round(q.x), Math.round(q.y), r() < 0.5 ? 2 : 3, 2); continue; }
    const s = size * (0.6 + r() * 0.8);
    ctx.beginPath(); ctx.ellipse(q.x, q.y, s, s * 0.5, r() * 3.1, 0, 7); ctx.fill();
  }
}
export type Flora = 'oak' | 'pine' | 'dead' | 'bush' | 'fern' | 'rock' | 'tall';
export const FLORA: Record<Flora, { w: number; h: number; n: number }> = {
  oak: { w: 210, h: 270, n: 4 }, pine: { w: 170, h: 300, n: 3 }, dead: { w: 170, h: 230, n: 2 },
  bush: { w: 110, h: 76, n: 3 }, fern: { w: 90, h: 58, n: 2 }, rock: { w: 84, h: 60, n: 2 }, tall: { w: 72, h: 50, n: 3 },
};
const GREENS: [Rgb, Rgb, Rgb][] = [[[10, 22, 18], [44, 74, 38], [138, 152, 74]], [[10, 24, 24], [34, 70, 50], [104, 142, 88]], [[20, 22, 14], [74, 78, 34], [168, 154, 74]], [[24, 18, 14], [98, 66, 30], [182, 128, 58]]];

export function flora(kind: Flora, seed: number, style: Style): HTMLCanvasElement {
  const { w: W, h: H } = FLORA[kind], real = style === 'real', k = real ? 1.35 : 0.25;
  const [el, ctx] = canvas(W * k, H * k), r = noiseRandom(seed * 131 + kind.length * 17 + kind.charCodeAt(0));
  const w = el.width, h = el.height, base = h * 0.965, u = k, sq = !real;
  const sun = (nx: number, ny: number, nz: number) => 0.34 + (-0.5 * nx - 0.72 * ny + 0.3 * nz) * 0.52;
  const ball = (out: Dab[], cx: number, cy: number, rx: number, ry: number, n: number, z0: number) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, z = r() * 2 - 1, s = Math.sqrt(1 - z * z), nx = Math.cos(a) * s, ny = z;
      const nz = Math.sin(a) * s, rough = 0.86 + r() * 0.2;
      if (nz < -0.2) continue;
      out.push({ x: cx + nx * rx * rough, y: cy + ny * ry * rough, z: z0 + nz + r() * 0.4, l: sun(nx, ny, nz) + (h * 0.42 - cy) / h * 0.35 });
    }
  };
  if (kind === 'oak' || kind === 'bush') {
    const tones = GREENS[kind === 'oak' ? seed % 4 : seed % 2], dabs: Dab[] = [], dense = real ? 1 : 0.55;
    if (kind === 'oak') {
      trunk(ctx, w / 2, h * 0.42, base, 25 * u, r, [84, 70, 54]);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + r(), q = i < 2 ? 0 : 1; ball(dabs, w / 2 + Math.cos(a) * w * 0.25 * q, h * 0.31 + Math.sin(a) * h * 0.15 * q, w * (0.19 + r() * 0.06), h * (0.13 + r() * 0.04), 430 * dense, Math.sin(a) * 1.6 + (q ? 0 : 1)); }
    } else for (let i = 0; i < 5; i++) ball(dabs, w * (0.24 + i * 0.13), h * (0.6 - (i % 2) * 0.16), w * 0.2, h * 0.32, 230 * dense, i % 2);
    leaves(ctx, dabs, tones, 4.2 * u, r, sq);
  } else if (kind === 'pine') {
    trunk(ctx, w / 2, h * 0.2, base, 15 * u, r, [70, 56, 46]);
    const tones = GREENS[1], dabs: Dab[] = [];
    for (let lv = 0; lv < 11; lv++) {
      const y = h * (0.05 + lv * 0.072), half = w * (0.05 + lv * 0.039);
      for (let i = 0; i < (real ? 200 : 60); i++) { const t = r() * 2 - 1, drop = Math.abs(t) * h * 0.055 + r() * h * 0.05; dabs.push({ x: w / 2 + t * half, y: y + drop, z: lv + r() * 0.5 - (drop / h) * 3, l: 0.46 - t * 0.26 - (drop / (h * 0.1)) * 0.4 + 0.16 }); }
    }
    if (sq) leaves(ctx, dabs, tones, 2, r, true);
    else { dabs.sort((a, b) => a.z - b.z); for (const q of dabs) { const l = Math.max(0, Math.min(1, q.l + (r() - 0.5) * 0.35)); ctx.strokeStyle = css(l < 0.5 ? mix(tones[0], tones[1], l * 2) : mix(tones[1], tones[2], l * 2 - 1)); ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + Math.sign(q.x - w / 2) * (3 + r() * 6) * u, q.y + (4 + r() * 7) * u); ctx.stroke(); } }
  } else if (kind === 'dead') {
    trunk(ctx, w / 2, h * 0.4, base, 22 * u, r, [92, 84, 76]);
    const limb = (x: number, y: number, a: number, len: number, t: number): void => {
      if (t < 0.7 * u) return;
      const X = x + Math.cos(a) * len, Y = y + Math.sin(a) * len;
      ctx.lineCap = 'round'; ctx.lineWidth = t; ctx.strokeStyle = css([84, 76, 68], 0.55); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(X, Y); ctx.stroke();
      ctx.lineWidth = t * 0.45; ctx.strokeStyle = css([128, 118, 104]); ctx.beginPath(); ctx.moveTo(x - t * 0.2, y - t * 0.1); ctx.lineTo(X - t * 0.2, Y - t * 0.1); ctx.stroke();
      limb(X, Y, a - 0.3 - r() * 0.4, len * 0.75, t * 0.66); limb(X, Y, a + 0.25 + r() * 0.5, len * 0.72, t * 0.62);
    };
    for (const a of [-2.2, -1.5, -0.9]) limb(w / 2, h * 0.46, a, h * 0.15, 12 * u);
  } else if (kind === 'fern' || kind === 'tall') {
    const tones = GREENS[kind === 'fern' ? 0 : 2 - (seed % 2) * 2];
    for (let i = 0; i < (kind === 'fern' ? 13 : 34) * (sq ? (kind === 'tall' ? 0.32 : 0.55) : 1); i++) {
      const a = kind === 'fern' ? -Math.PI * (0.08 + r() * 0.84) : -Math.PI / 2 + (r() - 0.5) * 0.7, x0 = kind === 'fern' ? w / 2 : w * (0.1 + r() * 0.8), len = h * (0.55 + r() * 0.4), l = 0.25 + r() * 0.75;
      const X = x0 + Math.cos(a) * len, Y = base + Math.sin(a) * len * 0.95;
      ctx.strokeStyle = css(l < 0.5 ? mix(tones[0], tones[1], l * 2) : mix(tones[1], tones[2], l * 2 - 1)); ctx.lineWidth = sq ? 1 : 2;
      ctx.beginPath(); ctx.moveTo(x0, base); ctx.quadraticCurveTo(x0 + Math.cos(a) * len * 0.4, base - len * 0.8, X, Y); ctx.stroke();
      if (kind === 'fern' && real) for (let t = 0.3; t < 1; t += 0.07) { const px = x0 + (X - x0) * t, py = base + (Y - base) * (1 - (1 - t) ** 2 * 0.9); ctx.lineWidth = 1.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + s * 7 * (1.1 - t), py + 6 * (1.1 - t)); ctx.stroke(); } }
    }
  } else {
    const g = ctx.createLinearGradient(0, 0, w * 0.7, h); g.addColorStop(0, '#9aa08e'); g.addColorStop(0.5, '#626759'); g.addColorStop(1, '#23261f');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(w * 0.06, base);
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 + i / 8); ctx.lineTo(w / 2 + Math.cos(a) * w * (0.4 + r() * 0.06), base + Math.sin(a) * h * (0.6 + r() * 0.25)); }
    ctx.closePath(); ctx.fill();
    if (real) for (let i = 0; i < 240; i++) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = r() < 0.4 ? 'rgba(96,120,56,.35)' : `rgba(${r() < 0.5 ? '20,20,18' : '200,200,180'},.16)`; ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 1 + r() * 6, 1 + r() * 3, r() * 3, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (sq) quantize(ctx, 0, kind !== 'tall' && kind !== 'fern');
  return el;
}

/** 그림자 여우만 여는 '짙은 그늘'. 길목에 고인 어둠이다 */
export function darkness(style: Style): HTMLCanvasElement {
  const real = style === 'real', k = real ? 1 : 0.25, [el, ctx] = canvas(230 * k, 200 * k), w = el.width, h = el.height, r = noiseRandom(9);
  for (let i = 0; i < 34; i++) {
    const x = w * (0.5 + (r() - 0.5) * 0.62), y = h * (0.92 - r() ** 1.3 * 0.62), s = w * (0.12 + r() * 0.13) * (1.2 - (0.92 - y / h) * 0.7);
    if (!real) { ctx.fillStyle = i % 4 ? '#15121d' : '#231c30'; ctx.beginPath(); ctx.ellipse(x, Math.min(y, h - s * 0.5), s * 0.8, s * 0.62, 0, 0, 7); ctx.fill(); continue; }
    const g = ctx.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, i % 5 ? 'rgba(8,8,20,.85)' : 'rgba(44,36,84,.6)'); g.addColorStop(1, 'rgba(8,8,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  if (!real) { quantize(ctx, 0); const im = ctx.getImageData(0, 0, w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot((x / w - 0.5) * 1.9, (y / h - 0.62) * 1.7) + bayer(x, y) * 0.5 > 0.86) im.data[(y * w + x) * 4 + 3] = 0; ctx.putImageData(im, 0, 0); }
  return el;
}
/** 부드러운 발밑 그림자 */
export function softShadow(): HTMLCanvasElement {
  const [el, ctx] = canvas(64, 64), g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, 'rgba(6,10,8,.62)'); g.addColorStop(1, 'rgba(6,10,8,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return el;
}

/** 싸움과 다른 화면의 숲 배경. 어두운 안쪽에서 빛이 드는 빈터로 이어진다 */
export function forestScene(style: Style): HTMLCanvasElement {
  const real = style === 'real', k = real ? 1 : 0.25, W = 1280 * k, H = 720 * k, [el, ctx] = canvas(W, H), r = noiseRandom(77);
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.66); sky.addColorStop(0, '#1d2f2c'); sky.addColorStop(0.5, '#52695a'); sky.addColorStop(1, '#a39d72');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(W * 0.54, H * 0.36, 0, W * 0.54, H * 0.36, W * 0.36); sun.addColorStop(0, 'rgba(255,238,180,.85)'); sun.addColorStop(1, 'rgba(255,238,180,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  const horizon = H * 0.61;
  for (let layer = 0; layer < 4; layer++) {
    const n = [26, 17, 10, 5][layer], tone = ([[116, 128, 104], [72, 86, 72], [44, 52, 44], [24, 28, 25]] as Rgb[])[layer], fw = [12, 22, 38, 74][layer] * k;
    for (let i = 0; i < n; i++) {
      let x = ((i + 0.2 + r() * 0.6) / n) * W;
      if (layer === 3) x = [0.02, 0.1, 0.9, 0.985, 0.955][i] * W;
      else if (layer === 2 && x > W * 0.3 && x < W * 0.72) continue;
      trunk(ctx, x, -10, horizon + H * [0.0, 0.015, 0.04, 0.09][layer], fw * (0.75 + r() * 0.5), r, tone);
      if (layer < 3) for (let b = 0; b < 3; b++) { const y = r() * H * 0.36, s = r() < 0.5 ? -1 : 1; ctx.strokeStyle = css(tone, 0.8); ctx.lineWidth = fw * 0.16; ctx.beginPath(); ctx.moveTo(x, y + fw); ctx.quadraticCurveTo(x + s * fw * 1.4, y, x + s * fw * (2 + r() * 2), y - fw * (1 + r())); ctx.stroke(); }
    }
    const haze = ctx.createLinearGradient(0, H * 0.2, 0, horizon); haze.addColorStop(0, 'rgba(170,176,130,0)'); haze.addColorStop(1, `rgba(196,190,140,${[0.4, 0.24, 0.1, 0][layer]})`);
    ctx.fillStyle = haze; ctx.fillRect(0, 0, W, horizon + H * 0.03);
  }
  // 땅
  const land = ctx.createLinearGradient(0, horizon, 0, H); land.addColorStop(0, '#7d8148'); land.addColorStop(0.16, '#4f6135'); land.addColorStop(0.45, '#26361f'); land.addColorStop(1, '#0f1714');
  ctx.fillStyle = land; ctx.beginPath(); ctx.moveTo(0, horizon + 8 * k); for (let x = 0; x <= W; x += 20 * k) ctx.lineTo(x, horizon + (noise(x / k / 130, 5) - 0.5) * 26 * k); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  for (let i = 0; i < (real ? 9000 : 700); i++) {
    const t = r() ** 1.4, y = horizon + t * (H - horizon), x = r() * W, len = (5 + t * 26) * k, light = Math.max(0.16, 1 - t * 1.6) * (1 - Math.abs(x / W - 0.54) * 0.7);
    ctx.strokeStyle = css(r() < 0.25 ? [176, 166, 88] : [108, 128, 62], light * (0.55 + r() * 0.75), real ? 0.7 : 1); ctx.lineWidth = real ? 0.8 + t * 1.6 : 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (r() - 0.5) * len * 0.4, y - len * 0.6, x + (r() - 0.5) * len, y - len); ctx.stroke();
  }
  // 머리 위 잎과 앞쪽 덤불
  const canopy: Dab[] = [], shade: Dab[] = [];
  for (let i = 0; i < (real ? 9000 : 1700); i++) { const x = r() * W, edge = H * (0.09 + noise(x / k / 90, 9) * 0.14 + Math.abs(x / W - 0.54) * 0.24), y = r() * edge; canopy.push({ x, y, z: -y, l: 0.12 + (y / edge) * 0.42 * (1 - Math.abs(x / W - 0.54)) }); }
  leaves(ctx, canopy, GREENS[0], 6 * k, r, !real);
  for (let i = 0; i < (real ? 2600 : 420); i++) { const side = r() < 0.5, x = (side ? r() ** 1.6 * 0.24 : 1 - r() ** 1.6 * 0.12) * W, y = horizon + H * 0.1 - r() * H * 0.16 * (1 - Math.min(1, side ? x / (W * 0.26) : (W - x) / (W * 0.14))); shade.push({ x, y, z: y, l: 0.18 + r() * 0.14 }); }
  leaves(ctx, shade, GREENS[1], 5 * k, r, !real);
  // 빛줄기
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) { const x = W * (0.3 + i * 0.075 + r() * 0.03), g = ctx.createLinearGradient(0, 0, 0, horizon * 1.05); g.addColorStop(0, 'rgba(255,232,160,.17)'); g.addColorStop(1, 'rgba(255,232,160,0)'); ctx.fillStyle = g; const w = (16 + r() * 34) * k; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w * 2 - W * 0.09, horizon * 1.05); ctx.lineTo(x - w - W * 0.09, horizon * 1.05); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(W * 0.54, H * 0.4, W * 0.24, W * 0.54, H * 0.45, W * 0.74); v.addColorStop(0, 'rgba(6,12,12,0)'); v.addColorStop(1, 'rgba(6,12,12,.72)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (!real) quantize(ctx, 24);
  return el;
}

/** 걸을 때 화면 가장자리를 어둡게 하는 막. 걷는 사람의 등불 둘레만 밝다 */
export function gloom(style: Style): HTMLCanvasElement {
  const k = unitOf(style), [el, ctx] = canvas(1280 * k, 720 * k), w = el.width, h = el.height;
  if (style === 'real') {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.58);
    g.addColorStop(0, 'rgba(8,14,20,0)'); g.addColorStop(0.55, 'rgba(8,14,20,.3)'); g.addColorStop(1, 'rgba(6,10,16,.82)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    return el;
  }
  const im = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = Math.hypot((x - w / 2) / w, (y - h / 2) / h * 0.8) * 1.75 - 0.52, o = (y * w + x) * 4;
    im.data[o] = 12; im.data[o + 1] = 14; im.data[o + 2] = 28;
    im.data[o + 3] = [0, 70, 130, 185][Math.max(0, Math.min(3, Math.floor(t * 4 + bayer(x, y) + 0.4)))];
  }
  ctx.putImageData(im, 0, 0);
  return el;
}
