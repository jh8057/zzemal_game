// 숲의 땅, 나무, 배경. 납작한 색면으로 그린 뒤 paint.ts의 ink()로 먹선과 그림자를 얹는다.
import { canvas, ink, INK, noise, noiseRandom, smooth, type Rgb } from './paint.ts';

/** 맵 한 칸의 화면 크기(1280×720 기준) */
export const TILE = 64;
type Ctx = CanvasRenderingContext2D;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: Rgb, a = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const shape = (ctx: Ctx, color: string, path: string, x = 0, y = 0, k = 1): void => { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.fillStyle = color; ctx.fill(new Path2D(path)); ctx.restore(); };
/** 붓으로 한 번 그은 자국: 가운데가 굵고 끝이 뾰족하다 */
function dash(ctx: Ctx, x: number, y: number, a: number, len: number, w: number): void {
  const c = Math.cos(a), s = Math.sin(a);
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + c * len * 0.5 - s * w, y + s * len * 0.5 + c * w, x + c * len, y + s * len);
  ctx.quadraticCurveTo(x + c * len * 0.5 + s * w * 0.4, y + s * len * 0.5 - c * w * 0.4, x, y); ctx.fill();
}

export const CHUNK = 8;
/** 땅 한 조각(8×8칸). 색면의 경계를 또렷하게 끊고 먹선으로 두른다 */
export function groundChunk(rows: string[], cx: number, cy: number, bridges: boolean): HTMLCanvasElement {
  const per = 40, size = CHUNK * per, k = TILE;
  const [el, ctx] = canvas(size, size), im = ctx.createImageData(size, size), d = im.data;
  const kind = (x: number, y: number, set: string) => (set.includes(rows[y]?.[x] ?? '#') ? 1 : 0);
  const field = (u: number, v: number, set: string): number => {
    const x = Math.floor(u - 0.5), y = Math.floor(v - 0.5), a = u - 0.5 - x, b = v - 0.5 - y;
    return (kind(x, y, set) * (1 - a) + kind(x + 1, y, set) * a) * (1 - b) + (kind(x, y + 1, set) * (1 - a) + kind(x + 1, y + 1, set) * a) * b;
  };
  const E = 0.035;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const u = cx * CHUNK + (px + 0.5) / per, v = cy * CHUNK + (py + 0.5) / per;
    const wu = u + (noise(u * 1.3, v * 1.3) - 0.5) * 1.1 + (noise(u * 4, v * 4 + 40) - 0.5) * 0.22, wv = v + (noise(u * 1.3 + 90, v * 1.3) - 0.5) * 1.1 + (noise(u * 4 + 30, v * 4) - 0.5) * 0.22;
    const wood = field(wu, wv, '#'), path = field(wu, wv, ':'), water = field(wu, wv, '~=');
    // 넓은 붓 자국: 가로로 누운 얼룩을 두세 단계로 끊는다
    const n = noise(u * 0.75, v * 1.5) * 0.65 + noise(u * 2.3, v * 4.6) * 0.35, m = noise(u * 0.4 + 9, v * 0.8 + 4) * 0.6 + noise(u * 1.8, v * 5) * 0.4;
    let c: Rgb = mix([20, 74, 78], [30, 104, 88], smooth(0.44, 0.44 + E, n));
    c = mix(c, [62, 140, 84], smooth(0.62, 0.62 + E, n));
    c = mix(c, [128, 176, 84], smooth(0.735, 0.735 + E, n) * 0.85);
    const way = smooth(0.42, 0.42 + E * 1.6, path), rimP = smooth(0.34, 0.34 + E, path) * (1 - way);
    c = mix(c, INK, rimP * 0.75);
    c = mix(c, mix(mix([112, 62, 92], [156, 88, 100], smooth(0.42, 0.42 + E, m)), [214, 138, 112], smooth(0.62, 0.62 + E, m)), way);
    const dark = smooth(0.4, 0.4 + E * 2, wood);
    c = mix(c, mix([16, 20, 44], [26, 40, 62], smooth(0.5, 0.5 + E, n)), dark);
    c = mix(c, INK, smooth(0.36, 0.4, wood) * (1 - dark) * 0.7);
    const wet = smooth(0.46, 0.46 + E, water), bank = smooth(0.3, 0.3 + E, water) * (1 - wet);
    c = mix(c, [40, 22, 52], bank);
    let sea: Rgb = mix([18, 62, 120], [24, 112, 150], smooth(0.45, 0.45 + E, m));
    sea = mix(sea, [70, 200, 196], smooth(0.68, 0.68 + E * 0.7, m));
    sea = mix(sea, [10, 34, 84], 1 - smooth(0.52, 0.62, water));
    c = mix(c, sea, wet);
    const o = (py * size + px) * 4;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  const [out, o] = canvas(CHUNK * k, CHUNK * k);
  o.imageSmoothingQuality = 'high'; o.drawImage(el, 0, 0, out.width, out.height);
  const r = noiseRandom(cx * 971 + cy * 7919 + 5);
  for (let i = 0; i < CHUNK * CHUNK * 3; i++) {
    const u = r() * CHUNK, v = r() * CHUNK, t = rows[Math.floor(cy * CHUNK + v)]?.[Math.floor(cx * CHUNK + u)] ?? '#', x = u * k, y = v * k, q = r();
    if (t === '.' || t === ',') {
      if (q < 0.5) { // 풀 포기: 먹으로 뿌리를 누르고 밝은 잎을 세운다
        o.fillStyle = css(INK, 0.8); for (const a of [-2.3, -1.6, -0.9]) dash(o, x, y + 1, a, 15 + r() * 6, 4.2);
        o.fillStyle = q < 0.1 ? '#ffb35a' : q < 0.3 ? '#a9dc6a' : '#4fb488'; for (const a of [-2.2, -1.6, -1]) dash(o, x, y, a, 12 + r() * 6, 2.6);
      } else if (q < 0.56) { o.fillStyle = css(INK, 0.85); o.beginPath(); o.ellipse(x, y, 5.5, 5, 0, 0, 7); o.fill(); o.fillStyle = r() < 0.5 ? '#ff6a8a' : '#ffd36a'; o.beginPath(); o.ellipse(x - 0.6, y - 1, 3.4, 3, 0, 0, 7); o.fill(); }
    } else if (t === ':' && q < 0.36) {
      const s = 4 + r() * 8; o.fillStyle = css(INK, 0.8); o.beginPath(); o.ellipse(x + 1, y + 2, s + 1.5, s * 0.6 + 1.5, 0, 0, 7); o.fill();
      o.fillStyle = r() < 0.4 ? '#f0b48a' : '#a8688a'; o.beginPath(); o.ellipse(x, y, s, s * 0.55, 0, 0, 7); o.fill();
    } else if (t === '#' && q < 0.4) { o.fillStyle = q < 0.1 ? '#c23a5a' : q < 0.2 ? '#d8703a' : '#1f5a62'; dash(o, x, y, r() * 6, 11, 4); }
  }
  if (bridges) for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) if (rows[cy * CHUNK + y]?.[cx * CHUNK + x] === '=') {
    const at = (dy: number) => rows[cy * CHUNK + y + dy]?.[cx * CHUNK + x] === '=', X0 = x * k, Y = y * k;
    for (let p = 0; p < 3; p++) {
      const w = k / 3, X = X0 + p * w, m = noise(cx * 80 + x * 3.3 + p * 1.7, 3);
      o.fillStyle = css(INK); o.fillRect(X, Y, w + 1, k);
      o.fillStyle = m > 0.62 ? '#e09a5a' : m > 0.4 ? '#b8693f' : '#8a4540'; o.fillRect(X + 1.5, Y, w - 3, k);
      o.fillStyle = 'rgba(255,220,150,.5)'; o.fillRect(X + 1.5, Y, 2.5, k);
      o.fillStyle = css(INK, 0.7); for (let g = 0; g < 2; g++) dash(o, X + 5 + r() * (w - 9), Y + r() * k * 0.5, 1.57, 14 + r() * 20, 2);
    }
    for (const side of [-1, 1]) if (!at(side)) { const yy = side < 0 ? Y : Y + k - 11; o.fillStyle = css(INK); o.fillRect(X0, yy - 2, k, 15); o.fillStyle = '#6a3048'; o.fillRect(X0, yy + 1, k, 9); o.fillStyle = '#ffb35a'; o.fillRect(X0, yy + 1, k, 2.5); }
  }
  return out;
}

