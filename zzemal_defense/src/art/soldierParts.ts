// 병사 그림(D-01, 2026-12-30): 머리와 몸이 거의 1:1인 둥근 등불수호자. 부품(머리 모양·장식·무기·표정)을 골라 조합한다.
// 병사를 늘릴 때는 config의 Soldier.look에 값만 적으면 된다. 비워 둔 부품은 병과 기본값(CLASS_PARTS)을 쓴다.
// 캔버스 112×136, 발은 y≈120(화면에서는 절반 크기). 외부 그림 없이 Canvas2D로만 그린다.
import type { Soldier, TowerKind } from '../config';

export type HoodPart = 'fox' | 'bunny' | 'flame' | 'buns' | 'antler' | 'goggles' | 'bolt' | 'mushroom' | 'helmet';
export type DecoPart = 'none' | 'braid';
export type GearPart = 'bow' | 'crystal' | 'torch' | 'drum' | 'vine' | 'rock' | 'rod' | 'flask' | 'shield';
export type FacePart = 'smile' | 'calm' | 'grin' | 'sleepy' | 'proud';

export interface SoldierParts {
  hood: HoodPart;
  deco: DecoPart;
  gear: GearPart;
  face: FacePart;
}

/** 병과 기본 부품 */
export const CLASS_PARTS: Record<TowerKind, SoldierParts> = {
  arrow: { hood: 'fox', deco: 'none', gear: 'bow', face: 'proud' },
  frost: { hood: 'bunny', deco: 'none', gear: 'crystal', face: 'calm' },
  oven: { hood: 'flame', deco: 'none', gear: 'torch', face: 'grin' },
  drum: { hood: 'buns', deco: 'none', gear: 'drum', face: 'grin' },
  vine: { hood: 'antler', deco: 'none', gear: 'vine', face: 'smile' },
  catapult: { hood: 'goggles', deco: 'none', gear: 'rock', face: 'proud' },
  storm: { hood: 'bolt', deco: 'none', gear: 'rod', face: 'grin' },
  poison: { hood: 'mushroom', deco: 'none', gear: 'flask', face: 'calm' },
  shield: { hood: 'helmet', deco: 'none', gear: 'shield', face: 'smile' },
};

/** 병사가 실제로 쓰는 부품: 적어 둔 것이 병과 기본값보다 앞선다 */
export function partsOf(sd: Soldier): SoldierParts {
  const base = CLASS_PARTS[sd.cls];
  const { hood, deco, gear, face } = sd.look;
  return { hood: hood ?? base.hood, deco: deco ?? base.deco, gear: gear ?? base.gear, face: face ?? base.face };
}

/** 그림체 시안. 게임은 SOLDIER_STYLE 하나만 쓴다(바꾸려면 그 값만 고친다) */
export interface SoldierStyle {
  /** 두건 안 얼굴: 이마 → 턱 */
  face: [string, string];
  /** 눈: 위 → 아래, 테 */
  eye: [string, string];
  eyeRim: string;
  mouth: string;
  /** 옷을 흰색 쪽으로 밝히는 정도 */
  light: number;
  /** 머리 배율(몸은 그대로) */
  head: number;
  /** 바깥 테두리: 옷의 어두운 톤, 또는 정한 색 */
  rim: string | null;
}
export const SOLDIER_STYLES: Record<'warm' | 'honey' | 'sticker', SoldierStyle> = {
  /** 가안: 따뜻한 갈색 얼굴과 등불빛 눈 */
  warm: { face: ['#855640', '#cf9668'], eye: ['#fffbe0', '#ffc34d'], eyeRim: '#4a2a1e', mouth: '#4a2418', light: 0.1, head: 1, rim: null },
  /** 나안: 밝은 꿀빛 얼굴과 짙은 눈 */
  honey: { face: ['#e8b27c', '#ffdcae'], eye: ['#5a3320', '#c87a28'], eyeRim: '#4a2a1e', mouth: '#8a4632', light: 0.16, head: 1, rim: null },
  /** 다안: 가안보다 머리가 크고 옷이 연하며 크림색 테두리를 두른 스티커 */
  sticker: { face: ['#855640', '#cf9668'], eye: ['#fffbe0', '#ffc34d'], eyeRim: '#4a2a1e', mouth: '#4a2418', light: 0.26, head: 1.1, rim: '#fff3d6' },
};
export type SoldierStyleName = keyof typeof SOLDIER_STYLES;
export const SOLDIER_STYLE: SoldierStyleName = 'warm';

