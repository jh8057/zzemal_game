// DK-01: chapter art only. Landmarks occupy reserved, non-walkable cells.
// The same chapter and time always give the same scenery; no gameplay RNG.
import type { World } from '../logic/world';
import { TILE } from '../config';
const TOON_TILE = TILE * 2;

export interface Scenery {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
  effect: 'leaf' | 'firefly' | 'snow' | 'maple' | 'star' | 'spray' | 'wave' | 'dust' | 'ember' | 'cloud';
  count: number;
}

export const CHAPTER_SCENERY: Partial<Record<number, Scenery>> = {
  1: { name: '숲 예배당 종탑', x: 8, y: 6, width: 3, height: 1, color: 0xc6db70, effect: 'leaf', count: 18 },
  2: { name: '늪 수도원 문', x: 4, y: 6, width: 4, height: 1, color: 0xd6e7a0, effect: 'firefly', count: 17 },
  3: { name: '얼어붙은 거인상', x: 6, y: 5, width: 4, height: 1, color: 0xe9f9ff, effect: 'snow', count: 22 },
  4: { name: '무너진 갱도 입구', x: 5, y: 5, width: 4, height: 2, color: 0xdc8b40, effect: 'maple', count: 19 },
  5: { name: '부서진 관측소 돔', x: 7, y: 6, width: 4, height: 1, color: 0xe9d8ff, effect: 'star', count: 16 },
  6: { name: '세 갈래 돌 샘', x: 12, y: 5, width: 4, height: 1, color: 0xd5f3ed, effect: 'spray', count: 18 },
  7: { name: '불 꺼진 등대', x: 8, y: 6, width: 4, height: 1, color: 0xb0e1da, effect: 'wave', count: 18 },
  8: { name: '무너진 성문', x: 10, y: 6, width: 4, height: 1, color: 0xe6dbbd, effect: 'dust', count: 20 },
  9: { name: '식은 대장간 화로', x: 2, y: 5, width: 3, height: 2, color: 0xf5a65b, effect: 'ember', count: 20 },
  10: { name: '멈춘 대종', x: 9, y: 2, width: 2, height: 2, color: 0xfff0c7, effect: 'cloud', count: 14 },
};

export function sceneryFits(w: World, s: Scenery): boolean {
  if (s.width <= 0 || s.height <= 0) return false;
  for (let y = s.y; y < s.y + s.height; y++)
    for (let x = s.x; x < s.x + s.width; x++) {
      const p = { x, y };
      if (!w.inBounds(p) || w.walkable(p) || w.isPath(p)) return false;
    }
  return true;
}

type Ctx = CanvasRenderingContext2D;
const ink = '#44363c';
function poly(c: Ctx, fill: string, ...pts: number[]): void {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath(); c.fillStyle = fill; c.fill();
  c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
}
function rect(c: Ctx, x: number, y: number, w: number, h: number, fill: string, outline = true): void {
  c.fillStyle = fill; c.fillRect(x, y, w, h);
  if (outline) { c.strokeStyle = ink; c.lineWidth = 2; c.strokeRect(x, y, w, h); }
}
function oval(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, outline = false): void {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill; c.fill();
  if (outline) { c.strokeStyle = ink; c.lineWidth = 2; c.stroke(); }
}
function arch(c: Ctx, x: number, y: number, w: number, h: number, fill: string): void {
  c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + w / 2);
  c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  c.lineTo(x + w, y + h); c.closePath(); c.fillStyle = fill; c.fill();
  c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
}
function line(c: Ctx, color: string, width: number, ...pts: number[]): void {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function base(c: Ctx, fill: string): void {
  oval(c, 126, 83, 109, 11, '#26343c55');
  poly(c, fill, 16, 70, 49, 61, 210, 62, 240, 76, 221, 88, 38, 88);
}
function bell(c: Ctx, x: number, y: number, s = 1): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  poly(c, '#bc9250', -10, 1, -7, -10, 0, -13, 7, -10, 10, 1, 14, 6, -14, 6);
  oval(c, 0, 9, 3, 3, '#6d4d37');
  line(c, '#f0d89b', 2, -7, 2, 7, 2); c.restore();
}
function chapel(c: Ctx): void {
  base(c, '#81917b');
  rect(c, 44, 39, 111, 38, '#c3b59a');
  poly(c, '#5a7160', 35, 40, 100, 18, 165, 40);
  rect(c, 140, 21, 38, 59, '#b3aa94');
  poly(c, '#526958', 133, 23, 159, 3, 186, 23);
  arch(c, 150, 29, 18, 26, '#4c4c44'); bell(c, 159, 43, 0.48);
  arch(c, 91, 51, 20, 26, '#5c554b');
  arch(c, 57, 48, 12, 18, '#91baaf');
  arch(c, 122, 48, 12, 18, '#91baaf');
  for (const [x, y] of [[40,70],[175,72],[193,75],[66,79],[130,36]]) oval(c, x, y, 13, 5, '#738c53');
  line(c, '#d6c7ad', 2, 146, 59, 171, 59);
}


