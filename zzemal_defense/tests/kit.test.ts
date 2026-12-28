import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { UiKit } from '../src/ui/kit';

/** 글자 객체 흉내: UiKit이 부르는 메서드만 */
function fakeText() {
  const t = {
    text: '',
    visible: true,
    scale: 1,
    // 글자 하나를 10px로 친다
    get width() {
      return t.text.length * 10;
    },
    style: { fontSize: '', fontFamily: '' },
    setFontFamily: (f: string) => ((t.style.fontFamily = f), t),
    setFontSize: (s: string) => ((t.style.fontSize = s), t),
    setText: (s: string) => ((t.text = s), t),
    setVisible: (v: boolean) => ((t.visible = v), t),
    setScale: (v: number) => ((t.scale = v), t),
  } as Record<string, unknown> & { text: string; visible: boolean; scale: number; style: { fontSize: string; fontFamily: string } };
  for (const m of ['setFontStyle', 'setColor', 'setWordWrapWidth', 'setAlign', 'setOrigin', 'setDepth', 'setAlpha', 'setPosition']) t[m] = () => t;
  return t;
}

function fakeScene() {
  const made: ReturnType<typeof fakeText>[] = [];
  const scene = { add: { text: () => (made.push(fakeText()), made[made.length - 1]) }, textures: { exists: () => false } };
  return { scene: scene as unknown as Phaser.Scene, made };
}

describe('UiKit', () => {
  it('겹친 클릭 영역은 나중에 그린(위에 있는) 것만 실행한다', () => {
    const kit = new UiKit(fakeScene().scene);
    const got: string[] = [];
    kit.begin();
    kit.hit(0, 0, 100, 100, () => got.push('아래'));
    kit.hit(10, 10, 20, 20, () => got.push('위'));
    expect(kit.click(15, 15)).toBe(true);
    expect(kit.click(80, 80)).toBe(true);
    expect(kit.click(500, 500)).toBe(false);
    expect(got).toEqual(['위', '아래']);
  });

  it('begin은 지난 프레임의 클릭 영역을 비운다', () => {
    const kit = new UiKit(fakeScene().scene);
    let n = 0;
    kit.begin();
    kit.hit(0, 0, 10, 10, () => n++);
    kit.begin();
    expect(kit.click(5, 5)).toBe(false);
    expect(n).toBe(0);
  });

  it('글자 객체는 다시 쓰고, 이번 프레임에 안 쓴 것은 숨긴다', () => {
    const { scene, made } = fakeScene();
    const kit = new UiKit(scene);
    kit.begin();
    kit.label(0, 0, '하나');
    kit.label(0, 0, '둘');
    kit.end();
    expect(made.length).toBe(2);
    kit.begin();
    kit.label(0, 0, '셋');
    kit.end();
    expect(made.length).toBe(2);
    expect(made[0].text).toBe('셋');
    expect(made[0].visible).toBe(true);
    expect(made[1].visible).toBe(false);
  });

  it('꺼진(off) 버튼은 클릭 영역을 만들지 않는다', () => {
    const kit = new UiKit(fakeScene().scene);
    const g = new Proxy({}, { get: () => () => g }) as unknown as Phaser.GameObjects.Graphics;
    let n = 0;
    kit.begin();
    kit.button(g, 0, 0, 50, 20, '끔', () => n++, { state: 'off' });
    expect(kit.click(10, 10)).toBe(false);
    kit.button(g, 0, 0, 50, 20, '켬', () => n++);
    expect(kit.click(10, 10)).toBe(true);
    expect(n).toBe(1);
  });

  it('fit보다 넓은 글자만 줄이고, 다시 쓸 때는 원래 크기로 되돌린다', () => {
    const { scene, made } = fakeScene();
    const kit = new UiKit(scene);
    kit.begin();
    kit.label(0, 0, '열글자짜리문구입니다', { fit: 50 });
    expect(made[0].scale).toBe(0.5);
    kit.begin();
    kit.label(0, 0, '짧다', { fit: 50 });
    expect(made[0].scale).toBe(1);
    kit.begin();
    kit.label(0, 0, '열글자짜리문구입니다');
    expect(made[0].scale).toBe(1);
  });
});