export const SOLDIER_W = 112;
export const SOLDIER_H = 136;

type Ctx = CanvasRenderingContext2D;
const CX = SOLDIER_W / 2;
const GOLD = '#ffce58';
const CREAM = '#fff5d7';
const WOOD = '#a8703f';

// ---------- 색과 모양 ----------

function mix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

function oval(x: number, y: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  return p;
}

/** 한 병사를 그리는 붓: 색을 정해 두고 같은 선과 그림자로 칠한다 */
interface Brush {
  ctx: Ctx;
  cloth: string;
  accent: string;
  hair: string;
  trim: string;
  line: string;
  /** 손(얼굴과 같은 빛깔) */
  skin: string;
  lv: number;
}

/** 칠 → 오른쪽 아래 초승달 그림자 → 선. shade가 0이면 그림자를 넣지 않는다 */
function fill(b: Brush, p: Path2D, color: string, lw = 2.4, shade = 4): void {
  const { ctx } = b;
  ctx.fillStyle = color;
  ctx.fill(p);
  if (shade) {
    const cut = new Path2D();
    cut.rect(-400, -400, 1000, 1000);
    cut.addPath(p, new DOMMatrix().translate(-shade, -shade));
    ctx.save();
    ctx.clip(p);
    ctx.fillStyle = 'rgba(70,30,90,0.22)';
    ctx.fill(cut, 'evenodd');
    ctx.restore();
  }
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = b.line;
    ctx.stroke(p);
  }
}
function shape(b: Brush, d: string, color: string, lw = 2.4, shade = 4): void {
  fill(b, new Path2D(d), color, lw, shade);
}
function dot(b: Brush, x: number, y: number, rx: number, ry: number, color: string, lw = 0, shade = 0): void {
  fill(b, oval(x, y, rx, ry), color, lw, shade);
}
/** 테두리가 있는 굵은 선(막대·가지·줄기) */
function rod(b: Brush, d: string, color: string, w: number): void {
  const p = new Path2D(d);
  b.ctx.strokeStyle = b.line;
  b.ctx.lineWidth = w + 4;
  b.ctx.stroke(p);
  b.ctx.strokeStyle = color;
  b.ctx.lineWidth = w;
  b.ctx.stroke(p);
}
function stroke(b: Brush, d: string, color: string, w: number): void {
  b.ctx.strokeStyle = color;
  b.ctx.lineWidth = w;
  b.ctx.stroke(new Path2D(d));
}
function glow(ctx: Ctx, x: number, y: number, r: number, color: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color + '00');
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// ---------- 몸 ----------

/** 등 뒤 망토: 2단계부터 길어지고, 3단계는 안감이 금색 */
function cape(b: Brush): void {
  const back = mix(b.cloth, '#3a1e4a', 0.3);
  if (b.lv === 1) return shape(b, 'M38 80 Q26 92 28 106 Q42 110 56 106 Q72 110 84 106 Q86 92 74 80Z', back);
  shape(b, 'M38 78 Q20 94 18 115 Q26 111 33 117 Q44 112 56 117 Q68 112 79 117 Q86 111 94 115 Q92 94 74 78Z', b.lv >= 3 ? '#d99a35' : back);
}

function body(b: Brush): void {
  for (const x of [45, 67]) dot(b, x, 116, 9, 6, mix(b.line, '#a8703f', 0.45), 2.4, 2);
  // 둥근 겉옷과 밝은 앞판
  shape(b, 'M40 78 Q31 92 32 108 Q34 115 56 115 Q78 115 80 108 Q81 92 72 78Z', b.cloth);
  shape(b, 'M49 82 H63 L65 113 Q56 116 47 113Z', mix(b.cloth, '#ffffff', 0.55), 0, 0);
  stroke(b, 'M33 100 Q56 107 79 100', b.line, 6);
  stroke(b, 'M33 100 Q56 107 79 100', '#9a6238', 3);
  dot(b, 56, 103.5, 4, 3.6, b.trim, 1.8);
}

