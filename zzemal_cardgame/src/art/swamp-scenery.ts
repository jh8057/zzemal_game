// 가라앉은 늪의 땅, 풀, 싸움 배경(백로그 P09). 숲은 푸른 밤과 수정, 늪은 누런 달과 안개 낀 물이다.
import { canvas, ink, INK, noise, noiseRandom, type Rgb } from './paint.ts';
import { clump, css, dash, mix, shape, type Ctx, type Land } from './scenery.ts';

/** 늪의 땅. 길(:)은 마른 둑길, 풀밭(. ,)은 얕은 진흙, 나무(#)와 물(~)은 검은 물이다 */
export const SWAMP_LAND: Land = {
  grass: [[38, 52, 56], [56, 78, 66], [84, 106, 70]], glade: [150, 164, 84], path: [[150, 104, 84], [188, 138, 100], [236, 200, 140]], wood: [[6, 20, 32], [12, 38, 48]], bank: [70, 46, 62],
  water: [[14, 62, 76], [24, 104, 108], [196, 224, 150], [8, 30, 52]],
  blade: ['#ffd27a', '#c8dc6a', '#6a9a6a'], bud: ['#ffb04a', '#e8f0a0', '#c89aff', '#7ff0e0'], pebble: ['#f4dcb0', '#8a6a68'], spark: ['#ffe08a', '#7fd8c8', '#2c6a70'],
  plank: ['#d8a878', '#a87850', '#74503e'], rail: ['#4a2c38', '#ffc24a'],
};

export type SwampFlora = 'reed' | 'cattail' | 'stilt' | 'pad' | 'ruin' | 'snag';
/** 크기는 숲의 FLORA와 같은 뜻이다(1280×720 기준 화소, n은 모양의 수) */
export const SWAMP_FLORA: Record<SwampFlora, { w: number; h: number; n: number }> = {
  reed: { w: 120, h: 150, n: 3 }, cattail: { w: 96, h: 120, n: 2 }, stilt: { w: 250, h: 290, n: 3 }, pad: { w: 120, h: 54, n: 3 }, ruin: { w: 110, h: 200, n: 2 }, snag: { w: 110, h: 90, n: 2 },
};
type Tone = [Rgb, Rgb, Rgb];
const REED: Tone[] = [[[52, 70, 48], [126, 142, 62], [244, 220, 128]], [[30, 72, 70], [64, 138, 112], [204, 240, 160]], [[84, 52, 62], [176, 104, 70], [255, 208, 120]]];
const CROWN: Tone[] = [[[26, 62, 62], [62, 122, 84], [198, 214, 104]], [[74, 44, 72], [152, 82, 82], [248, 186, 104]], [[24, 54, 78], [44, 118, 122], [160, 236, 190]]];

