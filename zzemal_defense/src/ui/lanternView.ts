// 길가의 등불 그리기(D-06): 기둥 그림, 바닥에 퍼지는 빛, 지키는 동안 차오르는 고리, 머리 위 글자.
// 규칙 상태(World.lanterns)는 읽기만 한다.
import Phaser from 'phaser';
import { MAP_X, TILE, TOP } from '../config';
import { LANTERN, lanternState, type Lantern } from '../logic/lanterns';
import type { World } from '../logic/world';
import { drawLanternGlow, drawLanternPost, type PostLook } from '../art/lanternPost';
import type { UiKit } from './kit';
import { MAP_W, UI } from './theme';

const LOOKS: PostLook[] = ['cold', 'warm', 'lit'];
/** 켜지는 순간의 빛 퍼짐(ms) */
const BURST = 900;

type Post = { post: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; litAt: number };

/** 머리 위 글자. 빈 글이면 보여 주지 않는다 */
export function lanternLabel(w: World, l: Lantern): { text: string; tone: 'info' | 'warn' | 'good' } {
  const st = lanternState(l, w.round);
  if (st === 'next') return { text: `${l.round}라운드에 깨어남`, tone: 'info' };
  if (st !== 'open') return { text: '', tone: 'info' };
  const last = w.round === l.round + LANTERN.window - 1;
  if (w.phase !== 'wave') return { text: last ? '다음 라운드부터는 못 켠다' : `옆에서 ${Math.ceil(LANTERN.hold - l.charge)}초 지키면 켜짐`, tone: last ? 'warn' : 'info' };
  const watch = w.watchOf(l);
  if (watch === 'blocked') return { text: '적이 불을 막는다!', tone: 'warn' };
  const left = `${Math.ceil(LANTERN.hold - l.charge)}초`;
  return watch === 'burning' ? { text: `불이 붙는다 ${left}`, tone: 'good' } : { text: `옆 칸을 ${left} 지켜라`, tone: last ? 'warn' : 'info' };
}

export class LanternView {
  private posts: Post[] = [];
  private g: Phaser.GameObjects.Graphics;

  constructor(private scene: Phaser.Scene) {
    for (const look of LOOKS) if (!scene.textures.exists(`lantern-${look}`)) scene.textures.addCanvas(`lantern-${look}`, drawLanternPost(look));
    if (!scene.textures.exists('lantern-glow')) scene.textures.addCanvas('lantern-glow', drawLanternGlow(256));
    this.g = scene.add.graphics().setDepth(1.93).setPosition(MAP_X, TOP);
  }

  /** 챕터가 바뀔 때 기둥을 새로 세운다 */
  reset(w: World): void {
    for (const p of this.posts) {
      p.post.destroy();
      p.glow.destroy();
    }
    this.posts = w.lanterns.map((l) => {
      const x = MAP_X + (l.x + 0.5) * TILE;
      const y = TOP + (l.y + 0.5) * TILE;
      return {
        glow: this.scene.add.image(x, y, 'lantern-glow').setDepth(0.85).setBlendMode(Phaser.BlendModes.ADD).setVisible(false),
        post: this.scene.add.image(x, y + TILE * 0.46, 'lantern-cold').setOrigin(0.5, 0.94).setScale(0.5).setDepth(1 + l.y * 0.01 + 0.004),
        litAt: -Infinity,
      };
    });
  }

  draw(w: World, now: number): void {
    const g = this.g.clear();
    w.lanterns.forEach((l, i) => {
      const p = this.posts[i];
      if (!p) return;
      const st = lanternState(l, w.round);
      if (l.lit && p.litAt === -Infinity) p.litAt = now;
      const fill = l.charge / LANTERN.hold;
      const burning = st === 'open' && w.phase === 'wave' && w.watchOf(l) === 'burning';
      p.post.setTexture(`lantern-${l.lit ? 'lit' : l.charge > 0 && st === 'open' ? 'warm' : 'cold'}`);
      p.post.setAlpha(st === 'missed' ? 0.75 : 1).setAngle(burning ? Math.sin(now / 45) * 1.5 : 0);
      const cx = (l.x + 0.5) * TILE;
      const cy = (l.y + 0.5) * TILE;
      const flicker = 1 + Math.sin(now / 130 + i) * 0.015 + Math.sin(now / 47) * 0.01;
      // 빛 웅덩이: 켜지는 중에는 차오른 만큼 작게, 켜지면 실제로 닿는 거리까지
      const pop = l.lit ? Math.min(1, (now - p.litAt) / 350) : 0;
      const reach = l.lit ? LANTERN.radius + 0.5 : 0.5 + fill * 0.8;
      const size = (reach * (l.lit ? pop : 1) * 2 * TILE * flicker) / 256;
      p.glow.setVisible(l.lit || (fill > 0 && st === 'open')).setScale(size).setAlpha(l.lit ? 0.62 : 0.5);
      if (l.lit) this.drawLight(g, cx, cy, now, i, now - p.litAt);
      else if (st === 'open' || st === 'next') this.drawWaiting(g, cx, cy, now, fill, st === 'open');
    });
  }

