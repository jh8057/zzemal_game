// 병사 그림: 등불지기(2026-12-13 컨셉 방향 27차, 사용자 선택 "2 등불지기").
// 어둠을 밝히는 자들. 검은 외투에 등불 빛이 몸을 감싼다(빛이 꺼진 그림자 군단과 정반대).
// 잉크 고딕(8차) 위에 영웅 비율: 7등신, 넓은 어깨, 벌린 다리, 휘날리는 망토, 가슴의 등불 문장.
// 원본 좌표는 140×200(땅 y=192)이고, 112×136 캔버스에 줄여 그린다(발 y≈120).
import type { Soldier, TowerKind } from '../config';

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

const INK = '#0b0807';
const W = 112;
const H = 136;
/** 원본 좌표 → 캔버스 배율·위치 */
const S = 0.64;
const OX = (W - 140 * S) / 2;
const OY = 121 - 192 * S;

function rgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number): string {
  const A = rgb(a);
  const B = rgb(b);
  return '#' + A.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (B[i] - v) * t))).toString(16).padStart(2, '0')).join('');
}
const fade = (c: string, t = 0.3) => mix(c, '#6b5a42', t);
const dark = (c: string, t = 0.35) => mix(c, '#000000', t);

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
function ell(cx: number, cy: number, rx: number, ry: number): Path2D {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  return p;
}
/** 굵기가 a→b로 변하는 팔다리 */
function limb(a: Pt, b: Pt, w1: number, w2: number): Path2D {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  return poly([
    [a[0] + (nx * w1) / 2, a[1] + (ny * w1) / 2],
    [b[0] + (nx * w2) / 2, b[1] + (ny * w2) / 2],
    [b[0] - (nx * w2) / 2, b[1] - (ny * w2) / 2],
    [a[0] - (nx * w1) / 2, a[1] - (ny * w1) / 2],
  ]);
}

