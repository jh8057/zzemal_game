// 길가의 옛 등불 그림(D-06). 한 칸 96px 기준이고 화면에서는 절반으로 줄인다. 병사와 같은 굵은 갈색 외곽선을 쓴다.
const INK = '#3a2a30';
export const POST_W = 120;
export const POST_H = 184;

export type PostLook = 'cold' | 'warm' | 'lit';

const GLASS: Record<PostLook, [string, string]> = {
  cold: ['#5b5872', '#37344a'],
  warm: ['#e8a860', '#8a5a48'],
  lit: ['#fff3c4', '#ffb04a'],
};

function shape(c: CanvasRenderingContext2D, fill: string | CanvasGradient, pts: number[], line = 5): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = line;
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.stroke();
}

/** 돌 받침 위 기둥에 걸린 여섯모 등불. cold 꺼짐 · warm 불씨가 붙는 중 · lit 켜짐 */
export function drawLanternPost(look: PostLook): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = POST_W;
  cv.height = POST_H;
  const c = cv.getContext('2d')!;
  const wood = look === 'lit' ? '#9a6a48' : '#7a6058';
  const stone = look === 'lit' ? '#c8b8a0' : '#9a94a0';
  c.fillStyle = 'rgba(40,24,48,0.28)';
  c.beginPath();
  c.ellipse(60, 170, 44, 10, 0, 0, Math.PI * 2);
  c.fill();
  shape(c, stone, [28, 170, 32, 150, 88, 150, 94, 170]);
  shape(c, stone, [38, 150, 42, 136, 80, 136, 84, 150]);
  shape(c, wood, [53, 138, 54, 88, 68, 88, 69, 138]);
  // 이끼와 금
  c.fillStyle = look === 'lit' ? '#93b85a' : '#748a78';
  c.beginPath();
  c.ellipse(42, 152, 11, 5, 0, 0, Math.PI * 2);
  c.ellipse(82, 166, 9, 4, 0, 0, Math.PI * 2);
  c.fill();
  // 등불 집
  const g = c.createRadialGradient(60, 62, 4, 60, 62, 32);
  g.addColorStop(0, GLASS[look][0]);
  g.addColorStop(1, GLASS[look][1]);
  shape(c, g, [34, 44, 86, 44, 80, 86, 40, 86]);
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(51, 45);
  c.lineTo(53, 85);
  c.moveTo(69, 45);
  c.lineTo(67, 85);
  c.stroke();
  const roof = look === 'lit' ? '#c8743c' : '#665a70';
  shape(c, roof, [34, 94, 38, 85, 82, 85, 86, 94]);
  shape(c, roof, [24, 46, 44, 24, 76, 24, 96, 46]);
  shape(c, roof, [52, 25, 54, 13, 66, 13, 68, 25]);
  if (look !== 'cold') {
    // 불꽃과 작은 웃는 눈: 등불빛 눈은 이 게임의 표식
    const s = look === 'lit' ? 1 : 0.6;
    c.fillStyle = '#ff8a3a';
    c.beginPath();
    c.moveTo(60, 72 - 24 * s);
    c.quadraticCurveTo(60 + 15 * s, 72 - 4 * s, 60, 76);
    c.quadraticCurveTo(60 - 15 * s, 72 - 4 * s, 60, 72 - 24 * s);
    c.fill();
    c.fillStyle = '#fff6d0';
    c.beginPath();
    c.ellipse(60, 69, 5 * s, 7 * s, 0, 0, Math.PI * 2);
    c.fill();
  } else {
    // 깨진 유리 금
    c.strokeStyle = '#a8a4c0';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(74, 50);
    c.lineTo(68, 60);
    c.lineTo(76, 68);
    c.stroke();
  }
  return cv;
}

/** 바닥에 퍼지는 따뜻한 빛 웅덩이 */
export function drawLanternGlow(size: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d')!;
  const r = size / 2;
  const g = c.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,214,120,0.85)');
  g.addColorStop(0.55, 'rgba(255,170,70,0.38)');
  g.addColorStop(0.92, 'rgba(255,150,60,0.16)');
  g.addColorStop(1, 'rgba(255,150,60,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}