/** 허리 등불(등불수호자 표식). 단계가 오를수록 커진다. 앞을 가리는 무기와 겹치지 않게 오른쪽에 단다 */
function lantern(b: Brush): void {
  const r = 0.9 + b.lv * 0.1;
  const x = 73;
  const y = 109;
  glow(b.ctx, x, y, 15 * r, '#ffd98a', 0.9);
  fill(b, oval(x, y, 5.2 * r, 6 * r), '#ffe9a6', 2, 0);
  dot(b, x, y + 1, 2 * r, 3 * r, '#ff9f45');
  stroke(b, `M${x - 4 * r} ${y - 6 * r} H${x + 4 * r}`, b.trim, 3);
}

/** 소매와 동그란 손 */
function hand(b: Brush, side: -1 | 1, x: number, y: number): void {
  rod(b, `M${CX + side * 18} 87 L${x} ${y}`, b.cloth, 8);
  dot(b, x, y, 5.6, 5.4, b.skin, 2.2, 2);
}

// ---------- 얼굴 ----------
// 아래 머리 그림은 머리 중심이 (0, 0)이고 두건 반지름이 29×27인 좌표다.

function face(b: Brush, st: SoldierStyle, kind: FacePart, blink: boolean): void {
  const { ctx } = b;
  const hole = oval(0, 5, 23, 17.5);
  const g = ctx.createLinearGradient(0, -12, 0, 22);
  g.addColorStop(0, st.face[0]);
  g.addColorStop(1, st.face[1]);
  ctx.fillStyle = g;
  ctx.fill(hole);
  // 두건 그늘
  ctx.save();
  ctx.clip(hole);
  ctx.fillStyle = 'rgba(50,20,40,0.2)';
  ctx.fill(new Path2D('M-30 -20 H30 V0 Q0 -12 -30 0Z'));
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = b.line;
  ctx.stroke(hole);
  for (const s of [-1, 1]) {
    dot(b, s * 15, 12, 4.2, 2.7, '#ff8a7ac0');
    const x = s * 8.6;
    if (blink || kind === 'sleepy') {
      stroke(b, blink ? `M${x - 4} 6 q4 -4 8 0` : `M${x - 4} 5 q4 4 8 0`, st.eye[0], 2.6);
      continue;
    }
    const eg = ctx.createLinearGradient(0, -1, 0, 11);
    eg.addColorStop(0, st.eye[0]);
    eg.addColorStop(1, st.eye[1]);
    const eye = oval(x, 5, 4, kind === 'calm' ? 4.8 : 5.8);
    ctx.fillStyle = eg;
    ctx.lineWidth = 2;
    ctx.strokeStyle = st.eyeRim;
    ctx.stroke(eye);
    ctx.fill(eye);
    dot(b, x - 1.2, 2.6, 1.5, 1.8, '#ffffff');
    if (kind === 'proud') stroke(b, `M${x - 4.5} ${-4 + s} L${x + 4.5} ${-4 - s}`, st.eyeRim, 2.2);
  }
  if (kind === 'grin') {
    ctx.fillStyle = st.mouth;
    ctx.fill(new Path2D('M-4.5 12 H4.5 Q4 18 0 18 Q-4 18 -4.5 12Z'));
    dot(b, 0, 16.4, 2, 1.2, '#ff8a7a');
  } else stroke(b, kind === 'calm' ? 'M-2.5 14 H2.5' : 'M-3.5 13 Q0 16.5 3.5 13', st.mouth, 2);
}

function braid(b: Brush): void {
  for (let i = 0; i < 3; i++) dot(b, 24 + (i % 2) * 2.5, 13 + i * 7, 5, 5.2, mix(b.hair, '#ffffff', 0.12), 2, 2);
  dot(b, 25, 33, 3, 2.6, b.accent, 1.6);
  for (const [x, y] of [[21, 3], [28, 3], [24.5, -1], [24.5, 7]]) dot(b, x, y, 3.4, 3.4, CREAM, 1);
  dot(b, 24.5, 3, 2.6, 2.6, GOLD);
}

// ---------- 머리 모양 ----------