  /** 켜진 등불: 빛 둘레 점선, 떠오르는 불티, 켜지는 순간의 고리 */
  private drawLight(g: Phaser.GameObjects.Graphics, cx: number, cy: number, now: number, seed: number, age: number): void {
    const r = (LANTERN.radius + 0.5) * TILE;
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2 + now / 6000;
      g.fillStyle(0xffd884, 0.75).fillCircle(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2);
    }
    for (let k = 0; k < 7; k++) {
      const f = (now / 2600 + k / 7 + seed * 0.13) % 1;
      const a = k * 2.4 + seed;
      g.fillStyle(0xfff0b0, 0.9 * (1 - f)).fillCircle(cx + Math.cos(a) * r * 0.6 + Math.sin(now / 500 + k) * 4, cy + Math.sin(a) * r * 0.45 - f * 34, 2.4);
    }
    if (age < BURST) {
      const f = age / BURST;
      g.lineStyle(6 * (1 - f) + 1, 0xfff0b0, 1 - f).strokeCircle(cx, cy, r * (0.3 + f * 1.3));
      g.lineStyle(3, 0xffa84a, 1 - f).strokeCircle(cx, cy, r * (0.1 + f * 1.1));
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        g.fillStyle(0xffd070, 1 - f).fillCircle(cx + Math.cos(a) * r * f * 1.2, cy - 20 + Math.sin(a) * r * f * 1.2, 4 * (1 - f) + 1);
      }
    }
  }

  /** 켤 수 있는(또는 곧 깨어날) 등불: 지켜야 할 옆 칸 테두리와 차오르는 고리 */
  private drawWaiting(g: Phaser.GameObjects.Graphics, cx: number, cy: number, now: number, fill: number, open: boolean): void {
    const pulse = 0.5 + 0.5 * Math.sin(now / 260);
    g.lineStyle(2, open ? 0xffd070 : 0xc8c0e8, open ? 0.45 + pulse * 0.4 : 0.35).strokeRoundedRect(cx - TILE * 1.5 + 2, cy - TILE * 1.5 + 2, TILE * 3 - 4, TILE * 3 - 4, 10);
    if (!open) return;
    const hy = cy - 32;
    g.lineStyle(7, 0x2a1d2a, 0.85).strokeCircle(cx, hy + 12, 25);
    if (fill > 0) {
      g.lineStyle(5, 0xffc050, 1).beginPath();
      g.arc(cx, hy + 12, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill).strokePath();
    }
  }

  /** 글자는 즉시 모드 UI로 그린다(매 프레임 UI를 그릴 때 부른다) */
  drawLabels(ui: UiKit, g: Phaser.GameObjects.Graphics, w: World): void {
    for (const l of w.lanterns) {
      const { text, tone } = lanternLabel(w, l);
      if (!text) continue;
      // 맨 윗줄 등불은 아래쪽에 적는다
      const y = l.y < 2 ? TOP + (l.y + 1) * TILE + 12 : TOP + (l.y - 1) * TILE - 2;
      const color = tone === 'warn' ? UI.red : tone === 'good' ? UI.goldText : UI.bone;
      const t = ui.label(0, y, text, { ox: 0.5, oy: 0.5, color, depth: 4 });
      const half = t.width / 2 + 7;
      const cx = Math.min(Math.max(MAP_X + (l.x + 0.5) * TILE, MAP_X + half), MAP_X + MAP_W - half);
      t.setX(cx);
      g.fillStyle(UI.frameDark, 0.85).fillRoundedRect(cx - half, y - 10, half * 2, 20, 6);
    }
  }
}
