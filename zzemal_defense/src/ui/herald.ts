// 챕터 시작 전령 연출: 길을 따라 진지 앞까지 달려와 외치고(말풍선), 진지로 들어가며 사라진다.
// GameScene에서 떼어 냈다(mapOverlays.ts·terrainFx.ts와 같은 방식). 장면은 시작·끝(상태)만 맡고 움직임·그리기는 여기서 한다.
import type Phaser from 'phaser';
import { MAP_X, TOP } from '../config';
import { HERALD_LINES } from '../pixel/heralds';
import type { UiKit } from './kit';
import type { Banner } from './mapOverlays';
import { MAP_W, UI } from './theme';

/** 전령 한 번의 상태. route는 화면 좌표(마지막 칸 = 진지), start는 시작 시각(ms) */
export interface HeraldIntro {
  route: { x: number; y: number }[];
  start: number;
  sprite: Phaser.GameObjects.Image;
  /** 전령이 끝나면 띄울 챕터 띠 */
  banner: Banner;
}

const RUN = 0.32; // 칸당 초
const SHOUT = 2.8; // 외치는 시간(초)
const FADE = 0.5; // 진지로 들어가며 사라지는 시간(초)

/**
 * 전령을 한 프레임 움직이고, 외치는 동안은 말풍선을 맵 좌표계 그래픽(g)에 그린다.
 * 연출이 끝났으면 false를 돌려준다(장면이 정리한다).
 */
export function drawHerald(ui: UiKit, g: Phaser.GameObjects.Graphics, it: HeraldIntro, texPrefix: string, chapterId: number, nowMs: number): boolean {
  const legs = it.route.length - 2; // 진지 바로 앞 칸까지
  const t = (nowMs - it.start) / 1000;
  const tRun = legs * RUN;
  let pos: { x: number; y: number };
  let alpha = 1;
  let shouting = false;
  if (t < tRun) {
    const f = t / RUN;
    const i = Math.floor(f);
    pos = lerp(it.route[i], it.route[i + 1], f - i);
  } else if (t < tRun + SHOUT) {
    pos = it.route[legs];
    shouting = true;
  } else if (t < tRun + SHOUT + FADE) {
    const k = (t - tRun - SHOUT) / FADE;
    pos = lerp(it.route[legs], it.route[legs + 1], k);
    alpha = 1 - k;
  } else {
    return false;
  }
  // 다음 목표 쪽을 본다(그림은 오른쪽을 본다)
  const seg = Math.min(legs, Math.floor(Math.min(t, tRun) / RUN));
  const next = shouting ? it.route[0] : it.route[Math.min(it.route.length - 1, seg + 1)];
  const here = shouting ? pos : it.route[seg];
  const frame = shouting ? (Math.floor(t * 5) % 2) * 2 : Math.floor(t * 10) % 4; // 외칠 때는 제자리에서 폴짝
  it.sprite
    .setTexture(`${texPrefix}-herald-${chapterId}-${frame}`)
    .setPosition(Math.round(pos.x), Math.round(pos.y))
    .setFlipX(next.x < here.x)
    .setAlpha(alpha);
  if (shouting) drawBubble(ui, g, pos, it.sprite.displayHeight, HERALD_LINES[chapterId] ?? '저기 몬스터가 몰려온다!');
  return true;
}

function lerp(a: { x: number; y: number }, b: { x: number; y: number }, k: number): { x: number; y: number } {
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

/** 전령 머리 위 말풍선. pos는 화면 좌표, g는 맵 좌표계(MAP_X, TOP 기준) */
function drawBubble(ui: UiKit, g: Phaser.GameObjects.Graphics, pos: { x: number; y: number }, spriteH: number, text: string): void {
  const lb = ui.label(0, 0, text, { size: 14, color: '#2a1e2e', depth: 1.95 });
  const bw = lb.width + 24;
  const bh = 32;
  const bx = Math.min(Math.max(pos.x - bw / 2, MAP_X + 6), MAP_X + MAP_W - bw - 6);
  const by = pos.y - spriteH - 14 - bh; // 머리 위로 띄운다
  lb.setPosition(Math.round(bx + 12), Math.round(by + 8));
  const ox = bx - MAP_X;
  const oy = by - TOP;
  g.fillStyle(UI.frameDark, 1).fillRect(ox - 2, oy - 2, bw + 4, bh + 4);
  g.fillStyle(0xfff8e8, 1).fillRect(ox, oy, bw, bh);
  const tx = pos.x - MAP_X;
  g.fillStyle(UI.frameDark, 1).fillTriangle(tx - 7, oy + bh, tx + 7, oy + bh, tx, oy + bh + 10);
  g.fillStyle(0xfff8e8, 1).fillTriangle(tx - 5, oy + bh - 1, tx + 5, oy + bh - 1, tx, oy + bh + 7);
}