/** 두건 뒤로 나오는 부품(귀·뿔·올림머리) */
const HOOD_BACK: Partial<Record<HoodPart, (b: Brush) => void>> = {
  fox: (b) => {
    for (const s of [-1, 1]) {
      shape(b, `M${s * 27} -8 Q${s * 34} -28 ${s * 26} -40 Q${s * 12} -34 ${s * 8} -22Z`, b.cloth);
      shape(b, `M${s * 24} -15 Q${s * 28} -26 ${s * 24} -33 Q${s * 17} -29 ${s * 14} -22Z`, '#ffc2a2', 0, 0);
    }
  },
  bunny: (b) => {
    for (const s of [-1, 1]) {
      fill(b, oval(s * 14, -32, 8, 17, s * 0.16), CREAM);
      fill(b, oval(s * 14, -31, 3.6, 11, s * 0.16), '#a8dcf6', 0, 0);
    }
  },
  buns: (b) => {
    for (const s of [-1, 1]) {
      dot(b, s * 24, -20, 12, 12, mix(b.hair, '#ffffff', 0.12), 2.4, 4);
      stroke(b, `M${s * 24 - 6} -24 q3 -4 7 -3`, '#ffffff90', 2.4);
    }
  },
  antler: (b) => {
    for (const s of [-1, 1]) {
      rod(b, `M${s * 16} -18 Q${s * 25} -28 ${s * 25} -41 M${s * 23} -29 L${s * 34} -35`, '#e2ad6e', 4.5);
      shape(b, `M${s * 14} -20 Q${s * 27} -30 ${s * 33} -18 Q${s * 23} -10 ${s * 14} -20Z`, '#a6d659', 2);
    }
  },
  bolt: (b) => {
    for (const s of [-1, 1]) shape(b, `M${s * 20} -10 L${s * 41} -16 L${s * 31} -23 L${s * 36} -38 L${s * 9} -22Z`, GOLD);
  },
};

/** 두건 위에 얹는 부품 */
const HOOD_FRONT: Record<HoodPart, (b: Brush) => void> = {
  fox: (b) => {
    shape(b, 'M14 -13 Q24 -32 38 -27 Q34 -12 14 -13Z', CREAM, 2, 3);
    dot(b, 15, -14, 3.4, 3.4, b.accent, 1.6);
  },
  bunny: (b) => {
    shape(b, 'M0 -28 L4 -19 L12 -16 L4 -13 L0 -5 L-4 -13 L-12 -16 L-4 -19Z', '#a4f1ff', 2, 0);
    dot(b, 0, -16, 2.4, 3, '#ffffff');
    for (const s of [-1, 1]) dot(b, s * 28, 6, 6.5, 8.5, CREAM, 2.2, 3);
  },
  flame: (b) => {
    // 위로 꼬부라진 고깔과 넓은 챙
    shape(b, 'M-23 -13 Q-20 -36 2 -46 Q14 -48 20 -38 Q12 -40 11 -34 Q21 -26 23 -13Z', b.cloth);
    shape(b, 'M-39 -9 Q0 -26 39 -9 Q28 -3 17 -6 Q0 -14 -17 -6 Q-28 -3 -39 -9Z', mix(b.cloth, '#ffffff', 0.18), 2.4, 3);
    shape(b, 'M0 -14 Q-13 -18 -6 -28 L-3 -25 L1 -37 Q14 -22 0 -14Z', '#ff9330', 2, 0);
    shape(b, 'M0 -16 Q-5 -19 2 -27 Q6 -20 0 -16Z', '#fff3a0', 0, 0);
  },
  buns: (b) => {
    shape(b, 'M-27 -10 Q0 -29 27 -10 L28 -3 Q0 -19 -28 -3Z', b.accent, 2.2, 2);
    dot(b, 0, -17, 7, 7, CREAM, 2);
    dot(b, 0, -17, 3.8, 3.8, '#f0605a');
  },
  antler: (b) => {
    for (const [x, y] of [[-13, -18], [13, -18]]) dot(b, x, y, 3.6, 3.6, '#ff8a78', 1.8);
    shape(b, 'M0 -14 Q-9 -20 0 -31 Q9 -20 0 -14Z', '#c0e878', 2, 2);
  },
  goggles: (b) => {
    shape(b, 'M-29 -7 Q-28 -30 0 -30 Q28 -30 29 -7 Q0 -15 -29 -7Z', '#e0a060', 2.4);
    stroke(b, 'M-28 -13 Q0 -22 28 -13', b.line, 5);
    for (const s of [-1, 1]) {
      dot(b, s * 12, -17, 10, 9.4, b.trim, 2.2, 3);
      dot(b, s * 12, -17, 6.6, 6.2, '#6fc3e0', 1.8);
      stroke(b, `M${s * 12 - 4} -16 l4 -4`, '#e9fdff', 2.4);
    }
  },
  bolt: (b) => shape(b, 'M3 -31 L-11 -15 L-2 -15 L-5 -4 L13 -20 L4 -20 L10 -31Z', '#fff19a', 2, 0),
  mushroom: (b) => {
    shape(b, 'M-36 -6 C-42 -34 -18 -42 0 -42 C18 -42 42 -34 36 -6 Q0 -19 -36 -6Z', mix('#a46ac8', b.accent, 0.12), 2.4, 6);
    for (const [x, y, r] of [[-20, -21, 5.6], [2, -30, 6.4], [21, -19, 4.6], [0, -17, 3]]) dot(b, x, y, r, r, '#e6fba8');
  },
  helmet: (b) => {
    shape(b, 'M-2 -29 Q-14 -46 10 -46 L20 -38 Q6 -40 6 -27Z', b.accent, 2.2, 3);
    shape(b, 'M-30 0 Q-32 -29 0 -30 Q32 -29 30 0 L20 -8 H-20Z', '#a9bfd6', 2.4, 5);
    shape(b, 'M-5 -29 Q0 -33 5 -29 L6 -12 L0 -5 L-6 -12Z', b.trim, 2, 2);
    for (const s of [-1, 1]) dot(b, s * 20, -14, 2.6, 2.6, CREAM);
  },
};

