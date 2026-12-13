import Phaser from 'phaser';
import { HEIGHT, WIDTH } from './config';
import { GameScene } from './scenes/GameScene';

// 픽셀 폰트(갈무리)를 먼저 불러와야 Phaser 글자가 기본 글꼴로 그려지지 않는다.
async function loadFonts(): Promise<void> {
  try {
    await Promise.all(['11px Galmuri11', '11px Galmuri11Bold', '14px Galmuri14'].map((f) => document.fonts.load(f, '가A1')));
  } catch {
    // 폰트를 못 불러와도 게임은 기본 글꼴로 돈다
  }
}

loadFonts().then(() => {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: WIDTH,
    height: HEIGHT,
    backgroundColor: '#fdf6e3',
    // 2026-12-13 도트 폐기: 부드럽게 줄이고 늘린다
    pixelArt: false,
    antialias: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [GameScene],
  });

  // 자동 검증·디버깅용: 브라우저 콘솔에서 __zzemalDefense.state()로 현재 상태를 볼 수 있다.
  (window as unknown as { __zzemalDefense: unknown }).__zzemalDefense = {
    state: () => (game.scene.getScene('game') as GameScene).debugState(),
    world: () => (game.scene.getScene('game') as GameScene).debugWorld(),
    select: (id: number | null) => (game.scene.getScene('game') as GameScene).debugSelect(id),
    menu: (open: boolean) => (game.scene.getScene('game') as GameScene).debugMenu(open),
    codex: (kind: 'enemy' | 'tower', sel?: number) => (game.scene.getScene('game') as GameScene).debugCodex(kind, sel),
    heralds: (f?: number) => (game.scene.getScene('game') as GameScene).debugHeralds(f),
    chapter: (n: number) => (game.scene.getScene('game') as GameScene).debugChapter(n),
    /** 그림 확인용: 텍스처 원본 캔버스 */
    texture: (key: string) => game.textures.get(key).getSourceImage(),
  };
});