function abbey(c: Ctx): void {
  base(c, '#829695');
  for (const x of [47,165]) {
    rect(c,x,25,43,53,'#a0ad9c');
    poly(c,'#798c80',x-4,26,x+21,9,x+47,26);
    arch(c,x+14,37,14,21,'#526a68');
    line(c,'#c4cbb0',2,x+7,62,x+37,62);
  }
  poly(c,'#a8b5a4',89,77,89,42,104,25,128,18,151,25,166,42,166,77);
  arch(c,108,36,39,42,'#3b6466');
  rect(c,31,71,192,9,'#5e8984',false);
  for(const x of [30,80,179,223]) {
    line(c,'#577d60',3,x,78,x-5,58,x+3,47);
    oval(c,x+5,58,7,3,'#8fa779');
  }
  line(c,'#b8d2c2',2,13,86,62,86,83,82,150,82,177,86,242,86);
}


function giant(c: Ctx): void {
  base(c, '#a9c6d4');
  // An ancient, recumbent stone giant, with fractured crown and ice cloak.
  poly(c,'#7194ad',28,72,39,48,68,44,100,48,132,33,170,41,199,61,234,67,218,83,45,84);
  poly(c,'#c6dce9',42,60,52,30,67,16,87,19,103,33,103,60,83,73,62,70);
  poly(c,'#ddeef3',53,33,62,12,70,23,82,6,88,24,102,15,101,37);
  line(c,'#456785',3,57,44,69,42,76,46,89,41,98,44);
  line(c,'#6d879d',3,70,55,84,55,91,52);
  poly(c,'#d4e8ed',99,66,113,33,153,18,181,32,192,65,164,77,122,76);
  poly(c,'#a5c3d7',172,62,188,44,217,49,230,68,215,75,183,72);
  for(const [x,y] of [[45,67],[110,54],[136,76],[202,71]]) poly(c,'#eff9fc',x-9,y,x,y-14,x+7,y,x+2,y+9);
  line(c,'#91b4c7',2,127,35,142,42,133,54,146,63);
}


function mine(c: Ctx): void {
  base(c, '#876a56');
  poly(c,'#a0836a',19,70,28,40,61,22,99,16,127,33,154,69,137,80,40,80);
  arch(c,53,30,62,48,'#47343a');
  for(const x of [48,113]) rect(c,x,35,7,43,'#a87851');
  poly(c,'#b18a64',40,36,77,14,123,36,119,43,78,23,43,43);
  line(c,'#624733',3,80,63,63,86,118,86,103,63);
  rect(c,164,46,58,25,'#826351');
  poly(c,'#a78464',162,44,172,37,212,40,225,46,218,65,170,65);
  oval(c,174,74,9,9,'#4e4141',true); oval(c,212,74,9,9,'#4e4141',true);
  for(const [x,y] of [[177,39],[196,41],[208,37]]) poly(c,'#bba38e',x-7,y,x-4,y-9,x+6,y-8,x+10,y);
  line(c,'#dfbd83',3,27,76,38,80,54,77);
}


function observatory(c: Ctx): void {
  base(c, '#777998');
  rect(c,63,51,129,28,'#9696bc');
  c.beginPath(); c.moveTo(64,51); c.bezierCurveTo(66,13,110,4,145,15); c.lineTo(133,27); c.lineTo(148,34); c.lineTo(138,50); c.closePath();
  c.fillStyle='#aaa9d5';c.fill();c.strokeStyle=ink;c.lineWidth=2;c.stroke();
  poly(c,'#777fae',148,15,175,27,192,51,153,51,159,35,144,29);
  line(c,'#e0d7ed',2,83,47,99,25,116,18);
  rect(c,97,63,20,16,'#4d536e');
  poly(c,'#b5b3d7',143,47,174,19,183,22,154,55);
  oval(c,180,20,7,7,'#5c6f96',true);
  for(const [x,y] of [[33,73],[214,73],[228,77]]) poly(c,'#c9b3e7',x-8,y,x-5,y-17,x+3,y-24,x+10,y-12,x+9,y);
}


function fountain(c: Ctx): void {
  base(c, '#95ad94');
  // three stone basins of the sanctuary, visibly joined by water channels
  for(const [x,y] of [[55,69],[128,58],[201,69]]) {
    oval(c,x,y+7,35,14,'#889d9a',true);
    oval(c,x,y,35,14,'#cccbbb',true);
    oval(c,x,y,27,9,'#72bfc4',true);
    rect(c,x-5,y-29,10,23,'#a6b9b1');
    oval(c,x,y-31,12,5,'#d5ddd2',true);
    line(c,'#c7edf0',3,x-8,y-30,x-14,y-17,x-14,y-4);
    line(c,'#c7edf0',3,x+8,y-30,x+14,y-17,x+14,y-4);
  }
  line(c,'#6faeb8',5,87,73,100,79,156,79,170,73);
}


