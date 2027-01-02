// 정령계의 땅, 나무와 수정, 배경. 납작한 색면으로 그린 뒤 paint.ts의 ink()로 먹선과 그림자를 얹는다.
import { canvas, ink, INK, noise, noiseRandom, smooth, type Rgb } from './paint.ts';

/** 맵 한 칸의 화면 크기(1280×720 기준) */
export const TILE = 64;
export type Ctx = CanvasRenderingContext2D;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c: Rgb, a = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const shape = (ctx: Ctx, color: string, path: string, x = 0, y = 0, k = 1): void => { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.fillStyle = color; ctx.fill(new Path2D(path)); ctx.restore(); };
/** 붓으로 한 번 그은 자국: 가운데가 굵고 끝이 뾰족하다 */
export function dash(ctx: Ctx, x: number, y: number, a: number, len: number, w: number): void {
  const c = Math.cos(a), s = Math.sin(a);
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + c * len * 0.5 - s * w, y + s * len * 0.5 + c * w, x + c * len, y + s * len);
  ctx.quadraticCurveTo(x + c * len * 0.5 + s * w * 0.4, y + s * len * 0.5 - c * w * 0.4, x, y); ctx.fill();
}

export const CHUNK = 8;
/** 챕터마다 다른 땅의 색. 글자 지도의 뜻(# . , : ~ =)은 모든 챕터가 같다 */
export interface Land {
  grass: [Rgb, Rgb, Rgb]; glade: Rgb; path: [Rgb, Rgb, Rgb]; wood: [Rgb, Rgb]; bank: Rgb;
  water: [Rgb, Rgb, Rgb, Rgb]; // 바탕, 물결, 반짝임, 물가
  blade: [string, string, string]; bud: string[]; pebble: [string, string]; spark: [string, string, string];
  plank: [string, string, string]; rail: [string, string];
}
export const FOREST_LAND: Land = {
  grass: [[40, 38, 104], [48, 66, 138], [60, 122, 160]], glade: [128, 212, 200], path: [[126, 108, 178], [170, 150, 212], [226, 212, 246]], wood: [[12, 10, 36], [26, 20, 64]], bank: [88, 70, 160],
  water: [[28, 56, 170], [36, 122, 220], [150, 240, 246], [20, 24, 104]],
  blade: ['#ffc0ee', '#9ff5d8', '#6a9cf0'], bud: ['#ff8a5a', '#9ff5d0', '#d8f07a', '#8ad4ff'], pebble: ['#f4eaff', '#9a88cc'], spark: ['#ffe9a0', '#a8e8ff', '#6a5cc0'],
  plank: ['#c4ecff', '#84b0ec', '#5c74c8'], rail: ['#3a3488', '#ffb35a'],
};
/** 땅 한 조각(8×8칸). 색면의 경계를 또렷하게 끊고 먹선으로 두른다 */
export function groundChunk(rows: string[], cx: number, cy: number, bridges: boolean, land: Land = FOREST_LAND): HTMLCanvasElement {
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
    let c: Rgb = mix(land.grass[0], land.grass[1], smooth(0.44, 0.44 + E, n));
    c = mix(c, land.grass[2], smooth(0.62, 0.62 + E, n));
    c = mix(c, land.glade, smooth(0.735, 0.735 + E, n) * 0.85);
    const way = smooth(0.42, 0.42 + E * 1.6, path), rimP = smooth(0.34, 0.34 + E, path) * (1 - way);
    c = mix(c, INK, rimP * 0.75);
    c = mix(c, mix(mix(land.path[0], land.path[1], smooth(0.42, 0.42 + E, m)), land.path[2], smooth(0.62, 0.62 + E, m)), way);
    const dark = smooth(0.4, 0.4 + E * 2, wood);
    c = mix(c, mix(land.wood[0], land.wood[1], smooth(0.5, 0.5 + E, n)), dark);
    c = mix(c, INK, smooth(0.36, 0.4, wood) * (1 - dark) * 0.7);
    const wet = smooth(0.46, 0.46 + E, water), bank = smooth(0.3, 0.3 + E, water) * (1 - wet);
    c = mix(c, land.bank, bank);
    let sea: Rgb = mix(land.water[0], land.water[1], smooth(0.45, 0.45 + E, m));
    sea = mix(sea, land.water[2], smooth(0.68, 0.68 + E * 0.7, m));
    sea = mix(sea, land.water[3], 1 - smooth(0.52, 0.62, water));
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
        o.fillStyle = q < 0.1 ? land.blade[0] : q < 0.3 ? land.blade[1] : land.blade[2]; for (const a of [-2.2, -1.6, -1]) dash(o, x, y, a, 12 + r() * 6, 2.6);
      } else if (q < 0.56) { o.fillStyle = css(INK, 0.85); o.beginPath(); o.ellipse(x, y, 5.5, 5, 0, 0, 7); o.fill(); o.fillStyle = land.bud[Math.floor(r() * 4)]; o.beginPath(); o.ellipse(x - 0.6, y - 1, 3.4, 3, 0, 0, 7); o.fill(); }
    } else if (t === ':' && q < 0.36) {
      const s = 4 + r() * 8; o.fillStyle = css(INK, 0.8); o.beginPath(); o.ellipse(x + 1, y + 2, s + 1.5, s * 0.6 + 1.5, 0, 0, 7); o.fill();
      o.fillStyle = r() < 0.4 ? land.pebble[0] : land.pebble[1]; o.beginPath(); o.ellipse(x, y, s, s * 0.55, 0, 0, 7); o.fill();
    } else if (t === '#' && q < 0.4) { const s = 0.8 + r() * 1.8; o.fillStyle = q < 0.08 ? land.spark[0] : q < 0.2 ? land.spark[1] : land.spark[2]; o.fillRect(x - s / 2, y - s * 2, s, s * 4); o.fillRect(x - s * 2, y - s / 2, s * 4, s); }
  }
  if (bridges) for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) if (rows[cy * CHUNK + y]?.[cx * CHUNK + x] === '=') {
    const at = (dy: number) => rows[cy * CHUNK + y + dy]?.[cx * CHUNK + x] === '=', X0 = x * k, Y = y * k;
    for (let p = 0; p < 3; p++) {
      const w = k / 3, X = X0 + p * w, m = noise(cx * 80 + x * 3.3 + p * 1.7, 3);
      o.fillStyle = css(INK); o.fillRect(X, Y, w + 1, k);
      o.fillStyle = m > 0.62 ? land.plank[0] : m > 0.4 ? land.plank[1] : land.plank[2]; o.fillRect(X + 1.5, Y, w - 3, k);
      o.fillStyle = 'rgba(255,255,255,.6)'; o.fillRect(X + 1.5, Y, 2.5, k);
      o.fillStyle = css(INK, 0.7); for (let g = 0; g < 2; g++) dash(o, X + 5 + r() * (w - 9), Y + r() * k * 0.5, 1.57, 14 + r() * 20, 2);
    }
    for (const side of [-1, 1]) if (!at(side)) { const yy = side < 0 ? Y : Y + k - 11; o.fillStyle = css(INK); o.fillRect(X0, yy - 2, k, 15); o.fillStyle = land.rail[0]; o.fillRect(X0, yy + 1, k, 9); o.fillStyle = land.rail[1]; o.fillRect(X0, yy + 1, k, 2.5); }
  }
  return out;
}

