// 맵 위에 잠깐 얹는 것들: 보스 체력 막대, 알림(토스트), 챕터 띠.
// GameScene에서 떼어 냈다(결과 창 endModal.ts와 같은 방식). 장면은 상태만 들고 있고 그리기는 여기서 한다.
import type Phaser from 'phaser';
import { ENEMIES, MAP_X, TOP } from '../config';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { MAP_BOTTOM, MAP_H, MAP_W, UI } from './theme';

export type Tone = 'info' | 'warn' | 'good';

/** 맵 위쪽에 잠깐 뜨는 알림 한 줄 */
export interface Toast {
  text: string;
  tone: Tone;
  /** 남은 시간(초) */
  life: number;
}

/** 챕터 시작 띠: 제목, 설명 문단(마지막 줄은 목표), 남은 시간(초) */
export interface Banner {
  title: string;
  lines: string[];
  life: number;
}

/** 살아 있는 보스의 큰 체력 막대(맵 아래쪽 가운데). 여럿이면 위로 쌓는다 */
export function drawBossBars(ui: UiKit, g: Phaser.GameObjects.Graphics, w: World): void {
  if (w.phase !== 'wave') return;
  const bosses = w.enemies.filter((e) => e.hp > 0 && ENEMIES[e.kind].boss);
  const bw = 420;
  const bh = 34;
  const x = MAP_X + MAP_W / 2 - bw / 2;
  bosses.forEach((e, i) => {
    const y = MAP_BOTTOM - 12 - bh - i * (bh + 6);
    const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
    g.fillStyle(UI.frameDark, 0.85).fillRect(x, y, bw, bh);
    g.fillStyle(UI.bloodLight, 1).fillRect(x, y, 3, bh).fillRect(x + bw - 3, y, 3, bh);
    // 체력 칸: 3픽셀 단위로 맞춰 다른 픽셀 막대와 결을 맞춘다
    const inner = bw - 24;
    const fill = Math.round((inner * ratio) / 3) * 3;
    g.fillStyle(0x5a2a2a, 1).fillRect(x + 12, y + 22, inner, 6);
    g.fillStyle(0xff6b4a, 1).fillRect(x + 12, y + 22, fill, 6);
    g.fillStyle(0xffffff, 0.25).fillRect(x + 12, y + 22, fill, 2);
    ui.label(x + 12, y + 5, ENEMIES[e.kind].name, { color: UI.red, depth: 4 });
    ui.label(x + bw - 12, y + 5, `${Math.ceil(ratio * 100)}%`, { color: UI.bone, ox: 1, depth: 4 });
  });
}

/** 알림을 위에서부터 쌓아 그린다. 시간이 다 된 알림을 빼고 남은 목록을 돌려준다 */
export function drawToasts(ui: UiKit, g: Phaser.GameObjects.Graphics, toasts: Toast[], dt: number): Toast[] {
  const alive = toasts.filter((t) => (t.life -= dt) > 0);
  let y = TOP + 14;
  for (const t of alive) {
    const a = Math.min(1, t.life / 0.6);
    const txt = ui.label(MAP_X + MAP_W / 2, y + 14, t.text, { size: 14, ox: 0.5, oy: 0.5, depth: 5, alpha: a, color: t.tone === 'warn' ? '#f0a090' : t.tone === 'good' ? '#c8e6a8' : UI.bone });
    const tw = txt.width + 36;
    const x = MAP_X + MAP_W / 2 - tw / 2;
    const border = t.tone === 'warn' ? UI.bloodLight : t.tone === 'good' ? 0x5a7a3a : UI.bronze;
    g.fillStyle(UI.frameDark, 0.85 * a).fillRect(x, y, tw, 28);
    g.fillStyle(border, a).fillRect(x, y, 3, 28);
    g.fillStyle(border, a).fillRect(x + tw - 3, y, 3, 28);
    y += 34;
  }
  return alive;
}

/**
 * 챕터 띠를 그린다. 시간이 다 됐거나 dismiss(전투 시작·타워 선택·배치 중)면 그리지 않고 null을 돌려준다.
 * 아직 보이면 같은 띠를 돌려준다.
 */
export function drawBanner(ui: UiKit, g: Phaser.GameObjects.Graphics, b: Banner | null, dt: number, dismiss: boolean): Banner | null {
  if (!b) return null;
  b.life -= dt;
  if (b.life <= 0 || dismiss) return null;
  const a = Math.min(1, b.life / 0.8);
  // 문단마다 줄바꿈된 실제 높이를 재서 차례로 쌓는다(긴 문단이 다음 줄과 겹치지 않게)
  const texts = b.lines.map((l, i) => {
    const goal = i === b.lines.length - 1;
    return ui.label(0, 0, l, { size: goal ? 14 : 11, ox: 0.5, oy: 0, color: goal ? UI.goldText : UI.bone, alpha: a, depth: 5, wrap: MAP_W - 160, align: 'center' });
  });
  const GAP = 10;
  const bodyH = texts.reduce((sum, t) => sum + t.height, 0) + GAP * (texts.length - 1);
  const h = 58 + bodyH + 40;
  const top = TOP + MAP_H * 0.42 - h / 2;
  g.fillStyle(0x15111f, 0.85 * a).fillRect(MAP_X, top, MAP_W, h);
  g.fillStyle(UI.bronze, a).fillRect(MAP_X, top, MAP_W, 2).fillRect(MAP_X, top + h - 2, MAP_W, 2);
  ui.label(MAP_X + MAP_W / 2, top + 30, b.title, { size: 22, ox: 0.5, oy: 0.5, color: UI.goldText, alpha: a, depth: 5 });
  let y = top + 58;
  texts.forEach((t, i) => {
    if (i === texts.length - 1) y += 4; // 목표 줄은 조금 띄운다
    t.setPosition(Math.round(MAP_X + MAP_W / 2), Math.round(y));
    y += t.height + GAP;
  });
  ui.label(MAP_X + MAP_W / 2, top + h - 14, '전투 시작(Space)을 누르면 사라집니다', { ox: 0.5, oy: 0.5, color: UI.faint, alpha: a, depth: 5 });
  return b;
}