function head(b: Brush, st: SoldierStyle, parts: SoldierParts, blink: boolean): void {
  const { ctx } = b;
  // 목도리(머리 아래로 살짝 보인다)와 바람에 날리는 끝
  shape(b, 'M14 22 Q30 22 40 34 L31 34 L31 41 Q18 36 14 22Z', b.accent, 2.2, 3);
  shape(b, 'M-24 17 Q0 34 24 17 L23 27 Q0 38 -23 27Z', b.accent, 2.4, 3);
  HOOD_BACK[parts.hood]?.(b);
  fill(b, oval(0, 0, 29, 27), b.cloth, 2.6, 6);
  stroke(b, 'M-22 -9 Q-17 -20 -5 -22', '#ffffff80', 3.4);
  face(b, st, parts.face, blink);
  HOOD_FRONT[parts.hood](b);
  if (parts.deco === 'braid') braid(b);
  if (b.lv >= 4) {
    glow(ctx, 0, -31, 20, '#ffe39a', 0.9);
    shape(b, 'M-12 -25 L-14 -38 L-6 -32 L0 -43 L6 -32 L14 -38 L12 -25Z', GOLD, 2.2, 2);
    dot(b, 0, -30, 2.6, 2.6, '#ff7a6a');
  }
}

// ---------- 무기 ----------

