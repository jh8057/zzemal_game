// 맵 위 짧은 효과(폭발·서리 번쩍임·쓰러짐 파편·번개·독구름·화살비) 모양과 그리기.
// GameScene이 규칙 사건을 받아 목록에 넣고, 매 프레임 drawEffects로 수명을 줄이며 그린다.
import type Phaser from 'phaser';
import { TILE, TOP } from '../config';

export interface Effect {
  kind: 'explosion' | 'pulse' | 'poof' | 'bolt' | 'cloud' | 'rain';
  /** pulse: 칸 모양 범위라면 번쩍일 칸들 */
  tiles?: { x: number; y: number }[];
  /** bolt: 번개가 지나간 점들(타일 좌표) */
  points?: { x: number; y: number }[];
  /** poof: 쓰러질 때 튀는 픽셀 파편 */
  bits?: { vx: number; vy: number; size: number }[];
  /** poof 파편 색, pulse 고리 색 */
  color?: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  max: number;
}

/** 수명을 dt만큼 줄이고 남은 효과를 그린 뒤, 남은 효과 목록을 돌려준다 */
export function drawEffects(g: Phaser.GameObjects.Graphics, effects: Effect[], dt: number): Effect[] {
  const alive = effects.filter((ef) => (ef.life -= dt) > 0);
  for (const ef of alive) {
    const k = ef.life / ef.max;
    if (ef.kind === 'poof') {
      const tt = ef.max - ef.life;
      for (const b of ef.bits ?? []) {
        const bx = Math.round((ef.x * TILE + b.vx * tt) / 3) * 3;
        const by = Math.round((TOP + ef.y * TILE + b.vy * tt + 160 * tt * tt) / 3) * 3;
        g.fillStyle(0x1c1428, k).fillRect(bx - 1, by - 1, b.size + 2, b.size + 2);
        g.fillStyle(ef.color ?? 0xffffff, k).fillRect(bx, by, b.size, b.size);
      }
      continue;
    }
    if (ef.kind === 'explosion') {
      g.fillStyle(0xffb347, 0.5 * k);
      g.fillCircle(ef.x * TILE, TOP + ef.y * TILE, ef.radius * TILE * (1.2 - k * 0.4));
    } else if (ef.kind === 'bolt' && ef.points) {
      // 지그재그 번개: 점 사이를 몇 번 꺾어 그린다
      const pts = ef.points.map((q) => ({ x: q.x * TILE, y: TOP + q.y * TILE }));
      for (const [width, c] of [[6, 0x6a4ad8], [2, 0xfff8c8]] as const) {
        g.lineStyle(width, c, k);
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1];
          const b = pts[i];
          for (let j = 1; j <= 3; j++) {
            const f = j / 3;
            const jx = j < 3 ? (Math.sin(i * 7 + j * 3 + ef.life * 40) * 6) : 0;
            g.lineTo(a.x + (b.x - a.x) * f + jx, a.y + (b.y - a.y) * f - jx * 0.5);
          }
        }
        g.strokePath();
      }
    } else if (ef.kind === 'rain') {
      // 화살비: 둘레가 번쩍이고 화살 줄기가 위에서 떨어져 꽂힌다
      const cx = ef.x * TILE;
      const cy = TOP + ef.y * TILE;
      const r = ef.radius * TILE;
      g.fillStyle(0xfff1c2, 0.22 * k).fillCircle(cx, cy, r);
      g.lineStyle(2, 0xffd54a, 0.8 * k).strokeCircle(cx, cy, r);
      const fall = 1 - k;
      for (let i = 0; i < 12; i++) {
        const a = i * 2.39996;
        const d = r * Math.sqrt((i + 0.5) / 12);
        const ax = cx + Math.cos(a) * d;
        const ay = cy + Math.sin(a) * d * 0.8;
        const top = ay - 40 * (1 - Math.min(1, fall * 2 + (i % 3) * 0.15));
        g.lineStyle(2, 0x2a1d17, k).lineBetween(ax, top - 12, ax, top);
        g.fillStyle(0xe8d3a8, k).fillRect(ax - 2, top - 14, 4, 3);
      }
    } else if (ef.kind === 'cloud') {
      g.fillStyle(0x7ad84a, 0.18 * k);
      g.fillCircle(ef.x * TILE, TOP + ef.y * TILE, ef.radius * TILE * (0.7 + (1 - k) * 0.3));
    } else if (ef.tiles) {
      // 칸 모양 서리: 범위 칸이 하늘색으로 번쩍인다
      g.fillStyle(0x9ad1ff, 0.35 * k);
      for (const q of ef.tiles) g.fillRect(q.x * TILE + 3, TOP + q.y * TILE + 3, TILE - 6, TILE - 6);
    } else {
      g.lineStyle(3, ef.color ?? 0x9ad1ff, 0.8 * k);
      g.strokeCircle(ef.x * TILE, TOP + ef.y * TILE, ef.radius * TILE * (1 - k * 0.6));
    }
  }
  return alive;
}