/** 갈대 한 다발. 바람에 한쪽으로 눕는다 */
function reeds(ctx: Ctx, x: number, base: number, w: number, h: number, tone: Tone, r: () => number, count: number, heads: number): void {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + 0.16 + (r() - 0.5) * 0.5, len = h * (0.55 + r() * 0.42), u = x + (r() - 0.5) * w;
    ctx.fillStyle = css(tone[i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0]); dash(ctx, u, base, a, len, 6.5);
    if (i < heads) { // 이삭
      const X = u + Math.cos(a) * len * 0.94, Y = base + Math.sin(a) * len * 0.94;
      ctx.strokeStyle = css(tone[0]); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(u, base); ctx.lineTo(X, Y); ctx.stroke();
      ctx.save(); ctx.translate(X, Y); ctx.rotate(a + Math.PI / 2); ctx.fillStyle = '#a8603c'; ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 15, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f0b060'; ctx.beginPath(); ctx.ellipse(-2, -2, 2, 10, 0, 0, 7); ctx.fill(); ctx.restore();
    }
  }
}
/** 물 위로 뿌리를 세운 나무. 잎은 늘어진다 */
function stilt(ctx: Ctx, x: number, base: number, k: number, tone: Tone, r: () => number): void {
  ctx.lineCap = 'round';
  for (const [c, w, off] of [['#4a3a52', 13, 0], ['#9a7a84', 4, -3]] as const) {
    ctx.strokeStyle = c;
    for (const u of [-78, -48, -20, 18, 46, 76]) { ctx.lineWidth = w * k * (1 - Math.abs(u) / 220); ctx.beginPath(); ctx.moveTo(x + off * k, base - 118 * k); ctx.quadraticCurveTo(x + (u * 0.9 + off) * k, base - 96 * k, x + (u + off) * k, base); ctx.stroke(); }
    ctx.lineWidth = w * 1.9 * k; ctx.beginPath(); ctx.moveTo(x + off * k, base - 108 * k); ctx.quadraticCurveTo(x + (14 + off) * k, base - 160 * k, x + (-8 + off) * k, base - 204 * k); ctx.stroke();
  }
  for (const [u, v, rx, ry, l] of [[0, 216, 96, 34, 0], [-56, 206, 48, 27, 0.35], [58, 212, 50, 27, 0.2], [-10, 236, 62, 28, 0.75]] as const) {
    clump(ctx, x + u * k, base - v * k, rx * k, ry * k, css(mix(tone[0], tone[1], l * 1.3)), r);
    if (l > 0.3) { ctx.fillStyle = css(tone[2]); for (let i = 0; i < 8; i++) dash(ctx, x + (u + (r() - 0.6) * rx) * k, base - (v + r() * ry * 0.7) * k, 0.3 + r() * 0.5, 15 * k, 4 * k); }
  }
  for (let i = 0; i < 11; i++) { const u = -90 + i * 18 + r() * 8, len = 34 + r() * 52; ctx.fillStyle = css(tone[i % 3 ? 1 : 2]); dash(ctx, x + u * k, base - 200 * k, 1.5 + r() * 0.14, len * k, 4.5 * k); }
}
/** 물에 잠긴 절의 기둥 */
const COLUMN = 'M-26 0L-22 -128L22 -128L26 0Z', COLUMN_SHADE = 'M4 0L6 -128H22L26 0Z', CAP = 'M-36 -128L-30 -148H30L36 -128Z';
function column(ctx: Ctx, x: number, base: number, k: number, broken: boolean): void {
  shape(ctx, '#7c8a8c', broken ? 'M-26 0L-22 -92L-8 -76L4 -104L22 -84L26 0Z' : COLUMN, x, base, k); shape(ctx, '#46545e', broken ? 'M4 0L6 -100L22 -84L26 0Z' : COLUMN_SHADE, x, base, k);
  if (!broken) { shape(ctx, '#b8b894', CAP, x, base, k); shape(ctx, '#c89a4a', 'M-30 -148L-18 -160H20L30 -148Z', x, base, k); }
  shape(ctx, '#5a8a5a', 'M-28 0L-27 -34C-16 -44 -12 -26 0 -36C10 -22 18 -38 26 -24L27 0Z', x, base, k);
}
/** 연잎과 물 위의 불빛 */
function pad(ctx: Ctx, x: number, y: number, rx: number, tone: Tone): void {
  ctx.fillStyle = css(tone[1]); ctx.beginPath(); ctx.moveTo(x, y); ctx.ellipse(x, y, rx, rx * 0.34, 0, 0.5, 5.9); ctx.fill();
  ctx.fillStyle = css(tone[2]); ctx.beginPath(); ctx.ellipse(x - rx * 0.25, y - rx * 0.08, rx * 0.5, rx * 0.13, 0, 0, 7); ctx.fill();
}