/** 무기와 두 손. 전장 크기에서도 병과가 구별되도록 몸 밖으로 크게 뺀다 */
const GEAR: Record<GearPart, (b: Brush) => void> = {
  bow: (b) => {
    stroke(b, 'M21 64 L30 95 L21 122', CREAM, 1.6);
    rod(b, 'M21 63 Q-4 93 21 123', WOOD, 5);
    rod(b, 'M44 94 L6 94', '#d9b27a', 2);
    shape(b, 'M1 94 L11 88 L11 100Z', '#ffe08a', 1.8, 0);
    hand(b, -1, 20, 94);
    hand(b, 1, 84, 98);
  },
  crystal: (b) => {
    rod(b, 'M92 66 L89 119', WOOD, 4);
    glow(b.ctx, 92, 54, 20, '#a8e8ff', 0.8);
    shape(b, 'M92 34 L103 50 L98 68 L86 68 L81 50Z', '#8fe4ff', 2.4, 4);
    stroke(b, 'M92 38 L89 50 L92 64', '#f4feff', 2.4);
    hand(b, 1, 90, 95);
    hand(b, -1, 26, 97);
  },
  torch: (b) => {
    rod(b, 'M22 74 L28 112', WOOD, 5);
    glow(b.ctx, 20, 58, 22, '#ffb050', 0.8);
    shape(b, 'M20 78 Q2 74 9 56 L14 61 L19 40 Q36 58 32 69 Q29 78 20 78Z', '#ff8a2e', 2.4, 0);
    shape(b, 'M20 75 Q12 70 20 57 Q29 69 20 75Z', '#fff0a0', 0, 0);
    hand(b, -1, 26, 97);
    hand(b, 1, 85, 98);
  },
  drum: (b) => {
    shape(b, 'M30 95 L34 116 Q53 123 72 116 L76 95Z', '#d8584c', 2.4, 5);
    stroke(b, 'M32 97 L42 118 L53 99 L64 118 L74 97', '#ffe6a8', 2);
    fill(b, oval(53, 94, 23, 6.5), CREAM, 2.4, 0);
    rod(b, 'M22 98 L42 90', WOOD, 3);
    dot(b, 43, 90, 4, 4, '#ffb27a', 2);
    rod(b, 'M90 78 L82 95', WOOD, 3);
    dot(b, 91, 76, 4.6, 4.6, '#ffb27a', 2);
    hand(b, -1, 22, 98);
    hand(b, 1, 83, 94);
  },
  vine: (b) => {
    rod(b, 'M24 98 Q4 98 10 78 Q16 62 7 54 Q3 42 14 42 Q21 46 14 52', '#7cb648', 4.6);
    for (const [x, y, s] of [[10, 82, -1], [12, 66, 1]]) shape(b, `M${x} ${y - 4} L${x + s * 9} ${y - 3} L${x} ${y + 4}Z`, '#d8f08a', 1.8, 0);
    dot(b, 13, 48, 5, 5, '#ff8aa0', 2);
    hand(b, -1, 25, 97);
    hand(b, 1, 85, 98);
  },
  rock: (b) => {
    shape(b, 'M3 92 Q1 76 14 70 Q28 66 37 78 Q43 92 34 102 Q18 109 7 102Z', '#a8a2a8', 2.6, 7);
    stroke(b, 'M12 82 Q17 76 23 77', '#e6e2e8', 3);
    stroke(b, 'M22 88 l6 4 l-2 6', b.line, 2);
    hand(b, -1, 30, 103);
    hand(b, 1, 84, 98);
  },
  rod: (b) => {
    rod(b, 'M22 82 L27 116', WOOD, 4);
    glow(b.ctx, 18, 62, 22, '#fff0a0', 0.8);
    // 번개를 품은 작은 구름
    shape(b, 'M7 74 Q-1 72 3 63 Q5 55 13 58 Q20 48 28 57 Q38 58 35 68 Q34 75 26 74Z', '#dfe6ff', 2.4, 4);
    shape(b, 'M20 68 L10 82 L17 82 L13 94 L27 79 L20 79 L25 68Z', '#ffdf4a', 2, 0);
    hand(b, -1, 26, 100);
    hand(b, 1, 85, 98);
  },
  flask: (b) => {
    glow(b.ctx, 18, 86, 22, '#b8f078', 0.7);
    shape(b, 'M14 62 H24 V72 Q37 78 35 91 Q32 102 19 102 Q6 102 3 91 Q1 78 14 72Z', '#e4f8ee', 2.4, 0);
    shape(b, 'M4 86 Q12 82 19 86 Q27 90 34 86 Q34 100 19 100 Q5 100 4 86Z', '#8ed552', 0, 3);
    for (const [x, y, r] of [[13, 92, 2.4], [22, 95, 1.8], [26, 91, 2.2]]) dot(b, x, y, r, r, '#e6ffb8');
    shape(b, 'M13 56 H25 V64 H13Z', WOOD, 2, 2);
    hand(b, -1, 30, 100);
    hand(b, 1, 85, 98);
  },
  shield: (b) => {
    rod(b, 'M93 58 L89 119', WOOD, 4);
    shape(b, 'M93 36 L101 54 L94 62 L86 54Z', '#dbe8f4', 2.2, 3);
    hand(b, 1, 91, 95);
    shape(b, 'M4 77 Q24 68 45 77 V99 Q41 115 24.5 122 Q8 115 4 99Z', mix(b.accent, '#ffffff', 0.12), 2.8, 0);
    shape(b, 'M10 82 Q24 75 39 82 V98 Q36 109 24.5 115 Q13 109 10 98Z', b.cloth, 1.8, 5);
    // 방패 가운데 등불 문장
    glow(b.ctx, 24.5, 95, 14, '#ffd98a', 0.7);
    fill(b, oval(24.5, 95, 6, 7.5), '#ffe9a6', 2, 0);
    dot(b, 24.5, 96.5, 2.4, 3.8, '#ff9f45');
  },
};

