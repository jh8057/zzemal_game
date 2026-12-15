// 위 막대: 챕터 이름 · 체력 · 골드 · 라운드(무피해 연속) · 소리/배속/정지/메뉴 버튼.
// GameScene에서 떼어 냈다(아래 막대 bottomBar.ts와 같은 방식). 장면 상태·동작은 TopBarHost로 받는다.
import type Phaser from 'phaser';
import { TOP, WIDTH } from '../config';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { UI } from './theme';

export interface TopBarHost {
  world: World;
  muted: boolean;
  speed: number;
  paused: boolean;
  toggleSound: () => void;
  cycleSpeed: () => void;
  togglePause: () => void;
  openMenu: () => void;
}

export function drawTopBar(ui: UiKit, g: Phaser.GameObjects.Graphics, h: TopBarHost): void {
  const w = h.world;
  g.fillStyle(UI.panel, 1).fillRect(0, 0, WIDTH, TOP - 4);
  g.fillStyle(UI.frameDark, 1).fillRect(0, TOP - 6, WIDTH, 3);
  g.fillStyle(UI.bronze, 1).fillRect(0, TOP - 4, WIDTH, 1);
  ui.label(16, (TOP - 4) / 2, w.chapter.title, { size: 14, color: UI.goldText, oy: 0.5 });

  // 가운데: 체력 · 골드 · 라운드
  const cy = (TOP - 4) / 2;
  let x = 470;
  ui.icon(x, cy, 'icon-heart', { scale: 0.85 });
  ui.label(x + 14, cy, `${w.campHp}`, { size: 14, color: w.campHp <= 5 ? UI.red : UI.bone, oy: 0.5 });
  x += 80;
  ui.icon(x, cy, 'icon-coin', { scale: 0.85 });
  ui.label(x + 14, cy, `${w.gold}`, { size: 14, color: UI.goldText, oy: 0.5 });
  x += 90;
  ui.icon(x, cy, 'icon-flag', { scale: 0.85 });
  const boss = w.chapter.bosses.some((b) => b.round === w.round);
  const roundText = w.round === 0 ? `출발 전 · ${w.finalRound}라운드` : w.endless ? `${w.round} 라운드 · 끝없이` : `${w.round} / ${w.finalRound} 라운드`;
  ui.label(x + 14, cy, roundText, { size: 14, color: UI.bone, oy: 0.5 });
  if (boss && w.phase === 'wave') ui.label(x + 140, cy, '보스', { size: 14, color: UI.red, oy: 0.5 });
  // 무피해 연속(2번부터): 다음 라운드도 막으면 받을 보너스를 기대하게 한다
  if (w.cleanStreak >= 2) ui.label(x + 190, cy, `무피해 ${w.cleanStreak}연속`, { color: UI.green, oy: 0.5 });

  // 오른쪽: 소리 · 배속 · 정지 · 메뉴
  const by = 6;
  ui.button(g, WIDTH - 352, by, 80, 26, h.muted ? '소리 꺼짐' : '소리', h.toggleSound, { state: h.muted ? 'on' : 'normal' });
  ui.button(g, WIDTH - 266, by, 80, 26, `배속 x${h.speed}`, h.cycleSpeed, { state: h.speed > 1 ? 'on' : 'normal' });
  ui.button(g, WIDTH - 180, by, 80, 26, h.paused ? '계속' : '일시정지', h.togglePause, { state: h.paused ? 'on' : 'normal' });
  ui.button(g, WIDTH - 94, by, 80, 26, '메뉴', h.openMenu);
}