// ── 나무 ──
export type Flora = 'oak' | 'pine' | 'dead' | 'bush' | 'fern' | 'rock' | 'tall';
export const FLORA: Record<Flora, { w: number; h: number; n: number }> = {
  oak: { w: 224, h: 270, n: 5 }, pine: { w: 176, h: 300, n: 3 }, dead: { w: 180, h: 230, n: 2 },
  bush: { w: 116, h: 78, n: 4 }, fern: { w: 90, h: 58, n: 2 }, rock: { w: 88, h: 64, n: 2 }, tall: { w: 72, h: 54, n: 3 },
};
const LEAVES: [Rgb, Rgb, Rgb][] = [
  [[18, 82, 88], [28, 128, 104], [120, 196, 96]], [[22, 60, 104], [28, 104, 128], [84, 196, 168]], [[104, 28, 78], [190, 44, 78], [255, 128, 84]],
  [[24, 92, 72], [52, 146, 80], [186, 214, 92]], [[126, 44, 62], [222, 92, 50], [255, 188, 84]],
];
/** 잎 뭉치: 물결치는 가장자리의 덩어리 하나 */
function clump(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, r: () => number, lobes = 9): void {
  ctx.fillStyle = color; ctx.beginPath();
  const p = r() * 6;
  for (let i = 0; i <= lobes; i++) {
    const a = p + (i / lobes) * 6.2832, b = p + ((i - 0.5) / lobes) * 6.2832, k = 1.22 + r() * 0.1;
    const X = x + Math.cos(a) * rx, Y = y + Math.sin(a) * ry;
    if (i) ctx.quadraticCurveTo(x + Math.cos(b) * rx * k, y + Math.sin(b) * ry * k, X, Y); else ctx.moveTo(X, Y);
  }
  ctx.fill();
}
export function flora(kind: Flora, seed: number): HTMLCanvasElement {
  const { w, h } = FLORA[kind], S = 1.35, [el, ctx] = canvas(w * S, h * S), r = noiseRandom(seed * 131 + kind.length * 17 + kind.charCodeAt(0)), base = h - 7;
  ctx.scale(S, S);
  const bark = seed % 2 ? '#5c4a78' : '#7a4a5c', cut = seed % 2 ? '#8a72a0' : '#b0705c';
  const trunk = (x: number, top: number, t: number) => {
    const lean = (r() - 0.5) * t * 1.4;
    shape(ctx, bark, `M${x - t * 0.4 + lean} ${top}C${x - t * 0.7} ${(top + base) / 2} ${x - t * 0.4} ${base - t * 1.3} ${x - t * 1.7} ${base}L${x - t * 0.6} ${base - t * 0.25}L${x - t * 0.2} ${base + 3}L${x + t * 0.35} ${base - t * 0.25}L${x + t * 1.8} ${base}C${x + t * 0.5} ${base - t * 1.3} ${x + t * 0.3} ${(top + base) / 2} ${x + t * 0.5 + lean} ${top}Z`);
    ctx.fillStyle = cut; for (let i = 0; i < 4; i++) dash(ctx, x - t * 0.2 + r() * t * 0.4, top + 14 + r() * (base - top) * 0.6, 1.5, 24 + r() * 16, t * 0.12);
  };
  const leafy = (tone: [Rgb, Rgb, Rgb], list: [number, number, number, number, number][]) => {
    for (const [x, y, rx, ry, l] of list) clump(ctx, x, y, rx, ry, css(l < 0.5 ? mix(tone[0], tone[1], l * 2) : mix(tone[1], tone[2], l * 1.1 - 0.55)), r);
    // 잎 끝의 밝은 붓 자국
    for (const [x, y, rx, ry, l] of list) if (l > 0.35) { ctx.fillStyle = css(tone[2]); for (let i = 0; i < 9; i++) { const a = 3.1 + r() * 1.7, k = 0.45 + r() * 0.42; dash(ctx, x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, a + 1.4 + (r() - 0.5) * 0.6, 9 + r() * 7, 3.4); } }
  };
  let unit = 1.5, round = 12;
  if (kind === 'oak') {
    trunk(w / 2, h * 0.45, 17);
    ctx.strokeStyle = bark; ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(w / 2, h * 0.62); ctx.quadraticCurveTo(w * 0.4, h * 0.55, w * 0.3, h * 0.44); ctx.moveTo(w / 2, h * 0.58); ctx.quadraticCurveTo(w * 0.62, h * 0.54, w * 0.7, h * 0.43); ctx.stroke();
    const j = () => (r() - 0.5) * 12;
    leafy(LEAVES[seed % 5], [[w * 0.5 + j(), h * 0.33, w * 0.33, h * 0.2, 0], [w * 0.75, h * 0.37 + j(), w * 0.18, h * 0.12, 0.1], [w * 0.24, h * 0.38 + j(), w * 0.17, h * 0.12, 0.25], [w * 0.64 + j(), h * 0.22, w * 0.21, h * 0.135, 0.5], [w * 0.36 + j(), h * 0.21, w * 0.23, h * 0.14, 0.78], [w * 0.5 + j(), h * 0.38, w * 0.2, h * 0.09, 0.36]]);
  } else if (kind === 'pine') {
    trunk(w / 2, h * 0.5, 13);
    const tone = LEAVES[[1, 0, 1][seed % 3]];
    for (let lv = 4; lv >= 0; lv--) {
      const y = h * (0.045 + lv * 0.165), half = w * (0.15 + lv * 0.073), low = y + h * 0.26, c = mix(tone[0], tone[1], 0.25 + (4 - lv) * 0.19);
      ctx.fillStyle = css(c); ctx.beginPath(); ctx.moveTo(w / 2 + (r() - 0.5) * 8, y);
      const n = 4 + lv; ctx.quadraticCurveTo(w / 2 + half * 0.35, low - h * 0.09, w / 2 + half, low);
      for (let i = 1; i <= n; i++) { const X = w / 2 + half - (2 * half * i) / n; ctx.quadraticCurveTo(X + half / n * 1.1, low + 4, X + half / n * 0.7, low - h * 0.03); ctx.lineTo(X, low + (i === n ? 0 : 5 + r() * 4)); }
      ctx.quadraticCurveTo(w / 2 - half * 0.35, low - h * 0.09, w / 2, y); ctx.fill();
      ctx.fillStyle = css(tone[2]); for (let i = 0; i < 4 + lv; i++) { const t = r() * 0.75; dash(ctx, w / 2 - half * t * 0.95 + 3, y + h * 0.05 + t * h * 0.17, 2.2, 11 + r() * 8, 3); }
    }
    round = 9;
  } else if (kind === 'dead') {
    trunk(w / 2, h * 0.36, 15); ctx.strokeStyle = bark; ctx.lineCap = 'round';
    const limb = (x: number, y: number, a: number, len: number, t: number): void => { if (t < 2.2) return; const X = x + Math.cos(a) * len, Y = y + Math.sin(a) * len; ctx.lineWidth = t; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a + 0.4) * len * 0.5, y + Math.sin(a + 0.4) * len * 0.5, X, Y); ctx.stroke(); limb(X, Y, a - 0.35 - r() * 0.4, len * 0.74, t * 0.6); limb(X, Y, a + 0.3 + r() * 0.5, len * 0.7, t * 0.58); };
    for (const a of [-2.35, -1.5, -0.8]) limb(w / 2, h * 0.42, a, h * 0.16, 12);
    round = 6;
  } else if (kind === 'bush') {
    leafy(LEAVES[[0, 3, 1, 2][seed % 4]], [[w * 0.5, h * 0.62, w * 0.36, h * 0.3, 0], [w * 0.74, h * 0.64, w * 0.18, h * 0.22, 0.2], [w * 0.29, h * 0.58, w * 0.2, h * 0.26, 0.55], [w * 0.52, h * 0.44, w * 0.22, h * 0.25, 0.85]]);
    round = 8; unit = 1.35;
  } else if (kind === 'rock') {
    shape(ctx, '#5a6a92', `M8 ${base}L12 ${h * 0.5}L30 ${h * 0.2}L52 ${h * 0.1}L72 ${h * 0.34}L82 ${base}Z`); shape(ctx, '#8aa6bc', `M12 ${h * 0.5}L30 ${h * 0.2}L52 ${h * 0.1}L46 ${h * 0.42}L24 ${h * 0.56}Z`); shape(ctx, '#3a4270', `M46 ${h * 0.42}L52 ${h * 0.1}L72 ${h * 0.34}L82 ${base}H54Z`);
    round = 5;
  } else {
    const fern = kind === 'fern', tone = fern ? LEAVES[seed % 2] : seed === 1 ? LEAVES[4] : LEAVES[3];
    for (let i = 0; i < (fern ? 11 : 13); i++) {
      const a = fern ? -Math.PI * (0.06 + (i / 10) * 0.88) : -Math.PI / 2 + (r() - 0.5) * 0.7, x0 = fern ? w / 2 : w * (0.14 + r() * 0.72), len = h * (0.6 + r() * 0.26);
      ctx.fillStyle = css(i % 3 ? tone[1] : tone[2]); dash(ctx, x0, base, a, len * (fern ? 1 + Math.abs(Math.cos(a)) * 0.35 : 1), fern ? 8 : 5);
    }
    round = 4; unit = 1.1;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ink(ctx, { unit, round, rim: seed % 2 ? [176, 78, 84] : [58, 150, 158], line: kind === 'tall' || kind === 'fern' ? 0.8 : 1.15, dark: 0.06 });
  return el;
}