/** 칠하고 → 오른쪽(빛 반대편) 빗금 → 먹선 */
function ink(ctx: Ctx, p: Path2D, fill: string, lw = 2.4, hatch = true): void {
  ctx.fillStyle = fill;
  ctx.fill(p);
  if (hatch) {
    ctx.save();
    ctx.clip(p);
    ctx.beginPath();
    ctx.rect(72, -60, 140, 320);
    ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 1.4;
    for (let k = -80; k < 280; k += 4.6) {
      ctx.beginPath();
      ctx.moveTo(k, -60);
      ctx.lineTo(k - 100, 260);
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
function stroke(ctx: Ctx, pts: Pt[], color: string, w: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 3;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}
function glow(ctx: Ctx, x: number, y: number, r: number, color: string, a = 0.8): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// ---------- 색 ----------

interface Look {
  coat: string;
  sleeve: string;
  leg: string;
  cape: string;
  capeIn: string;
  hood: string;
  /** 앞판·목도리: 병사마다 다른 색 */
  sash: string;
  trim: string;
  metal: string;
  skin: string;
  glove: string;
  boot: string;
  wood: string;
  /** 병과 빛(마법·독·등불) */
  light: string;
  lv: number;
}

const LAMP = 'rgba(255,214,130,0.95)';
const LIGHT: Record<TowerKind, string> = {
  arrow: LAMP,
  frost: 'rgba(170,220,255,0.95)',
  oven: 'rgba(255,150,60,0.95)',
  drum: LAMP,
  vine: 'rgba(170,230,120,0.9)',
  catapult: LAMP,
  storm: 'rgba(255,235,130,0.95)',
  poison: 'rgba(150,230,90,0.9)',
  shield: LAMP,
};

function lookOf(sd: Soldier, lv: number): Look {
  const own = fade(sd.look.cloth, 0.25);
  return {
    // 검은 외투에 병사 색을 아주 조금 섞는다(나란히 서도 구분되게)
    coat: mix('#2e2a2a', own, 0.18),
    sleeve: mix('#2a2626', own, 0.14),
    leg: '#24201e',
    cape: lv >= 3 ? mix('#1e1a1a', '#5a2a1a', 0.35) : '#1e1a1a',
    capeIn: lv >= 3 ? '#6a4a1e' : dark(own, 0.45),
    hood: mix('#2a2626', own, 0.12),
    sash: own,
    trim: lv >= 3 ? '#f0cc70' : '#e0b860',
    metal: '#5a5650',
    skin: '#c9a882',
    glove: '#3a2a1e',
    boot: '#2a1e16',
    wood: '#6a4a2c',
    light: LIGHT[sd.cls],
    lv,
  };
}

// ---------- 몸 ----------

const SH_L: Pt = [46, 78];
const SH_R: Pt = [94, 78];

function arm(ctx: Ctx, sh: Pt, el: Pt, hd: Pt, C: Look): void {
  ink(ctx, limb(sh, el, 12, 10), C.sleeve);
  ink(ctx, limb(el, hd, 10, 9), C.sleeve);
  // 손목 등불 띠
  ink(ctx, ell(hd[0] + (el[0] - hd[0]) * 0.18, hd[1] + (el[1] - hd[1]) * 0.18, 5.5, 5.5), C.sash, 1.8, false);
  ink(ctx, ell(hd[0], hd[1], 5.5, 5.5), C.glove, 2, false);
}

/** 등불 문장(가슴): 빛나는 작은 등 */
function lantern(ctx: Ctx, x: number, y: number, C: Look, r = 1): void {
  glow(ctx, x, y, 16 * r, LAMP, 0.95);
  ink(ctx, poly([[x - 4 * r, y - 8 * r], [x + 4 * r, y - 8 * r], [x + 3 * r, y - 6 * r], [x - 3 * r, y - 6 * r]]), C.trim, 1.4, false);
  ink(ctx, smooth([[x - 5 * r, y - 6 * r], [x + 5 * r, y - 6 * r], [x + 5 * r, y + 6 * r], [x - 5 * r, y + 6 * r]], 0.35), '#ffe6a0', 1.6, false);
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.ellipse(x, y, 2 * r, 3 * r, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 손에 든 등불(고리에 매달림) */
function handLantern(ctx: Ctx, x: number, y: number, C: Look): void {
  stroke(ctx, [[x, y], [x, y + 8]], C.metal, 1.4);
  glow(ctx, x, y + 16, 26, LAMP, 0.9);
  ink(ctx, poly([[x - 6, y + 8], [x + 6, y + 8], [x + 4, y + 11], [x - 4, y + 11]]), C.metal, 1.6, false);
  ink(ctx, smooth([[x - 7, y + 11], [x + 7, y + 11], [x + 7, y + 23], [x - 7, y + 23]], 0.3), '#ffe6a0', 1.8, false);
  ink(ctx, poly([[x - 6, y + 23], [x + 6, y + 23], [x + 4, y + 26], [x - 4, y + 26]]), C.metal, 1.6, false);
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.ellipse(x, y + 17, 2.6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

type Head = 'hood' | 'tallHood' | 'wide' | 'helm' | 'antler' | 'beak';

function head(ctx: Ctx, C: Look, kind: Head): void {
  ink(ctx, poly([[65, 60], [75, 60], [76, 72], [64, 72]]), dark(C.skin, 0.2), 1.6, false);
  ink(ctx, ell(70, 52, 8, 10), C.skin);
  // 그늘진 눈매와 굳은 입
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(70 + s * 1.5, 50);
    ctx.lineTo(70 + s * 5.5, 48.5);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(67, 58);
  ctx.lineTo(73, 58);
  ctx.stroke();
  if (kind === 'beak') {
    // 역병 약사: 부리 가면
    ink(ctx, smooth([[64, 52], [42, 62], [66, 60]], 0.3), '#d8cfb8', 2);
    ink(ctx, ell(66, 50, 3, 3), '#30382a', 1.4, false);
    ink(ctx, ell(74, 50, 3, 3), '#30382a', 1.4, false);
  }
  if (kind === 'wide' || kind === 'beak') {
    ink(ctx, ell(70, 42, 25, 5.5), C.hood);
    ink(ctx, poly([[60, 42], [61, 26], [79, 26], [80, 42]]), C.hood);
    ink(ctx, poly([[60, 35], [80, 35], [80, 39], [60, 39]]), C.trim, 1.4, false);
    return;
  }
  if (kind === 'helm') {
    // 철모 + 등불 깃털
    ink(ctx, new Path2D('M60,54 C58,34 82,34 80,54 L77,54 C77,44 63,44 63,54 Z'), C.metal);
    ink(ctx, poly([[69, 38], [71, 38], [71, 56], [69, 56]]), C.trim, 1.2, false);
    stroke(ctx, [[70, 38], [72, 26], [80, 18], [88, 20]], C.sash, 5);
    return;
  }
  const tall = kind === 'tallHood' ? 12 : 0;
  if (kind === 'antler') for (const s of [-1, 1]) stroke(ctx, [[70 + s * 7, 40], [70 + s * 14, 28], [70 + s * 22, 22], [70 + s * 16, 25], [70 + s * 19, 15]], C.wood, 2.6);
  ink(ctx, smooth([[56, 68], [57, 46], [64, 36 - tall], [76, 36 - tall], [83, 46], [84, 68], [78, 64], [78, 50], [62, 50], [62, 64]], 0.4), C.hood);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fill(ell(70, 49, 8, 4));
  // 두건 가장자리 금실
  ctx.strokeStyle = C.trim;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(62, 64);
  ctx.lineTo(62, 50);
  ctx.quadraticCurveTo(70, 46, 78, 50);
  ctx.lineTo(78, 64);
  ctx.stroke();
}

/** 망토: 어깨에서 오른쪽 뒤로 휘날린다(1단계는 짧게) */
function cape(ctx: Ctx, C: Look): void {
  const long = C.lv >= 2;
  const outer = long
    ? 'M48,74 C40,110 26,150 12,186 C30,178 44,190 60,182 C78,192 96,180 114,188 C128,176 136,150 132,118 C126,96 108,82 92,74 Z'
    : 'M48,74 C42,96 34,118 26,140 C40,134 52,142 64,136 C80,144 96,134 110,140 C118,126 118,104 112,92 C106,84 100,78 92,74 Z';
  ink(ctx, new Path2D(outer), C.cape);
  const inner = long
    ? 'M92,74 C108,82 126,96 132,118 C136,150 128,176 114,188 C120,160 118,120 92,74 Z'
    : 'M92,74 C104,82 114,92 112,104 C116,118 116,130 110,140 C112,122 108,100 92,74 Z';
  ink(ctx, new Path2D(inner), C.capeIn, 1.6, false);
}

function body(ctx: Ctx, C: Look, robe: boolean): void {
  if (robe) {
    // 바닥까지 내려오는 긴 외투(마법사·약사)
    ink(ctx, poly([[50, 110], [90, 110], [104, 190], [36, 190]]), C.coat);
    ink(ctx, poly([[64, 112], [76, 112], [80, 190], [60, 190]]), C.sash, 1.8);
    ink(ctx, poly([[34, 186], [54, 186], [54, 194], [32, 194]]), C.boot, 1.8);
    ink(ctx, poly([[86, 186], [106, 186], [108, 194], [86, 194]]), C.boot, 1.8);
  } else {
    // 다리(넓게 벌린 자세)
    ink(ctx, limb([62, 120], [52, 156], 15, 12), C.leg);
    ink(ctx, limb([52, 156], [46, 184], 12, 11), C.leg);
    ink(ctx, limb([78, 120], [90, 156], 15, 12), C.leg);
    ink(ctx, limb([90, 156], [96, 184], 12, 11), C.leg);
    ink(ctx, ell(52, 156, 6.5, 6), C.metal, 1.8);
    ink(ctx, ell(90, 156, 6.5, 6), C.metal, 1.8);
    ink(ctx, poly([[38, 178], [55, 178], [57, 193], [31, 193]]), C.boot);
    ink(ctx, poly([[87, 178], [104, 178], [111, 193], [85, 193]]), C.boot);
    // 겉옷 자락
    ink(ctx, poly([[54, 112], [86, 112], [96, 146], [44, 146]]), C.coat);
  }
  // 몸통: 넓은 어깨 → 좁은 허리
  ink(ctx, poly([[44, 72], [96, 72], [85, 118], [55, 118]]), C.coat);
  // 앞판(병사 색) + 등불 문장
  ink(ctx, poly([[60, 80], [80, 80], [82, robe ? 112 : 150], [70, robe ? 118 : 158], [58, robe ? 112 : 150]]), C.sash);
  lantern(ctx, 70, 98, C);
  // 허리띠
  ink(ctx, poly([[54, 114], [86, 114], [86, 121], [54, 121]]), '#3a2a1e', 1.8, false);
  ink(ctx, poly([[66, 113], [74, 113], [74, 122], [66, 122]]), C.trim, 1.4, false);
  // 목도리(어깨를 덮는 천)
  ink(ctx, smooth([[40, 80], [46, 66], [60, 64], [70, 70], [80, 64], [94, 66], [100, 80], [90, 86], [80, 80], [70, 86], [60, 80], [50, 86]], 0.45), dark(C.sash, 0.25), 2);
}

/** 3단계: 어깨 금장 / 영웅: 왕관 같은 등불 머리띠 */
function rank(ctx: Ctx, C: Look): void {
  if (C.lv >= 3) {
    for (const s of [-1, 1]) {
      const x = 70 + s * 26;
      ink(ctx, smooth([[x - 10, 80], [x - 7, 68], [x + 7, 68], [x + 10, 80], [x, 84]], 0.45), C.metal, 2);
      ctx.strokeStyle = C.trim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - 8, 77);
      ctx.quadraticCurveTo(x, 70, x + 8, 77);
      ctx.stroke();
    }
  }
}

function crown(ctx: Ctx): void {
  // 두건·모자 위에 얹힌 등불 관
  const p = poly([[59, 40], [61, 27], [65, 34], [70, 21], [75, 34], [79, 27], [81, 40]]);
  glow(ctx, 70, 30, 22, LAMP, 0.9);
  ink(ctx, p, '#f0cc70', 2.2, false);
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(70, 33, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- 병과별 자세 ----------

function pose(ctx: Ctx, cls: TowerKind, C: Look): void {
  switch (cls) {
    case 'arrow': {
      // 등불지기 궁수: 활을 당겨 겨눈다(왼쪽). 등에 등불 화살통
      ink(ctx, poly([[84, 66], [98, 60], [108, 100], [94, 106]]), '#3a2a1e');
      for (const [x, y] of [[88, 60], [94, 56], [100, 58]] as Pt[]) stroke(ctx, [[x, y + 8], [x - 1, y - 8]], '#e8dcc0', 1.6);
      body(ctx, C, false);
      head(ctx, C, 'hood');
      const bow = new Path2D('M22,34 C2,64 2,108 22,140 L18,140 C-2,108 -2,64 18,34 Z');
      ink(ctx, bow, C.wood, 2.2);
      stroke(ctx, [[20, 36], [58, 74], [20, 138]], '#e8dcc0', 0.8);
      arm(ctx, SH_L, [30, 82], [14, 86], C);
      arm(ctx, SH_R, [86, 66], [60, 72], C);
      stroke(ctx, [[8, 86], [64, 72]], C.wood, 1.8);
      glow(ctx, 4, 87, 12, LAMP, 0.9);
      ink(ctx, poly([[0, 87], [9, 82], [9, 91]]), '#ffe6a0', 1.2, false);
      break;
    }
    case 'frost':
    case 'storm':
    case 'oven': {
      // 등불 마법사: 등불 달린 지팡이를 세우고, 한 손으로 빛을 들어 올린다
      body(ctx, C, true);
      head(ctx, C, cls === 'oven' ? 'wide' : cls === 'frost' ? 'tallHood' : 'hood');
      stroke(ctx, [[108, 30], [104, 192]], C.wood, 4.4);
      handLantern(ctx, 108, 14, C);
      arm(ctx, SH_R, [104, 94], [106, 100], C);
      arm(ctx, SH_L, [32, 62], [26, 42], C);
      glow(ctx, 24, 32, 30, C.light, 1);
      if (cls === 'oven') ink(ctx, new Path2D('M24,14 C14,26 16,36 24,38 C32,36 34,26 24,14 Z'), '#ffb060', 1.8, false);
      else ink(ctx, ell(24, 32, 6, 6), '#fffaf0', 1.4, false);
      if (cls === 'storm') {
        ctx.strokeStyle = '#fff3a0';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(18, 22);
        ctx.lineTo(10, 34);
        ctx.lineTo(16, 35);
        ctx.lineTo(6, 52);
        ctx.stroke();
      }
      if (cls === 'frost') {
        ctx.strokeStyle = '#e8f6ff';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(24 - Math.cos(a) * 11, 32 - Math.sin(a) * 11);
          ctx.lineTo(24 + Math.cos(a) * 11, 32 + Math.sin(a) * 11);
          ctx.stroke();
        }
      }
      break;
    }
    case 'drum': {
      // 북잡이: 등불 깃발을 높이 들고, 허리에 전쟁 북
      body(ctx, C, false);
      head(ctx, C, 'helm');
      stroke(ctx, [[108, 8], [100, 192]], C.wood, 3.6);
      ink(ctx, new Path2D('M108,10 C94,8 72,16 56,10 L60,26 L52,42 C72,46 92,38 106,42 Z'), C.sash, 2.2);
      lantern(ctx, 82, 26, C, 0.8);
      ink(ctx, poly([[40, 124], [64, 124], [62, 150], [42, 150]]), '#4a3020');
      ink(ctx, ell(52, 124, 12, 4), '#d8cfb8', 2);
      arm(ctx, SH_R, [108, 70], [104, 56], C);
      arm(ctx, SH_L, [34, 100], [44, 114], C);
      stroke(ctx, [[44, 114], [54, 102]], C.wood, 2.4);
      break;
    }
    case 'vine': {
      // 가시 사냥꾼: 뿔 두건, 가시 덩굴 채찍을 휘두른다
      body(ctx, C, false);
      head(ctx, C, 'antler');
      arm(ctx, SH_R, [104, 96], [108, 112], C);
      arm(ctx, SH_L, [30, 90], [20, 104], C);
      const v = new Path2D('M20,104 C4,96 10,64 2,54 C-4,46 0,34 10,32');
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.5;
      ctx.stroke(v);
      ctx.strokeStyle = '#5a7a3a';
      ctx.lineWidth = 3.4;
      ctx.stroke(v);
      for (const [x, y] of [[8, 86], [6, 64], [2, 48]] as Pt[]) ink(ctx, poly([[x, y], [x - 7, y - 3], [x - 1, y + 4]]), '#3a4a2a', 1.2, false);
      glow(ctx, 10, 32, 14, C.light, 0.9);
      break;
    }
    case 'catapult': {
      // 투석병: 바위를 머리 위로 들어 올린다
      body(ctx, C, false);
      head(ctx, C, 'helm');
      arm(ctx, SH_L, [38, 58], [52, 38], C);
      arm(ctx, SH_R, [102, 58], [88, 38], C);
      ink(ctx, smooth([[46, 32], [54, 14], [76, 8], [96, 18], [98, 34], [80, 42], [58, 42]], 0.5), '#6e685e');
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(60, 22);
      ctx.lineTo(70, 28);
      ctx.lineTo(80, 22);
      ctx.stroke();
      break;
    }
    case 'poison': {
      // 역병 약사: 부리 가면, 긴 외투, 초록빛 약병을 들어 올린다
      body(ctx, C, true);
      head(ctx, C, 'beak');
      arm(ctx, SH_R, [104, 96], [100, 110], C);
      handLantern(ctx, 100, 106, C);
      arm(ctx, SH_L, [30, 70], [22, 52], C);
      glow(ctx, 20, 40, 24, C.light, 1);
      ink(ctx, smooth([[12, 50], [28, 50], [26, 34], [14, 34]], 0.4), '#8ec05a', 1.8);
      ink(ctx, poly([[16, 26], [24, 26], [24, 34], [16, 34]]), C.wood, 1.4, false);
      break;
    }
    case 'shield': {
      // 방패병: 큰 방패를 앞(왼쪽)에 세우고 짧은 창을 든다. 허리 등불은 방패에 가리지 않게 오른쪽
      body(ctx, C, false);
      head(ctx, C, 'helm');
      stroke(ctx, [[110, 34], [104, 176]], C.wood, 3.6);
      ink(ctx, poly([[106, 34], [110, 16], [114, 34]]), C.metal, 1.6, false);
      arm(ctx, SH_R, [106, 96], [106, 104], C);
      arm(ctx, SH_L, [34, 96], [30, 108], C);
      lantern(ctx, 90, 132, C, 0.7);
      const sh = new Path2D('M8,66 C26,58 52,58 70,66 L70,124 C66,150 50,166 39,174 C28,166 12,150 8,124 Z');
      ink(ctx, sh, C.sash, 2.6);
      ink(ctx, new Path2D('M16,72 C30,66 48,66 62,72 L62,122 C58,142 48,156 39,162 C30,156 20,142 16,122 Z'), dark(C.sash, 0.3), 1.6, false);
      stroke(ctx, [[39, 70], [39, 160]], C.trim, 2.4);
      stroke(ctx, [[18, 104], [60, 104]], C.trim, 2.4);
      glow(ctx, 39, 104, 10, LAMP, 0.8);
      ink(ctx, ell(39, 104, 4.5, 4.5), '#ffe6a0', 1.4, false);
      break;
    }
  }
}

/** 병사 한 명(단계 lv 1~4), 112×136 */
export function drawHeroSoldier(sd: Soldier, lv: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  const C = lookOf(sd, lv);
  // 땅 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(W / 2 + 2, 122, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // 발밑 등불 빛 고리(단계가 오를수록 밝게)
  glow(ctx, W / 2, 120, 40 + lv * 4, LAMP, 0.18 + lv * 0.08);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(S, S);
  // 뒤 광휘: 등불 빛이 몸을 감싼다(영웅이면 크게)
  glow(ctx, 70, 104, lv >= 4 ? 120 : 90, lv >= 4 ? 'rgba(255,200,90,0.95)' : 'rgba(255,210,120,0.75)', lv >= 4 ? 0.8 : 0.4);
  cape(ctx, C);
  pose(ctx, sd.cls, C);
  rank(ctx, C);
  if (lv >= 4) crown(ctx);
  ctx.restore();
  // 2·3단계 계급장(오른쪽 위)
  if (lv === 2 || lv === 3) {
    const c = lv === 3 ? '#f0cc70' : '#b8b8b0';
    for (let i = 0; i < lv - 1; i++) {
      const y = 8 + i * 7;
      const p = poly([[94, y], [101, y + 4], [108, y], [108, y + 4], [101, y + 8], [94, y + 4]]);
      ctx.fillStyle = c;
      ctx.fill(p);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke(p);
    }
  }
  return cv;
}