function lighthouse(c: Ctx): void {
  base(c, '#929e8e');
  poly(c,'#b8a68c',93,77,101,29,126,29,139,77);
  poly(c,'#7e9f9a',104,53,132,53,135,64,100,64);
  rect(c,96,17,37,19,'#617478');
  rect(c,103,20,23,13,'#43565b');
  poly(c,'#7c6c61',90,17,115,2,140,17);
  rect(c,89,32,51,5,'#a99671');
  arch(c,109,65,10,12,'#66564a');
  poly(c,'#918f80',39,78,48,55,67,51,86,78);
  poly(c,'#aaa58c',158,76,172,49,190,53,209,76);
  line(c,'#d1e4c8',2,21,85,55,85,67,81,83,84);
  line(c,'#d1e4c8',2,155,87,181,84,222,84,236,88);
}


function castleGate(c: Ctx): void {
  base(c,'#8b9293');
  poly(c,'#9a9e99',20,76,20,37,32,37,32,23,44,23,44,38,65,38,65,25,77,25,77,43,90,43,90,76);
  poly(c,'#adb0ab',87,76,87,30,102,30,102,17,114,17,114,29,141,29,141,17,153,17,153,30,168,30,168,76);
  arch(c,108,37,39,40,'#535a60');
  poly(c,'#858e8f',168,77,168,45,180,41,180,24,195,28,195,43,216,47,235,76);
  for(const y of [47,61,72]) line(c,'#747f80',1.6,26,y,78,y);
  line(c,'#747f80',2,164,34,154,46,165,54,155,68);
  line(c,'#62584c',2,54,38,54,5);
  poly(c,'#997b65',55,6,92,12,83,22,56,19);
  for(const [x,y] of [[32,78],[84,79],[188,76],[225,80]]) rect(c,x,y,15,6,'#b0b3aa');
}


function forge(c: Ctx): void {
  base(c,'#655252');
  poly(c,'#8e746b',47,75,47,41,62,25,93,20,126,34,137,75);
  rect(c,76,5,28,28,'#7e6865');
  poly(c,'#a58c78',71,8,109,8,109,17,72,17);
  arch(c,65,36,53,40,'#43343a');
  oval(c,91,67,17,4,'#a46b46');
  rect(c,57,76,69,6,'#b18b72');
  poly(c,'#6c7780',155,52,199,52,221,44,218,57,194,65,184,75,165,75,171,63,155,60);
  rect(c,167,75,26,7,'#806348');
  line(c,'#c0a088',4,147,71,147,43,161,34);
  for(const x of [36,130,235]) poly(c,'#a16c53',x-6,79,x,67,x+8,79);
}


function greatBell(c: Ctx): void {
  oval(c,128,83,102,10,'#d4c6b8',true);
  poly(c,'#c4b9b0',45,81,61,13,78,13,73,80);
  poly(c,'#c4b9b0',183,80,178,13,195,13,211,81);
  poly(c,'#f0d7a0',46,13,128,2,211,13,208,21,128,13,49,21);
  rect(c,116,13,24,12,'#927959');
  c.save();c.translate(128,52);c.scale(3.15,2.3);
  bell(c,0,0,1);c.restore();
  line(c,'#e5c485',2,88,62,168,62);
  oval(c,128,78,9,3,'#93744b');
  for(const x of [29,226]) { oval(c,x,87,24,5,'#f5e6ce'); oval(c,x+10,84,18,7,'#fff1db'); }
}

/** Keep all paint, including shadow and stroke, inside the reserved footprint. */
export function drawChapterLandmark(c: Ctx, w: World): void {
  const s = CHAPTER_SCENERY[w.chapter.id];
  if (!s || !sceneryFits(w, s)) return;
  c.save();
  c.beginPath(); c.rect(s.x * TOON_TILE, s.y * TOON_TILE, s.width * TOON_TILE, s.height * TOON_TILE); c.clip();
  c.translate(s.x * TOON_TILE, s.y * TOON_TILE);
  c.scale(s.width * TOON_TILE / 256, s.height * TOON_TILE / 96);
  switch (w.chapter.id) {
    case 1: chapel(c); break;
    case 2: abbey(c); break;
    case 3: giant(c); break;
    case 4: mine(c); break;
    case 5: observatory(c); break;
    case 6: fountain(c); break;
    case 7: lighthouse(c); break;
    case 8: castleGate(c); break;
    case 9: forge(c); break;
    case 10: greatBell(c); break;
  }
  c.restore();
}

/** A bounded, deterministic animation position. Positions stay inside the map. */
export function sceneryParticle(s: Scenery, i: number, time: number, width: number, height: number) {
  const wrap = (n: number) => ((n % 1) + 1) % 1;
  const a = wrap(i * 0.61803398875 + s.x * 0.071);
  const b = wrap(i * 0.41421356237 + s.y * 0.097);
  const rise = s.effect === 'ember' || s.effect === 'spray' ? -1 : 1;
  const horizontal = s.effect === 'snow' || s.effect === 'cloud' || s.effect === 'wave' ? 0.046 : 0.014;
  return {
    x: 12 + wrap(a + time * horizontal) * Math.max(0, width - 24),
    y: 12 + wrap(b + time * 0.022 * rise) * Math.max(0, height - 24),
    pulse: 0.5 + 0.5 * Math.sin(time * 1.7 + i * 2.4),
  };
}
