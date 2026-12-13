// 챕터 시작 덱 고르기 창: 이 챕터에서 고를 수 있는 병사 중 DECK_SIZE명까지 고른다.
// GameScene에서 떼어 냈다(아래 막대 bottomBar.ts와 같은 방식). 장면 상태·동작은 DeckPickHost로 받는다.
import type Phaser from 'phaser';
import { DECK_SIZE, HEIGHT, TOWERS, WIDTH, rosterFor, soldierTitle, type TowerKind } from '../config';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { GLASS, UI } from './theme';

export interface DeckPickHost {
  world: World;
  /** 지금 고른 병사 id(고른 순서) */
  pick: string[];
  soldierKey: (soldier: string, kind: TowerKind, level: number) => string;
  fitScale: (key: string, box: number, max?: number) => number;
  /** 병사 칸을 눌렀을 때(넣거나 빼기) */
  toggle: (id: string) => void;
  /** 처음 덱으로 되돌리기 */
  reset: () => void;
  /** 출전 */
  confirm: () => void;
}

export function drawDeckPick(ui: UiKit, g: Phaser.GameObjects.Graphics, h: DeckPickHost): void {
  const pick = h.pick;
  const w = h.world;
  g.fillStyle(0x1a1028, 0.72).fillRect(0, 0, WIDTH, HEIGHT);
  ui.hit(0, 0, WIDTH, HEIGHT, () => {});
  const roster = rosterFor(w.chapter);
  const cols = Math.min(8, roster.length);
  const cell = 112;
  const cellH = 150;
  const gap = 10;
  const rows = Math.ceil(roster.length / cols);
  const pw = Math.max(560, cols * (cell + gap) - gap + 60);
  const ph = 150 + rows * (cellH + gap) + 70;
  const px = WIDTH / 2 - pw / 2;
  const py = HEIGHT / 2 - ph / 2;
  ui.frame(g, px, py, pw, ph, UI.panel, UI.bronzeLight);
  ui.label(px + pw / 2, py + 30, `${w.chapter.title} — 출전할 병사 고르기`, { size: 22, ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
  ui.label(px + pw / 2, py + 62, `병사는 길을 막고 버팁니다. 쓰러지면 잠시 쉬었다가 다시 설 수 있어요. 최대 ${DECK_SIZE}명을 데려갑니다.`, { ox: 0.5, oy: 0.5, color: UI.dim, depth: 11 });
  ui.label(px + pw / 2, py + 84, `고른 병사 ${pick.length} / ${DECK_SIZE}`, { size: 14, ox: 0.5, oy: 0.5, color: pick.length ? UI.bone : UI.red, depth: 11 });
  const gx = px + pw / 2 - (cols * (cell + gap) - gap) / 2;
  roster.forEach((sd, i) => {
    const cx = gx + (i % cols) * (cell + gap);
    const cy = py + 110 + Math.floor(i / cols) * (cellH + gap);
    const n = pick.indexOf(sd.id);
    const on = n >= 0;
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(cx, cy, cell, cellH, 12);
    g.fillStyle(on ? UI.panel2 : UI.inset, 1).fillRoundedRect(cx + 3, cy + 3, cell - 6, cellH - 6, 10);
    g.fillStyle(GLASS[sd.cls], on ? 0.55 : 0.2).fillRoundedRect(cx + 8, cy + 8, cell - 16, 78, 8);
    if (on) g.lineStyle(3, UI.gold, 1).strokeRoundedRect(cx - 1, cy - 1, cell + 2, cellH + 2, 13);
    const key = h.soldierKey(sd.id, sd.cls, 1);
    ui.icon(cx + cell / 2, cy + 88, key, { scale: h.fitScale(key, 84, 1), ox: 0.5, oy: 1, depth: 11, alpha: on ? 1 : 0.65 });
    ui.label(cx + cell / 2, cy + 92, soldierTitle(sd), { ox: 0.5, color: on ? UI.goldText : UI.bone, depth: 11 });
    ui.label(cx + cell / 2, cy + 110, `${sd.trait}`, { ox: 0.5, color: UI.dim, depth: 11 });
    ui.label(cx + cell / 2, cy + 126, `${sd.traitDesc} · ${TOWERS[sd.cls].levels[0].cost}G`, { ox: 0.5, color: UI.faint, depth: 11 });
    if (on) {
      g.fillStyle(UI.gold, 1).fillCircle(cx + 16, cy + 16, 11);
      ui.label(cx + 16, cy + 16, `${n + 1}`, { ox: 0.5, oy: 0.5, color: '#3d2a3e', depth: 11 });
    }
    ui.hit(cx, cy, cell, cellH, () => h.toggle(sd.id));
  });
  const by = py + ph - 52;
  ui.button(g, px + pw / 2 - 230, by, 140, 36, '처음 덱', h.reset, { size: 14, depth: 11 });
  ui.button(g, px + pw / 2 - 70, by, 300, 36, '출전! (Space)', h.confirm, { state: pick.length ? 'on' : 'off', size: 14, depth: 11 });
}