// ── 나무 ──
export type Flora = 'oak' | 'pine' | 'dead' | 'bush' | 'fern' | 'rock' | 'tall';
export const FLORA: Record<Flora, { w: number; h: number; n: number }> = {
  oak: { w: 224, h: 270, n: 5 }, pine: { w: 176, h: 300, n: 3 }, dead: { w: 180, h: 230, n: 2 },
  bush: { w: 116, h: 78, n: 4 }, fern: { w: 90, h: 58, n: 2 }, rock: { w: 88, h: 64, n: 2 }, tall: { w: 72, h: 54, n: 3 },
};
/** 정령계의 잎은 원소의 빛을 띤다: 물, 바람, 밤, 땅, 불 */
export const LEAVES: [Rgb, Rgb, Rgb][] = [
  [[30, 44, 130], [44, 108, 204], [150, 226, 255]], [[18, 76, 110], [36, 158, 160], [176, 255, 218]], [[72, 30, 128], [150, 62, 196], [255, 166, 236]],
  [[28, 82, 84], [72, 158, 92], [220, 244, 120]], [[112, 34, 92], [222, 82, 84], [255, 208, 110]],
];
/** 수정 하나: 밝은 면과 어두운 면을 나눈 길쭉한 결정 */
export function crystal(ctx: Ctx, x: number, y: number, a: number, len: number, w: number, tone: [Rgb, Rgb, Rgb]): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  for (const [c, p] of [[tone[1], [[-w, 0], [-w * 0.9, -len * 0.72], [0, -len], [w * 0.9, -len * 0.66], [w, 0]]], [tone[0], [[w * 0.15, 0], [w * 0.25, -len * 0.6], [0, -len], [w * 0.9, -len * 0.66], [w, 0]]], [tone[2], [[-w * 0.9, -len * 0.72], [0, -len], [w * 0.25, -len * 0.6], [-w * 0.35, -len * 0.5]]]] as [Rgb, [number, number][]][]) {
    ctx.fillStyle = css(c); ctx.beginPath(); for (const [u, v] of p) ctx.lineTo(u, v); ctx.fill();
  }
  ctx.restore();
}
/** 잎 뭉치: 물결치는 가장자리의 덩어리 하나 */
export function clump(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, r: () => number, lobes = 9): void {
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
  const bark = seed % 2 ? '#6a5cb0' : '#8a78c8', cut = seed % 2 ? '#a89ae8' : '#d0c4ff';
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
    // 솟은 수정 무리
    const tone = LEAVES[[0, 1, 2][seed % 3]];
    for (const [x, a, l, t] of [[0.34, -0.3, 0.62, 19], [0.68, 0.34, 0.56, 18], [0.5, 0.03, 0.95, 25], [0.28, -0.62, 0.34, 13], [0.74, 0.7, 0.32, 13], [0.42, -0.12, 0.44, 15], [0.6, 0.16, 0.38, 14]]) crystal(ctx, w * x, base, a + (r() - 0.5) * 0.08, h * l * (0.92 + r() * 0.1), t, tone);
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
    const tone = LEAVES[[1, 2][seed % 2]];
    for (const [x, a, l, t] of [[0.3, -0.5, 0.55, 10], [0.7, 0.5, 0.6, 10], [0.5, 0, 0.84, 13], [0.38, -0.15, 0.45, 9]]) crystal(ctx, w * x, base, a, h * l, t, tone);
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
  ink(ctx, { unit, round, rim: seed % 2 ? [150, 110, 230] : [80, 170, 220], line: kind === 'tall' || kind === 'fern' ? 0.8 : 1.15, dark: 0.06 });
  return el;
}

