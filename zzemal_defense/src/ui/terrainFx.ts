// 맵 지형 위에 늘 깔리는 움직임: 샘 물결·반짝이, 짙은 안개.
// GameScene에서 떼어 냈다(mapOverlays.ts와 같은 방식). 그리기만 하고 상태는 바꾸지 않는다.
import type Phaser from 'phaser';
import { TILE, MAP_X, TOP } from '../config';
import type { World } from '../logic/world';
import { MAP_H, MAP_W } from './theme';
import { CHAPTER_SCENERY, sceneryParticle, type Scenery } from '../art/chapterScenery';

/** 맵 좌표계 그래픽(g)에 지형 효과를 그린다. nowMs는 장면 시간(this.time.now) */
export function drawTerrainFx(g: Phaser.GameObjects.Graphics, w: World, nowMs: number): void {
  drawSpringFx(g, w, nowMs / 1000);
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


// 배경 입자는 작은 캐시 텍스처 한 장을 공유한다. 매 프레임 Graphics 도형을 다시 만들지 않는다.
// 병사 뒤(0.7)에 놓고 일시정지 또는 메뉴에서는 움직이지 않는다.
export class ChapterAmbience {
  private sprites: Phaser.GameObjects.Image[] = [];
  private t = 0;
  private lastTick = -1;

  constructor(private scene: Phaser.Scene) {}

  reset(w: World): void {
    this.sprites.forEach(s => s.destroy());
    this.sprites = [];
    this.t = 0;
    this.lastTick = -1;
    const s = CHAPTER_SCENERY[w.chapter.id];
    if (!s) return;
    const key = `chapter-ambience-${s.effect}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, particleTexture(s));
    for (let i = 0; i < s.count; i++) {
      this.sprites.push(this.scene.add.image(0, 0, key).setDepth(0.7));
    }
    this.sync(w, 0);
  }

  sync(w: World, dt: number): void {
    this.t += dt;
    const tick = Math.floor(this.t * 20);
    if (tick === this.lastTick) return;
    this.lastTick = tick;
    const s = CHAPTER_SCENERY[w.chapter.id];
    if (!s) return;
    for (let i = 0; i < this.sprites.length; i++) {
      let { x, y, pulse } = sceneryParticle(s, i, this.t, MAP_W, MAP_H);
      let show = true;
      if (s.effect === 'leaf' || s.effect === 'maple' || s.effect === 'dust') x += Math.sin(this.t + i) * 4;
      if (s.effect === 'spray') {
        x = (s.x + s.width / 2) * TILE + Math.sin(i * 2.4) * (s.width * TILE * 0.38);
        y = (s.y + 0.65) * TILE - pulse * 17;
      }
      if (s.effect === 'wave' || s.effect === 'cloud') {
        const tile = { x: Math.floor(x / TILE), y: Math.floor(y / TILE) };
        show = s.effect === 'wave'
          ? w.map.terrain[tile.y]?.[tile.x] === 'water' && !w.isPath(tile)
          : w.map.terrain[tile.y]?.[tile.x] === 'void';
      }
      this.sprites[i].setPosition(MAP_X + x, TOP + y).setVisible(show).setAlpha(0.12 + pulse * 0.18);
    }
  }
}

function particleTexture(s: Scenery): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 32; cv.height = 16;
  const c = cv.getContext('2d')!;
  c.fillStyle = c.strokeStyle = '#' + s.color.toString(16).padStart(6,'0');
  const ellipse = (rx: number, ry: number) => {
    c.beginPath(); c.ellipse(16,8,rx,ry,0,0,Math.PI * 2); c.fill();
  };
  const line = (x1: number,y1: number,x2: number,y2: number) => {
    c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
  };
  switch (s.effect) {
    case 'leaf': ellipse(4, 1.8); break;
    case 'maple': {
      c.beginPath(); c.moveTo(16,3); c.lineTo(11,9); c.lineTo(14,11); c.lineTo(16,9);
      c.lineTo(18,11); c.lineTo(21,9); c.closePath(); c.fill(); break;
    }
    case 'firefly': ellipse(3,3); c.globalAlpha = 0.2; ellipse(6,6); break;
    case 'snow': c.lineWidth = 1.5; line(11,6,21,9); break;
    case 'star': c.lineWidth = 1.4; line(12,8,20,8); line(16,4,16,12); ellipse(1,1); break;
    case 'spray': ellipse(1.5,1.5); break;
    case 'wave': c.lineWidth = 1.5; c.beginPath(); c.moveTo(7,9); c.quadraticCurveTo(16,4,25,9); c.stroke(); break;
    case 'dust': ellipse(2.5,1.2); break;
    case 'ember': ellipse(2,2); break;
    case 'cloud': ellipse(15,3.5); break;
  }
  return cv;
}