/** 그림자 여우만 여는 '짙은 그늘'. 길목에 고인 어둠이 혀처럼 솟는다 */
export function darkness(): HTMLCanvasElement {
  const [el, ctx] = canvas(330, 290), r = noiseRandom(9);
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 9 - layer; i++) {
    const x = 44 + layer * 14 + (i / (8 - layer)) * (242 - layer * 28), H = (120 + r() * 120) * (1 - Math.abs(x - 165) / 260) * (1 - layer * 0.2), w = 30 + r() * 12;
    ctx.fillStyle = ['#7a3cc8', '#2c1450', '#0d0714'][layer];
    ctx.beginPath(); ctx.moveTo(x - w, 276); ctx.bezierCurveTo(x - w, 276 - H * 0.5, x + w * 0.2, 276 - H * 0.5, x - w * 0.1, 276 - H); ctx.bezierCurveTo(x + w * 1.1, 276 - H * 0.6, x + w * 0.9, 276 - H * 0.3, x + w, 276); ctx.fill();
  }
  ctx.fillStyle = '#0d0714'; ctx.beginPath(); ctx.ellipse(165, 272, 146, 17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c89aff'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(70 + r() * 190, 60 + r() * 150, 1.5 + r() * 3, 0, 7); ctx.fill(); }
  return el;
}
/** 발밑 그림자 */
export function softShadow(): HTMLCanvasElement {
  const [el, ctx] = canvas(64, 64), g = ctx.createRadialGradient(32, 32, 18, 32, 32, 32);
  g.addColorStop(0, 'rgba(13,7,20,.66)'); g.addColorStop(1, 'rgba(13,7,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return el;
}

/** 싸움과 다른 화면의 숲 배경. 불타는 저녁 빛을 등진 검은 나무들 */
export function forestScene(): HTMLCanvasElement {
  const W = 1280, H = 720, [el, ctx] = canvas(W, H), r = noiseRandom(41), sx = W * 0.5, sy = H * 0.33, horizon = H * 0.5;
  const put = (draw: (c: Ctx) => void, o: Parameters<typeof ink>[1]) => { const [a, c] = canvas(W, H); draw(c); ink(c, o); ctx.drawImage(a, 0, 0); };
  // 하늘: 둥근 빛의 띠를 끊어서 겹친다
  ctx.fillStyle = '#1c1448'; ctx.fillRect(0, 0, W, H);
  (['#38205f', '#6a2470', '#a82f68', '#e0553e', '#ff8a3c', '#ffc45a', '#ffeaa0'] as const).forEach((c, i) => {
    const R = [640, 520, 410, 310, 220, 140, 78][i]; ctx.fillStyle = c; ctx.beginPath();
    for (let a = 0; a <= 72; a++) { const t = (a / 72) * 6.2832, q = R * (1 + (noise(Math.cos(t) * 3 + i * 9 + 20, Math.sin(t) * 3 + 20) - 0.5) * 0.34); ctx.lineTo(sx + Math.cos(t) * q * 1.12, sy + Math.sin(t) * q * 0.86); }
    ctx.fill();
  });
  // 멀리 있는 숲: 안개 속 색면, 가까울수록 어둡다
  const stem = (c: Ctx, x: number, t: number, color: string, foot: number) => {
    const b = (r() - 0.5) * t * 2.4;
    shape(c, color, `M${x - t * 0.6 + b} -10C${x - t * 0.3} ${foot * 0.35} ${x - t * 0.9} ${foot * 0.7} ${x - t * 1.9} ${foot}H${x + t * 2}C${x + t * 0.7} ${foot * 0.7} ${x + t * 0.8} ${foot * 0.35} ${x + t * 0.7 + b} -10Z`);
    for (let i = 0; i < 3; i++) { const y = foot * (0.12 + r() * 0.4), s = r() < 0.5 ? -1 : 1, l = t * (2 + r() * 3); shape(c, color, `M${x} ${y + t * 0.7}Q${x + s * l * 0.5} ${y + t * 0.2} ${x + s * l} ${y - t * (1 + r())}Q${x + s * l * 0.5} ${y - t * 0.4} ${x} ${y - t * 0.2}Z`); }
  };
  for (const [n, t, color, foot, gap] of [[15, 8, '#c2466a', 6, 0.02], [11, 14, '#7c2c70', 16, 0.05], [9, 22, '#42205e', 34, 0.17]] as const)
    for (let i = 0; i < n; i++) { const x = ((i + 0.2 + r() * 0.6) / n) * W; if (Math.abs(x - sx) < W * gap) continue; stem(ctx, x, t * (0.75 + r() * 0.5), color, horizon + foot); }
  // 땅
  put((c) => {
    c.fillStyle = '#1d6a62'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, horizon + 6 + (noise(x / 120, 5) - 0.5) * 30); c.lineTo(W, H); c.fill();
    for (let i = 0; i < 150; i++) { const t = r(), y = horizon + 22 + t * (H - horizon), x = r() * W, near = Math.abs(x - sx) / W; c.fillStyle = near < 0.3 && t < 0.4 ? (r() < 0.45 ? '#ffb35a' : '#a4c85a') : r() < 0.5 ? '#2f8c6c' : '#164c58'; c.beginPath(); c.ellipse(x, y, 30 + t * 90 * r() + 20, 3 + t * 9, 0, 0, 7); c.fill(); }
  }, { unit: 1.5, round: 5, line: 0.8, dark: -0.12 });
  for (let i = 0; i < 260; i++) { const t = r() ** 1.3, y = horizon + 14 + t * (H - horizon), x = r() * W, s = 0.6 + t * 1.5; for (const [col, k] of [[css(INK, 0.9), 1.25], [t < 0.35 && Math.abs(x - sx) < 380 ? '#ffc86a' : '#3fa880', 1]] as const) { ctx.fillStyle = col; for (const a of [-2.3, -1.6, -0.9]) dash(ctx, x, y, a, 15 * s * k, 3 * s * k); } }
  // 앞쪽의 큰 나무와 덤불이 화면을 감싼다
  put((c) => { for (const [x, t] of [[36, 46], [1236, 52], [196, 24], [1112, 22]]) { stem(c, x, t, '#4a3a78', horizon + t * 1.6); c.fillStyle = '#8a5aa0'; for (let i = 0; i < 9; i++) dash(c, x + (r() - 0.6) * t * 0.8, 60 + r() * 330, 1.55, 40 + r() * 40, t * 0.07); } }, { unit: 2.2, round: 12, rim: [255, 120, 60], dark: 0.14 });
  put((c) => {
    const tone = LEAVES[0], warm = LEAVES[2];
    for (let i = 0; i < 40; i++) { const x = (i / 39) * W, e = Math.abs(x - sx) / sx, y = 6 + e * e * 96 + r() * 26, T = i % 7 === 3 ? warm : tone; clump(c, x, y, 58 + r() * 26, 40 + e * 34, css(mix(T[0], T[1], r())), r); }
    for (const [x, y, k] of [[20, 470, 1.2], [96, 494, 0.9], [1262, 474, 1.2], [1186, 498, 0.8]]) { clump(c, x, y, 78 * k, 54 * k, css(LEAVES[1][0]), r); clump(c, x - 14, y - 16, 50 * k, 34 * k, css(LEAVES[1][1]), r); }
  }, { unit: 2, round: 10, rim: [255, 140, 70], dark: 0.12 });
  // 빛줄기와 불티
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) { const x = W * (0.3 + i * 0.075), w = 18 + r() * 40; const g = ctx.createLinearGradient(0, 40, 0, horizon + 60); g.addColorStop(0, 'rgba(255,170,90,.26)'); g.addColorStop(1, 'rgba(255,120,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w * 2 - 110, horizon + 60); ctx.lineTo(x - w - 110, horizon + 60); ctx.fill(); }
  for (let i = 0; i < 70; i++) { ctx.fillStyle = r() < 0.6 ? '#ff9a4a' : '#ffe08a'; dash(ctx, r() * W, r() * H * 0.8, -1 - r(), 3 + r() * 7, 1.6); }
  ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(sx, H * 0.42, W * 0.26, sx, H * 0.45, W * 0.72); v.addColorStop(0, 'rgba(13,7,20,0)'); v.addColorStop(1, 'rgba(13,7,20,.78)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  return el;
}

/** 걸을 때 화면 가장자리를 덮는 보랏빛 어둠. 걷는 사람의 등불 둘레만 밝다 */
export function gloom(): HTMLCanvasElement {
  const [el, ctx] = canvas(640, 360), g = ctx.createRadialGradient(320, 180, 90, 320, 180, 390);
  g.addColorStop(0, 'rgba(20,8,52,0)'); g.addColorStop(0.5, 'rgba(20,8,52,.3)'); g.addColorStop(1, 'rgba(13,5,34,.88)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
  return el;
}