export function swampFlora(kind: SwampFlora, seed: number): HTMLCanvasElement {
  const { w, h } = SWAMP_FLORA[kind], S = 1.35, [el, ctx] = canvas(w * S, h * S), r = noiseRandom(seed * 173 + kind.length * 29 + kind.charCodeAt(0)), base = h - 7;
  ctx.scale(S, S);
  if (kind === 'reed') reeds(ctx, w * 0.42, base, w * 0.55, h * 0.94, REED[seed % 3], r, 15, 0);
  else if (kind === 'cattail') reeds(ctx, w * 0.4, base, w * 0.5, h * 0.92, REED[(seed + 1) % 3], r, 11, 4);
  else if (kind === 'stilt') stilt(ctx, w / 2, base, 1.02, CROWN[seed % 3], r);
  else if (kind === 'ruin') column(ctx, w / 2, base, 1.12, seed % 2 === 1);
  else if (kind === 'pad') { pad(ctx, w * 0.36, h * 0.6, 34, CROWN[2]); pad(ctx, w * 0.74, h * 0.5, 22, CROWN[0]); if (seed % 3 === 1) for (const a of [-2.5, -2, -1.57, -1.1, -0.6]) { ctx.fillStyle = a === -1.57 ? '#fff0c0' : '#e88ab0'; dash(ctx, w * 0.36, h * 0.56, a, 20, 9); } }
  else { // 잠긴 그루터기
    shape(ctx, '#6a5260', `M8 0C22 -8 26 -22 26 -${seed % 2 ? 44 : 60}L84 -${seed % 2 ? 56 : 48}C84 -24 90 -8 104 0Z`, 0, base); shape(ctx, '#d8b080', `M26 -${seed % 2 ? 44 : 60}L54 -${seed % 2 ? 62 : 70}L84 -${seed % 2 ? 56 : 48}L56 -40Z`, 0, base); shape(ctx, '#5a8a5a', 'M8 0C18 -8 24 -18 32 -22C38 -12 46 -18 52 -8L50 0Z', 0, base);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const thin = kind === 'reed' || kind === 'cattail';
  ink(ctx, { unit: thin ? 0.9 : 1.4, round: thin ? 3 : kind === 'pad' ? 5 : 9, rim: thin ? [140, 190, 120] : [255, 196, 96], line: thin ? 0.7 : 1.1, dark: 0.06 });
  return el;
}

/** 늪의 싸움 배경. 낮게 걸린 누런 달이 물에 길게 비치고, 가라앉은 절 앞 둑길에서 싸운다 */
export function swampScene(): HTMLCanvasElement {
  const W = 1280, H = 720, [el, ctx] = canvas(W, H), r = noiseRandom(77), mx = W * 0.53, my = 196, water = 318;
  const put = (draw: (c: Ctx) => void, o: Parameters<typeof ink>[1]) => { const [a, c] = canvas(W, H); draw(c); ink(c, o); ctx.drawImage(a, 0, 0); };
  // 하늘: 달 둘레로 누렇게 번지고 위로 갈수록 어두운 풀빛 띠
  ctx.fillStyle = '#122430'; ctx.fillRect(0, 0, W, H);
  (['#1a3a40', '#2a5650', '#4a7658', '#86955a', '#c8b060'] as const).forEach((c, i) => { const R = [660, 520, 390, 280, 190][i]; ctx.fillStyle = c; ctx.beginPath(); for (let a = 0; a <= 72; a++) { const t = (a / 72) * 6.2832, q = R * (1 + (noise(Math.cos(t) * 3 + i * 7 + 30, Math.sin(t) * 3 + 30) - 0.5) * 0.26); ctx.lineTo(mx + Math.cos(t) * q * 1.3, my + Math.sin(t) * q * 0.7); } ctx.fill(); });
  for (const [R, c] of [[104, '#f0d078'], [90, '#ffe8a4'], [74, '#fff8dc']] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.fill(); }
  // 안개 띠
  const mist = (y: number, h: number, c: string, seed: number) => { ctx.fillStyle = c; ctx.beginPath(); for (let x = 0; x <= W; x += 10) ctx.lineTo(x, y - h * noise(x / 130, seed)); for (let x = W; x >= 0; x -= 10) ctx.lineTo(x, y + h * 0.7 * noise(x / 90, seed + 4)); ctx.fill(); };
  mist(210, 50, 'rgba(206,214,150,.28)', 2);
  // 멀리 잠긴 숲
  for (const [n, c, top] of [[30, '#4c7060', 70], [22, '#2c4e50', 104]] as const) for (let i = 0; i < n; i++) { const x = ((i + r()) / n) * W, e = Math.min(1, Math.abs(x - mx) / 380), h = top * (0.3 + e * (0.5 + r() * 0.5)); ctx.fillStyle = c; ctx.fillRect(x - 3, water - h, 6, h + 6); clump(ctx, x, water - h, 36 + r() * 22, 12 + r() * 10, c, r); }
  // 물: 가로로 끊긴 물결과 달빛 기둥
  ctx.fillStyle = '#1a4a50'; ctx.fillRect(0, water, W, H - water);
  for (let i = 0; i < 230; i++) { const t = r(), y = water + 4 + t * (H - water), x = r() * W, near = Math.abs(x - mx) < 70 + t * 130; ctx.fillStyle = near ? (r() < 0.55 ? '#ffe49a' : '#c8b060') : ['#26666a', '#123844', '#347a70'][i % 3]; ctx.beginPath(); ctx.ellipse(x, y, (near ? 22 : 40) + t * 60 * r(), 1.5 + t * 5, 0, 0, 7); ctx.fill(); }
  mist(water + 2, 26, 'rgba(226,226,170,.4)', 9);
  // 가라앉은 절: 기운 지붕과 기둥
  put((c) => {
    c.save(); c.translate(236, 322); c.rotate(-0.07);
    shape(c, '#3a5a58', 'M-150 -96L-116 -128L-20 -142L0 -172L20 -142L116 -128L150 -96L118 -104H-118Z'); shape(c, '#6a9078', 'M-150 -96L-116 -128L-20 -142L0 -172L-4 -140L-60 -116L-118 -104Z');
    shape(c, '#8a5a48', 'M-112 -104H112V-88H-112Z'); for (const x of [-96, -40, 40, 96]) shape(c, '#a06a50', `M${x - 9} -90H${x + 9}V6H${x - 9}Z`);
    shape(c, '#101a28', 'M-30 -88H30V6H-30Z'); shape(c, '#ffb43a', 'M-7 -62H7V-40H-7Z'); c.restore();
    column(c, 1008, 330, 0.9, false); column(c, 1094, 338, 1.02, true); column(c, 930, 322, 0.6, true);
  }, { unit: 1.5, round: 7, rim: [255, 210, 120], dark: 0.02 });
  // 싸우는 둑길
  put((c) => {
    c.fillStyle = '#6a4a4c'; c.beginPath(); c.moveTo(0, 470); for (let x = 0; x <= W; x += 14) c.lineTo(x, 352 + (noise(x / 90, 3) - 0.5) * 20); for (let x = W; x >= 0; x -= 14) c.lineTo(x, 474 + (noise(x / 70, 8) - 0.5) * 34); c.fill();
    c.fillStyle = '#3c2a38'; c.beginPath(); for (let x = 0; x <= W; x += 14) c.lineTo(x, 446 + (noise(x / 60, 5) - 0.5) * 24); for (let x = W; x >= 0; x -= 14) c.lineTo(x, 480 + (noise(x / 70, 8) - 0.5) * 34); c.fill();
    for (let i = 0; i < 90; i++) { const t = r(), x = r() * W, y = 366 + t * 72; c.fillStyle = Math.abs(x - mx) < 260 ? (i % 3 ? '#c89a70' : '#f0cc90') : i % 3 ? '#8a6458' : '#a88064'; c.beginPath(); c.ellipse(x, y, 20 + r() * 46, 2.5 + t * 4, 0, 0, 7); c.fill(); }
    for (let x = 20; x < W; x += 58 + r() * 40) { c.fillStyle = '#a87850'; c.fillRect(x, 450 + r() * 8, 13, 44); }
  }, { unit: 1.5, round: 6, line: 0.85, rim: [255, 200, 110], dark: -0.06 });
  // 앞쪽 물의 연잎
  put((c) => { for (let i = 0; i < 20; i++) { const x = r() * W, t = r(); pad(c, x, 512 + t * 190, 26 + t * 34, CROWN[i % 3 ? 2 : 0]); } }, { unit: 1.5, round: 4, rim: [255, 210, 120], dark: 0.04 });
  // 화면을 감싸는 뿌리 나무와 갈대
  put((c) => { stilt(c, 30, 486, 1.75, CROWN[2], r); stilt(c, 1262, 480, 1.7, CROWN[0], r); }, { unit: 2.1, round: 11, rim: [255, 200, 100], dark: 0.1 });
  put((c) => { for (const [x, w, h, t] of [[40, 190, 210, 1], [180, 120, 140, 0], [1240, 190, 210, 0], [1120, 120, 130, 2], [-4, 120, 260, 2], [1290, 120, 260, 1]] as const) reeds(c, x, 640, w, h, REED[t], r, 24, 5); }, { unit: 1.1, round: 4, line: 0.8, rim: [150, 190, 110], dark: 0 });
  // 떠도는 불빛
  for (let i = 0; i < 46; i++) { const x = r() * W, y = 150 + r() * 470, q = 1.5 + r() * 2.4; for (const [k, a] of [[3.4, 0.24], [1, 1]]) { ctx.globalAlpha = a; ctx.fillStyle = i % 4 ? '#ffe08a' : '#9ff5d0'; ctx.beginPath(); ctx.arc(x, y, q * k, 0, 7); ctx.fill(); } } ctx.globalAlpha = 1;
  const v = ctx.createRadialGradient(mx, H * 0.42, W * 0.28, mx, H * 0.45, W * 0.74); v.addColorStop(0, css(INK, 0)); v.addColorStop(1, 'rgba(6,16,28,.78)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  return el;
}
