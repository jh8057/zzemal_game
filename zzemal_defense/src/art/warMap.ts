// 작전 지도(2026-12-13 그림 방향 D, 사용자 선택 "전략맵에 쓰기"): 지휘관 탁자 위 양피지 지도와 나무 말.
// 메뉴의 챕터 고르기에 쓴다. 말에는 그 챕터 최종 보스의 실루엣을 새긴다(테두리 색은 장면이 상태에 맞춰 그린다).
import type { EnemyKind } from '../config';
import { shadowLookPaths } from './shadowArmy';

function canvas(w: number, h: number): { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return { cv, ctx: cv.getContext('2d')! };
}

/** 정해진 씨앗으로 늘 같은 무늬를 만드는 난수 */
function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** 지도 위 챕터 자리(0~1 비율). 굽이굽이 이어지는 진군로 */
export const WAR_SPOTS: [number, number][] = [
  [0.07, 0.72],
  [0.17, 0.4],
  [0.28, 0.18],
  [0.38, 0.46],
  [0.48, 0.74],
  [0.58, 0.46],
  [0.67, 0.18],
  [0.77, 0.44],
  [0.86, 0.72],
  [0.94, 0.36],
];

/** 양피지 지도 한 장(w×h): 육각 칸, 얼룩, 강, 나침반, 진군로(점선), 가장자리 그을림 */
export function drawWarMap(w: number, h: number): HTMLCanvasElement {
  const { cv, ctx } = canvas(w, h);
  const bg = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * 0.7);
  bg.addColorStop(0, '#efe2c2');
  bg.addColorStop(1, '#cfb586');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const r = rng(11);
  for (let i = 0; i < w * h * 0.004; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(90,60,20,0.05)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(r() * w, r() * h, 2, 2);
  }
  // 얼룩
  for (let i = 0; i < 4; i++) {
    const x = r() * w;
    const y = r() * h;
    const rr = 30 + r() * 50;
    const g = ctx.createRadialGradient(x, y, rr * 0.6, x, y, rr);
    g.addColorStop(0, 'rgba(140,100,50,0)');
    g.addColorStop(0.85, 'rgba(140,100,50,0.10)');
    g.addColorStop(1, 'rgba(140,100,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // 육각 칸
  ctx.strokeStyle = 'rgba(110,80,40,0.16)';
  ctx.lineWidth = 1;
  const R = 22;
  for (let y = 0, row = 0; y < h + R; y += R * 1.5, row++)
    for (let x = row % 2 ? R * 0.866 : 0; x < w + R; x += R * 1.732) {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + Math.PI / 6;
        ctx.lineTo(x + R * Math.cos(a), y + R * Math.sin(a));
      }
      ctx.closePath();
      ctx.stroke();
    }
  // 강 한 줄기
  ctx.strokeStyle = 'rgba(70,110,140,0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w * 0.05, h * 0.9);
  ctx.bezierCurveTo(w * 0.3, h * 0.6, w * 0.45, h * 0.95, w * 0.62, h * 0.55);
  ctx.bezierCurveTo(w * 0.75, h * 0.25, w * 0.9, h * 0.4, w * 0.98, h * 0.1);
  ctx.stroke();
  // 나침반(오른쪽 아래)
  const cx = w - 60;
  const cy = h - 60;
  ctx.strokeStyle = 'rgba(90,60,30,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120,40,30,0.6)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 34);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx - 7, cy);
  ctx.fill();
  ctx.fillStyle = 'rgba(90,60,30,0.5)';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 34);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx - 7, cy);
  ctx.fill();
  // 진군로: 챕터 자리를 잇는 붉은 점선
  ctx.strokeStyle = 'rgba(140,40,30,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  WAR_SPOTS.forEach(([fx, fy], i) => (i ? ctx.lineTo(fx * w, fy * h) : ctx.moveTo(fx * w, fy * h)));
  ctx.stroke();
  ctx.setLineDash([]);
  // 가장자리 그을림
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.62);
  v.addColorStop(0, 'rgba(80,50,20,0)');
  v.addColorStop(1, 'rgba(80,50,20,0.45)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  return cv;
}

/** 나무 말(size×size): 두께 있는 원판 + 나뭇결 + 보스 실루엣을 새김 + 색 테(ring) */
export function drawWarToken(kind: EnemyKind, size: number, ring: string): HTMLCanvasElement {
  const { cv, ctx } = canvas(size, size);
  const k = size / 100;
  ctx.scale(k, k);
  const cx = 50;
  const cy = 46;
  const R = 40;
  ctx.fillStyle = 'rgba(40,25,10,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 3, cy + 12, R, R * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5530';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 7, R, R * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  const wg = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, R);
  wg.addColorStop(0, '#f0d3a2');
  wg.addColorStop(1, '#c79a60');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R, R * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, R, R * 0.92, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(120,80,40,0.18)';
  ctx.lineWidth = 1;
  for (let i = -4; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - R, cy + i * 9);
    ctx.bezierCurveTo(cx - 10, cy + i * 9 - 5, cx + 10, cy + i * 9 + 5, cx + R, cy + i * 9);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.strokeStyle = ring;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R - 4, R * 0.92 - 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  // 실루엣 새기기: 아래로 밝은 선(깎인 가장자리) + 어두운 홈
  const s = 0.6;
  ctx.save();
  ctx.translate(cx - 50 * s, cy - 54 * s);
  ctx.scale(s, s);
  const paths = shadowLookPaths(kind);
  ctx.save();
  ctx.translate(0, 2.4);
  ctx.fillStyle = 'rgba(255,240,210,0.8)';
  for (const p of paths) ctx.fill(p);
  ctx.restore();
  ctx.fillStyle = '#4a1e18';
  for (const p of paths) ctx.fill(p);
  ctx.restore();
  return cv;
}
