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
  /** 이 너비를 넘으면 글자를 줄여 맞춘다(글꼴마다 글자 너비가 달라 버튼 밖으로 나가는 것을 막는다) */
  fit?: number;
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
    if (t.style.fontSize !== f.fontSize || t.style.fontFamily !== f.fontFamily) t.setFontFamily(f.fontFamily).setFontSize(f.fontSize).setFontStyle(f.fontStyle);
    t.setColor(opt.color ?? UI.bone)
      .setWordWrapWidth(opt.wrap ?? 0)
      .setAlign(opt.align ?? 'left')
      .setOrigin(opt.ox ?? 0, opt.oy ?? 0)
      .setDepth(opt.depth ?? 3)
      .setAlpha(opt.alpha ?? 1)
      .setPosition(Math.round(x), Math.round(y))
      .setVisible(true);
    if (t.text !== s) t.setText(s);
    // 글자 객체를 돌려쓰므로 줄이지 않을 때도 원래 크기로 되돌린다
    t.setScale(opt.fit !== undefined && t.width > opt.fit ? opt.fit / t.width : 1);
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

  /** 판(먹선 → 바랜 청동 테두리 → 바탕). 2026-12-13 잉크 고딕: 모서리를 거의 각지게 */
  frame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number = UI.panel, border: number = UI.bronze): void {
    const r = Math.min(5, h / 4, w / 4);
    const ir = Math.max(2, r - 3);
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(x, y, w, h, r);
    g.fillStyle(border, 1).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, r - 1);
    g.fillStyle(fill, 1).fillRoundedRect(x + 5, y + 5, w - 10, h - 10, ir);
    g.fillStyle(0xffffff, 0.03).fillRoundedRect(x + 5, y + 5, w - 10, Math.min(28, h / 3), { tl: ir, tr: ir, bl: 0, br: 0 });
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
    const border = state === 'danger' ? UI.bloodLight : state === 'on' ? UI.bronzeLight : state === 'off' ? 0x3a3028 : UI.bronze;
    const r = Math.min(4, h / 2);
    const ir = Math.max(2, r - 3);
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(x, y + 2, w, h, r);
    g.fillStyle(border, 1).fillRoundedRect(x, y, w, h - 1, r);
    g.fillStyle(fill, 1).fillRoundedRect(x + 3, y + 3, w - 6, h - 7, ir);
    g.fillStyle(0xffffff, state === 'off' ? 0 : 0.05).fillRoundedRect(x + 3, y + 3, w - 6, (h - 7) / 2, { tl: ir, tr: ir, bl: 0, br: 0 });
    this.label(x + w / 2, y + h / 2, text, { size: opt.size ?? 11, color: state === 'off' ? UI.faint : UI.bone, ox: 0.5, oy: 0.5, depth: opt.depth ?? 3, align: 'center' });
    if (fn && state !== 'off') this.hit(x, y, w, h, fn);
  }

}