// ---------- 합치기 ----------

function canvas(): [HTMLCanvasElement, Ctx] {
  const cv = document.createElement('canvas');
  cv.width = SOLDIER_W;
  cv.height = SOLDIER_H;
  const ctx = cv.getContext('2d')!;
  ctx.lineJoin = ctx.lineCap = 'round';
  return [cv, ctx];
}

/** 병사 한 명(단계 lv 1~4, 4는 영웅). blink는 눈을 감은 그림 */
export function drawSoldier(sd: Soldier, lv: number, blink = false, styleName: SoldierStyleName = SOLDIER_STYLE): HTMLCanvasElement {
  const st = SOLDIER_STYLES[styleName];
  const parts = partsOf(sd);
  const cloth = mix(sd.look.cloth, '#ffffff', st.light);
  const line = mix(sd.look.cloth, '#2c1420', 0.74);
  const [art, a] = canvas();
  const b: Brush = { ctx: a, cloth, accent: sd.look.accent, hair: sd.look.hair, trim: lv >= 3 ? GOLD : lv === 2 ? '#dbf4ff' : '#e8c890', line, skin: mix(st.face[1], '#ffffff', 0.15), lv };
  cape(b);
  body(b);
  lantern(b);
  GEAR[parts.gear](b);
  a.save();
  a.translate(CX, 57);
  a.scale(st.head, st.head);
  head(b, st, parts, blink);
  a.restore();

  // 인물 전체를 감싸는 바깥 테두리: 윤곽을 한 색으로 물들여 둘레로 밀어 찍는다
  const [edge, e] = canvas();
  e.drawImage(art, 0, 0);
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = st.rim ?? line;
  e.fillRect(0, 0, SOLDIER_W, SOLDIER_H);

  const [out, ctx] = canvas();
  ctx.fillStyle = 'rgba(40,20,40,0.3)';
  ctx.fill(oval(CX, 121, 32, 6.5));
  glow(ctx, CX, 104, 34 + lv * 5, '#ffd27a', lv >= 4 ? 0.75 : 0.12 + lv * 0.1);
  const r = st.rim ? 2.2 : 1;
  // 빛 번짐까지 물들지 않게 옅은 부분은 테두리에서 뺀다
  const px = e.getImageData(0, 0, SOLDIER_W, SOLDIER_H);
  for (let i = 3; i < px.data.length; i += 4) if (px.data[i] < 235) px.data[i] = 0;
  e.putImageData(px, 0, 0);
  for (let k = 0; k < 8; k++) ctx.drawImage(edge, Math.cos((k * Math.PI) / 4) * r, Math.sin((k * Math.PI) / 4) * r);
  ctx.drawImage(art, 0, 0);
  // 2·3단계 계급장(오른쪽 위)
  if (lv === 2 || lv === 3)
    for (let i = 0; i < lv - 1; i++) {
      const y = 8 + i * 7;
      ctx.fillStyle = lv === 3 ? '#f0cc70' : '#dfe6ea';
      ctx.strokeStyle = line;
      ctx.lineWidth = 1.4;
      const p = new Path2D(`M94 ${y} L101 ${y + 4} L108 ${y} V${y + 4} L101 ${y + 8} L94 ${y + 4}Z`);
      ctx.fill(p);
      ctx.stroke(p);
    }
  return out;
}
