// 길목 표시(D-08): 병사로 모두 막으면 적이 다른 길로 도는 좁은 칸을 정비 중에 알려 준다.
// 자리는 챕터 데이터(Chapter.chokes)에 있고, 길찾기 규칙은 world.ts 그대로다.
import type Phaser from 'phaser';
import { MAP_X, TILE, TOP, type Choke } from '../config';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { UI } from './theme';

/** 이 길목에 병사가 몇 명 더 서야 닫히나(0이면 막힘) */
export function chokeLeft(w: Pick<World, 'towerAt'>, c: Choke): number {
  return c.tiles.filter((p) => !w.towerAt(p)).length;
}

export function chokeLabel(w: Pick<World, 'towerAt'>, c: Choke): string {
  const left = chokeLeft(w, c);
  return left ? `${c.name} · ${left}명 더 서면 막힘` : `${c.name} · 막음`;
}

/** 길목 칸의 점선 테두리. 정비 중에만 그린다 */
export function drawChokes(g: Phaser.GameObjects.Graphics, w: World, time: number): void {
  if (w.phase !== 'build') return;
  const pulse = 0.8 + 0.2 * Math.sin(time / 350);
  for (const c of w.chapter.chokes ?? []) {
    const shut = chokeLeft(w, c) === 0;
    for (const p of c.tiles) {
      if (!shut && w.towerAt(p)) continue;
      const x = p.x * TILE + 4;
      const y = TOP + p.y * TILE + 4;
      g.lineStyle(5, 0x2a1d2a, 0.7).strokeRoundedRect(x, y, TILE - 8, TILE - 8, 9);
      g.lineStyle(3, shut ? 0x9ad86a : 0xffb040, shut ? 0.9 : pulse).strokeRoundedRect(x, y, TILE - 8, TILE - 8, 9);
    }
  }
}

/** 길목 이름과 남은 병사 수. 즉시 모드 UI로 그린다 */
export function drawChokeLabels(ui: UiKit, g: Phaser.GameObjects.Graphics, w: World): void {
  if (w.phase !== 'build') return;
  for (const c of w.chapter.chokes ?? []) {
    const top = c.tiles[0];
    const t = ui.label(MAP_X + (top.x + 0.5) * TILE, TOP + top.y * TILE - 12, chokeLabel(w, c), { ox: 0.5, oy: 0.5, color: chokeLeft(w, c) ? UI.bone : UI.goldText, depth: 4 });
    const half = t.width / 2 + 7;
    g.fillStyle(UI.frameDark, 0.85).fillRoundedRect(t.x - half, t.y - 10, half * 2, 20, 6);
  }
}
