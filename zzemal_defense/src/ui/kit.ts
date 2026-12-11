// 즉시 모드 UI 도구: 매 프레임 begin() → label·icon·frame·button으로 그리기 → end().
// 글자·아이콘 객체는 풀에 모아 다시 쓰고, 이번 프레임에 안 쓴 것은 숨긴다. 클릭 영역도 프레임마다 새로 모은다.
import type Phaser from 'phaser';
import { UI, pf } from './theme';

interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  fn: () => void;
}

export interface LabelOpt {
  size?: number;
  color?: string;
  ox?: number;
  oy?: number;
  depth?: number;
  wrap?: number;
  align?: 'left' | 'center';
  alpha?: number;
}

export interface IconOpt {
  scale?: number;
  depth?: number;
  alpha?: number;
  tint?: number;
  ox?: number;
  oy?: number;
}

export interface ButtonOpt {
  state?: 'normal' | 'on' | 'off' | 'danger';
  size?: number;
  depth?: number;
}

export class UiKit {
  private texts: Phaser.GameObjects.Text[] = [];
  private ti = 0;
  private imgs: Phaser.GameObjects.Image[] = [];
  private ii = 0;
  private hits: Hit[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** 프레임 시작: 풀 위치와 클릭 영역을 비운다 */
  begin(): void {
    this.ti = 0;
    this.ii = 0;
    this.hits = [];
  }

  /** 프레임 끝: 이번 프레임에 안 쓴 글자·아이콘을 숨긴다 */
  end(): void {
    for (let i = this.ti; i < this.texts.length; i++) this.texts[i].setVisible(false);
    for (let i = this.ii; i < this.imgs.length; i++) this.imgs[i].setVisible(false);
  }

  /** (x, y)를 덮는 클릭 영역 중 가장 나중에 그린(가장 위) 것을 실행한다. 실행했으면 true */
  click(x: number, y: number): boolean {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        h.fn();
        return true;
      }
    }
    return false;
  }

  label(x: number, y: number, s: string, opt: LabelOpt = {}): Phaser.GameObjects.Text {
    let t = this.texts[this.ti];
    if (!t) {
      t = this.scene.add.text(0, 0, '', { ...pf(11), color: UI.bone, lineSpacing: 3 });
      this.texts.push(t);
    }
    this.ti++;
    const f = pf(opt.size ?? 11);
    if (t.style.fontSize !== f.fontSize || t.style.fontFamily !== f.fontFamily) t.setFontFamily(f.fontFamily).setFontSize(f.fontSize);
    t.setColor(opt.color ?? UI.bone)
      .setWordWrapWidth(opt.wrap ?? 0)
      .setAlign(opt.align ?? 'left')
      .setOrigin(opt.ox ?? 0, opt.oy ?? 0)
      .setDepth(opt.depth ?? 3)
      .setAlpha(opt.alpha ?? 1)
      .setPosition(Math.round(x), Math.round(y))
      .setVisible(true);
    if (t.text !== s) t.setText(s);
    return t;
  }

  icon(x: number, y: number, key: string, opt: IconOpt = {}): void {
    if (!this.scene.textures.exists(key)) return;
    let im = this.imgs[this.ii];
    if (!im) {
      im = this.scene.add.image(0, 0, key);
      this.imgs.push(im);
    }
    this.ii++;
    im.setTexture(key)
      .setScale(opt.scale ?? 2)
      .setOrigin(opt.ox ?? 0.5, opt.oy ?? 0.5)
      .setDepth(opt.depth ?? 3)
      .setAlpha(opt.alpha ?? 1)
      .setPosition(Math.round(x), Math.round(y))
      .setVisible(true);
    if (opt.tint !== undefined) im.setTint(opt.tint);
    else im.clearTint();
  }

  hit(x: number, y: number, w: number, h: number, fn: () => void): void {
    this.hits.push({ x, y, w, h, fn });
  }

  /** 청동 테두리 판(검은 바깥선 → 청동 → 검은 안선 → 바탕) */
  frame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number = UI.panel, border: number = UI.bronze): void {
    g.fillStyle(UI.frameDark, 1).fillRect(x, y, w, h);
    g.fillStyle(border, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle(UI.frameDark, 1).fillRect(x + 4, y + 4, w - 8, h - 8);
    g.fillStyle(fill, 1).fillRect(x + 5, y + 5, w - 10, h - 10);
    // 모서리: 금 마름모 장식(고딕 장식 못)
    for (const [cx, cy] of [
      [x + 4, y + 4],
      [x + w - 4, y + 4],
      [x + 4, y + h - 4],
      [x + w - 4, y + h - 4],
    ]) {
      g.fillStyle(UI.frameDark, 1).fillTriangle(cx - 6, cy, cx, cy - 6, cx + 6, cy).fillTriangle(cx - 6, cy, cx, cy + 6, cx + 6, cy);
      g.fillStyle(UI.bronzeLight, 1).fillTriangle(cx - 4, cy, cx, cy - 4, cx + 4, cy).fillTriangle(cx - 4, cy, cx, cy + 4, cx + 4, cy);
    }
    // 위 가운데 작은 뾰족 장식
    if (w > 120) {
      const mx = x + w / 2;
      g.fillStyle(UI.frameDark, 1).fillTriangle(mx - 9, y + 3, mx, y - 6, mx + 9, y + 3);
      g.fillStyle(UI.bronzeLight, 1).fillTriangle(mx - 6, y + 2, mx, y - 3, mx + 6, y + 2);
    }
  }

  button(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    fn: (() => void) | null,
    opt: ButtonOpt = {},
  ): void {
    const state = opt.state ?? 'normal';
    const fill = state === 'danger' ? UI.blood : state === 'on' ? UI.panel2 : state === 'off' ? UI.inset : UI.panel;
    const border = state === 'danger' ? UI.bloodLight : state === 'on' ? UI.bronzeLight : state === 'off' ? 0x3a2e24 : UI.bronze;
    g.fillStyle(UI.frameDark, 1).fillRect(x, y, w, h);
    g.fillStyle(border, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle(fill, 1).fillRect(x + 4, y + 4, w - 8, h - 8);
    g.fillStyle(0xffffff, state === 'off' ? 0 : 0.06).fillRect(x + 4, y + 4, w - 8, 2);
    this.label(x + w / 2, y + h / 2, text, { size: opt.size ?? 11, color: state === 'off' ? UI.faint : UI.bone, ox: 0.5, oy: 0.5, depth: opt.depth ?? 3, align: 'center' });
    if (fn && state !== 'off') this.hit(x, y, w, h, fn);
  }

}