/** 그늘만 여는 '짙은 그늘'. 길목에 고인 어둠이 혀처럼 솟는다 */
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

/** 싸움과 다른 화면의 배경. 네 원소의 별이 도는 큰 달 아래, 떠 있는 섬과 수정이 선 정령계 */
export function realmScene(): HTMLCanvasElement {
  const W = 1280, H = 720, [el, ctx] = canvas(W, H), r = noiseRandom(41), sx = W * 0.5, sy = H * 0.31, horizon = H * 0.5;
  const put = (draw: (c: Ctx) => void, o: Parameters<typeof ink>[1]) => { const [a, c] = canvas(W, H); draw(c); ink(c, o); ctx.drawImage(a, 0, 0); };
  const blob = (x: number, y: number, R: number, color: string, k: number) => { ctx.fillStyle = color; ctx.beginPath(); for (let a = 0; a <= 72; a++) { const t = (a / 72) * 6.2832, q = R * (1 + (noise(Math.cos(t) * 3 + k * 9 + 20, Math.sin(t) * 3 + 20) - 0.5) * 0.3); ctx.lineTo(x + Math.cos(t) * q * 1.2, y + Math.sin(t) * q * 0.84); } ctx.fill(); };
  // 하늘: 밤빛의 띠를 끊어서 겹친다
  ctx.fillStyle = '#120e3a'; ctx.fillRect(0, 0, W, H);
  (['#1c1a5c', '#2a2c86', '#3550b0', '#3f80cc', '#62b4dc'] as const).forEach((c, i) => blob(sx, sy, [640, 510, 390, 280, 205][i], c, i));
  for (let i = 0; i < 150; i++) { const x = r() * W, y = r() * horizon, s = 0.6 + r() * 1.8; ctx.fillStyle = r() < 0.3 ? '#ffe9a0' : '#d8f2ff'; ctx.fillRect(x - s / 2, y - s * 2, s, s * 4); ctx.fillRect(x - s * 2, y - s / 2, s * 4, s); }
  // 오로라: 아래가 또렷하고 위로 흩어지는 빛의 천
  ctx.globalCompositeOperation = 'lighter';
  for (const [y0, hue, amp, seed] of [[150, '110,255,206', 46, 3], [96, '180,120,255', 58, 8], [214, '90,190,255', 34, 15]] as const) for (let x = 0; x < W; x += 5) {
    const y = y0 + Math.sin(x / 170 + seed) * amp + Math.sin(x / 67 + seed * 2) * amp * 0.3, h = 90 + noise(x / 26, seed) * 120, a = 0.1 + noise(x / 60, seed + 5) * 0.3, g = ctx.createLinearGradient(0, y - h, 0, y);
    g.addColorStop(0, `rgba(${hue},0)`); g.addColorStop(1, `rgba(${hue},${a})`); ctx.fillStyle = g; ctx.fillRect(x, y - h, 5, h);
  }
  ctx.globalCompositeOperation = 'source-over';
  // 큰 달과 그 둘레를 도는 네 원소의 별
  for (const [R, c] of [[134, '#a8e4f0'], [118, '#dcfaf4'], [98, '#fbfff0']] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(140,200,220,.5)'; for (const [x, y, q] of [[-44, -28, 20], [30, 36, 26], [46, -46, 12], [-20, 54, 11]]) { ctx.beginPath(); ctx.ellipse(sx + x, sy + y, q, q * 0.8, 0, 0, 7); ctx.fill(); }
  for (const [c, w] of [['#120e3a', 9], ['#f0fcff', 4]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(sx, sy, 262, 158, 0, 0, 7); ctx.stroke(); }
  for (const [t, c, d] of [[2.86, '#ff7a3a', '#a8242c'], [2.12, '#8cf2cc', '#1f8a84'], [1.02, '#c8e860', '#6a7a24'], [0.28, '#5ab0ff', '#2448b8']] as const) {
    const x = sx + Math.cos(t) * 262, y = sy - Math.sin(t) * 158;
    const g = ctx.createRadialGradient(x, y, 4, x, y, 60); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = 0.55; ctx.fillStyle = g; ctx.fillRect(x - 60, y - 60, 120, 120); ctx.globalAlpha = 1;
    for (const [R, f] of [[21, '#120e3a'], [17, d]] as const) { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); }
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - 3, y - 3, 12.5, 0, 7); ctx.fill(); ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.ellipse(x - 7, y - 8, 4.5, 3, -0.6, 0, 7); ctx.fill();
  }
  // 멀리 선 수정 봉우리
  for (const [n, color, foot, top] of [[22, '#4468bc', 8, 110], [16, '#2f3f94', 18, 150]] as const) for (let i = 0; i < n; i++) {
    const x = ((i + r()) / n) * W, e = Math.min(1, Math.abs(x - sx) / 420), h = top * (0.25 + e * (0.5 + r() * 0.6)), w = 12 + r() * 20;
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x - w, horizon + foot); ctx.lineTo(x - w * 0.6, horizon - h * 0.7); ctx.lineTo(x + w * 0.1, horizon - h); ctx.lineTo(x + w * 0.8, horizon - h * 0.6); ctx.lineTo(x + w, horizon + foot); ctx.fill();
  }
  // 떠 있는 섬. 가장자리에서 빛나는 물이 떨어진다
  const isle = (c: Ctx, x: number, y: number, k: number, tone: [Rgb, Rgb, Rgb]) => {
    c.fillStyle = '#9ce8ff'; c.fillRect(x + 34 * k, y, 9 * k, 120 * k); c.fillStyle = '#f0fcff'; c.fillRect(x + 36 * k, y, 3 * k, 104 * k);
    shape(c, '#5a4c9a', 'M-90 0L-62 40L-40 46L-22 92L4 62L30 82L48 38L92 0Z', x, y, k); shape(c, '#8a7ccc', 'M-90 0L-62 40L-40 46L-22 92L-10 30L0 0Z', x, y, k);
    shape(c, css(tone[1]), 'M-98 2C-80 -18 -40 -22 0 -20S84 -18 100 2C70 14 40 6 20 14C-10 6 -40 18 -60 8C-76 12 -90 10 -98 2Z', x, y, k);
    for (const [u, a, l, w] of [[-44, -0.3, 54, 10], [-26, 0.06, 84, 13], [-8, 0.34, 46, 9]]) crystal(c, x + u * k, y - 12 * k, a, l * k, w * k, tone);
  };
  put((c) => { isle(c, 236, 250, 0.82, LEAVES[2]); isle(c, 1046, 226, 0.9, LEAVES[1]); isle(c, 356, 142, 0.42, LEAVES[4]); isle(c, 900, 118, 0.38, LEAVES[0]); }, { unit: 1.5, round: 7, rim: [150, 240, 255], dark: 0 });
  // 땅
  put((c) => {
    c.fillStyle = '#2c4a94'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, horizon + 6 + (noise(x / 120, 5) - 0.5) * 30); c.lineTo(W, H); c.fill();
    for (let i = 0; i < 150; i++) { const t = r(), y = horizon + 22 + t * (H - horizon), x = r() * W, near = Math.abs(x - sx) / W; c.fillStyle = near < 0.3 && t < 0.4 ? (r() < 0.5 ? '#a8f0e4' : '#6ac0e0') : r() < 0.5 ? '#3a76b0' : '#28307c'; c.beginPath(); c.ellipse(x, y, 30 + t * 90 * r() + 20, 3 + t * 9, 0, 0, 7); c.fill(); }
  }, { unit: 1.5, round: 5, line: 0.8, dark: -0.12 });
  for (let i = 0; i < 260; i++) { const t = r() ** 1.3, y = horizon + 14 + t * (H - horizon), x = r() * W, s = 0.6 + t * 1.5; for (const [col, k] of [[css(INK, 0.9), 1.25], [t < 0.35 && Math.abs(x - sx) < 380 ? '#d8fff0' : i % 9 ? '#5aa0e0' : '#e8a0f0', 1]] as const) { ctx.fillStyle = col; for (const a of [-2.3, -1.6, -0.9]) dash(ctx, x, y, a, 15 * s * k, 3 * s * k); } }
  // 앞쪽의 수정과 늘어진 잎이 화면을 감싼다
  put((c) => {
    for (const [x, k, t] of [[40, 1.25, 2], [1240, 1.3, 1], [170, 0.62, 0], [1124, 0.6, 2]] as const) for (const [u, a, l, w] of [[-52, -0.34, 190, 26], [44, 0.32, 170, 25], [0, 0.02, 300, 36], [-26, -0.14, 130, 22], [24, 0.12, 110, 20]]) crystal(c, x + u * k, horizon + 92 + k * 20, a, l * k, w * k, LEAVES[t]);
  }, { unit: 2.2, round: 12, rim: [150, 230, 255], dark: 0.1 });
  put((c) => {
    for (let i = 0; i < 40; i++) { const x = (i / 39) * W, e = Math.abs(x - sx) / sx, y = -4 + e * e * 84 + r() * 20, T = i % 7 === 3 ? LEAVES[2] : LEAVES[0]; clump(c, x, y, 54 + r() * 26, 32 + e * 34, css(mix(T[0], T[1], r() * 0.8)), r); }
    for (const [x, y, k] of [[14, 496, 1.1], [1268, 498, 1.1]]) { clump(c, x, y, 78 * k, 50 * k, css(LEAVES[1][0]), r); clump(c, x - 14, y - 16, 50 * k, 32 * k, css(LEAVES[1][1]), r); }
  }, { unit: 2, round: 10, rim: [140, 200, 255], dark: 0.12 });
  // 떠다니는 정령 빛
  for (let i = 0; i < 64; i++) { const x = r() * W, y = H * 0.18 + r() * H * 0.6, q = 1.4 + r() * 2.6, c = ['#ff9a5a', '#a8ffdc', '#dcf480', '#8ad4ff'][i % 4]; ctx.globalAlpha = 0.25; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, q * 3, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fill(); }
  const v = ctx.createRadialGradient(sx, H * 0.42, W * 0.28, sx, H * 0.45, W * 0.74); v.addColorStop(0, 'rgba(10,8,34,0)'); v.addColorStop(1, 'rgba(10,8,34,.74)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  return el;
}

/** 걸을 때 화면 가장자리를 덮는 남빛 어둠. 걷는 사람의 등불 둘레만 밝다 */
export function gloom(): HTMLCanvasElement {
  const [el, ctx] = canvas(640, 360), g = ctx.createRadialGradient(320, 180, 90, 320, 180, 390);
  g.addColorStop(0, 'rgba(20,8,52,0)'); g.addColorStop(0.5, 'rgba(16,10,60,.18)'); g.addColorStop(1, 'rgba(8,5,38,.74)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
  return el;
}
