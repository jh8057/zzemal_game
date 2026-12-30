// 맵 지형 위에 늘 깔리는 움직임: 샘 물결·반짝이, 짙은 안개.
// GameScene에서 떼어 냈다(mapOverlays.ts와 같은 방식). 그리기만 하고 상태는 바꾸지 않는다.
import type Phaser from 'phaser';
import { TILE } from '../config';
import type { World } from '../logic/world';
import { MAP_H, MAP_W } from './theme';
import { CHAPTER_SCENERY, sceneryParticle } from '../art/chapterScenery';

/** 맵 좌표계 그래픽(g)에 지형 효과를 그린다. nowMs는 장면 시간(this.time.now) */
export function drawTerrainFx(g: Phaser.GameObjects.Graphics, w: World, nowMs: number): void {
  drawSpringFx(g, w, nowMs / 1000);
  drawChapterAmbience(g, w, nowMs / 1000);
  if (w.event === 'fog' && w.phase === 'wave') {
    // 짙은 안개: 맵 전체가 희뿌옇다
    const a = 0.22 + Math.sin(nowMs / 900) * 0.04;
    g.fillStyle(0xeef2f6, a).fillRect(0, 0, MAP_W, MAP_H);
  }
}

/** 샘: 물결 고리가 퍼지고 반짝이가 떠오른다(샘 옆 타워가 빨라지는 칸이 눈에 띄게) */
function drawSpringFx(g: Phaser.GameObjects.Graphics, w: World, now: number): void {
  for (let y = 0; y < w.map.height; y++)
    for (let x = 0; x < w.map.width; x++) {
      if (w.map.terrain[y][x] !== 'spring') continue;
      const cx = (x + 0.5) * TILE;
      const cy = (y + 0.6) * TILE;
      const k = (now * 0.6 + x * 0.37 + y * 0.21) % 1;
      g.lineStyle(2, 0xe8fbff, 0.6 * (1 - k)).strokeEllipse(cx, cy, TILE * (0.3 + k * 0.5), TILE * (0.18 + k * 0.28));
      for (let i = 0; i < 3; i++) {
        const f = (now * 0.8 + i / 3 + x * 0.13) % 1;
        const sx = cx + Math.sin(i * 2.4 + x) * TILE * 0.28;
        g.fillStyle(0xffffff, 0.9 * (1 - f)).fillRect(Math.round(sx) - 1, Math.round(cy - TILE * 0.2 - f * TILE * 0.6) - 1, 3, 3);
      }
    }
}


// Ambient effects use only chapter/time, a fixed small particle budget, and low opacity.
function drawChapterAmbience(g: Phaser.GameObjects.Graphics, w: World, t: number): void {
  const s = CHAPTER_SCENERY[w.chapter.id];
  if (!s) return;
  for (let i = 0; i < s.count; i++) {
    const { x, y, pulse } = sceneryParticle(s, i, t, MAP_W, MAP_H);
    const alpha = 0.12 + pulse * 0.18;
    g.fillStyle(s.color, alpha);
    switch (s.effect) {
      case 'firefly': {
        g.fillCircle(x, y, 1.5 + pulse * 1.7);
        g.fillStyle(s.color, alpha * 0.20).fillCircle(x, y, 5);
        break;
      }
      case 'snow': {
        g.lineStyle(1.5, s.color, alpha).lineBetween(x - 5, y - 1, x + 5, y + 2);
        break;
      }
      case 'maple': {
        g.fillTriangle(x, y - 5, x - 4, y + 3, x + 4, y + 3);
        g.fillEllipse(x, y + 1, 8, 4);
        break;
      }
      case 'star': {
        g.fillCircle(x,y,1 + pulse * 1.1);
        if (pulse > 0.65) g.lineStyle(1, s.color, alpha).lineBetween(x-3,y,x+3,y).lineBetween(x,y-3,x,y+3);
        break;
      }
      case 'spray': {
        const sx = (s.x + s.width / 2) * TILE + Math.sin(i * 2.4) * (s.width * TILE * 0.38);
        const sy = (s.y + 0.65) * TILE - pulse * 17;
        g.fillCircle(sx,sy,1.4);
        break;
      }
      case 'wave': {
        const wx = Math.floor(x/TILE), wy = Math.floor(y/TILE);
        if (w.map.terrain[wy]?.[wx] === 'water' && !w.isPath({x:wx,y:wy}))
          g.lineStyle(1.5,s.color,alpha).lineBetween(x-7,y,x+7,y+Math.sin(t+i)*2);
        break;
      }
      case 'dust': {
        g.fillEllipse(x + Math.sin(t+i)*4,y,2.5,1.1);
        break;
      }
      case 'ember': {
        g.fillCircle(x, y, 1.3 + pulse * 1.6);
        break;
      }
      case 'cloud': {
        if (w.map.terrain[Math.floor(y/TILE)]?.[Math.floor(x/TILE)] === 'void') g.fillEllipse(x,y,20 + pulse*12,5);
        break;
      }
      case 'leaf':
        g.fillEllipse(x + Math.sin(t + i) * 5, y, 7, 3.5);
        break;
    }
  }
}
