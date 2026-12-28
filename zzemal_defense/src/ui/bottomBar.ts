// 아래 막대: 조작 안내 · 병사 카드 줄 · 전투 시작/다음 라운드(전투 중에는 미리 부르기·화살비·얼음 숨결 버튼).
// GameScene에서 떼어 냈다. 그리기는 UiKit으로 하고, 장면 상태·동작은 BottomBarHost로 받는다.
import type Phaser from 'phaser';
import { ARROW_RAIN, FROST_BREATH, HEIGHT, MAP_X, NEXT_ROUND, TOWERS, WIDTH, type TowerKind } from '../config';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { nextRoundLabel } from './nextRound';
import { GLASS, MAP_BOTTOM, MAP_W, UI } from './theme';

/** 병사 카드 자리(마우스를 올리면 오른쪽에 설명을 보여 줄 때 쓴다) */
export interface CardRect {
  x: number;
  y: number;
  w: number;
  h: number;
  soldier: string;
}

export interface BottomBarHost {
  world: World;
  /** 지금 배치하려고 고른 병사(없으면 null) */
  activeSoldier: string | null;
  /** 화살비를 겨누는 중인지 */
  aimingRain: boolean;
  soldierKey: (soldier: string, kind: TowerKind, level: number) => string;
  fitScale: (key: string, box: number, max?: number) => number;
  pickSoldier: (id: string) => void;
  /** 전투 시작 또는 다음 라운드 부르기 */
  startRound: () => void;
  toggleRain: () => void;
  castBreath: () => void;
}

/** 아래 막대를 그리고, 이번 프레임의 병사 카드 자리를 돌려준다 */
export function drawBottomBar(ui: UiKit, g: Phaser.GameObjects.Graphics, h: BottomBarHost): CardRect[] {
  const w = h.world;
  const y0 = MAP_BOTTOM + 6;
  g.fillStyle(UI.frameDark, 1).fillRect(0, y0, WIDTH, HEIGHT - y0);
  g.fillStyle(UI.bronze, 1).fillRect(0, y0 + 2, WIDTH, 1);
  g.fillStyle(UI.panel, 1).fillRect(0, y0 + 3, WIDTH, HEIGHT - y0 - 3);

  // 왼쪽: 조작 안내
  ui.label(16, y0 + 14, 'U 강화 · S 철수 · T 노림\nQ 화살비 · W 얼음 숨결 · F 배속\nP 정지 · N 소리 · Esc 취소 · M 메뉴', { color: UI.faint });

  // 가운데: 병사 카드(덱). 이미 선 병사는 흐리게 '배치됨' (2026-12-13)
  const deck = w.deckSoldiers();
  const cw = 100;
  const ch = 80;
  const gap = 8;
  const total = deck.length * cw + (deck.length - 1) * gap;
  let x = MAP_X + MAP_W / 2 - total / 2;
  const cy = y0 + 8;
  const cards: CardRect[] = [];
  deck.forEach((sd, i) => {
    const rest = w.restLeft(sd.id);
    const back = w.resting.some((r) => r.soldier === sd.id);
    // 서 있거나 쉬는 중이면 흐리게
    const placed = w.deployed(sd.id) || rest > 0;
    const active = h.activeSoldier === sd.id;
    const cost = back ? 0 : TOWERS[sd.cls].levels[0].cost;
    const afford = w.gold >= cost;
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(x, cy, cw, ch, 12);
    g.fillStyle(placed ? UI.inset : active ? UI.panel2 : UI.panel, 1).fillRoundedRect(x + 3, cy + 3, cw - 6, ch - 6, 10);
    g.fillStyle(GLASS[sd.cls], placed ? 0.18 : afford ? 0.5 : 0.3).fillRoundedRect(x + 8, cy + 6, cw - 16, 44, 8);
    if (active) g.lineStyle(3, UI.gold, 1).strokeRoundedRect(x - 1, cy - 1, cw + 2, ch + 2, 13);
    ui.label(x + 10, cy + 7, `${i + 1}`, { color: UI.faint });
    const key = h.soldierKey(sd.id, sd.cls, 1);
    ui.icon(x + cw / 2, cy + 50, key, { scale: h.fitScale(key, 52, 1), ox: 0.5, oy: 1, alpha: placed ? 0.4 : afford ? 1 : 0.6 });
    ui.label(x + cw / 2, cy + 48, sd.name, { ox: 0.5, color: placed ? UI.faint : UI.bone });
    if (rest > 0) ui.label(x + cw / 2, cy + 70, `휴식 ${Math.ceil(rest)}초`, { ox: 0.5, oy: 0.5, color: UI.red });
    else if (placed) ui.label(x + cw / 2, cy + 70, '배치됨', { ox: 0.5, oy: 0.5, color: UI.faint });
    else if (back) ui.label(x + cw / 2, cy + 70, '다시 출전', { ox: 0.5, oy: 0.5, color: UI.goldText });
    else {
      ui.icon(x + cw / 2 - 14, cy + 70, 'icon-coin', { scale: 0.6 });
      ui.label(x + cw / 2 - 4, cy + 70, `${cost}`, { oy: 0.5, color: afford ? UI.goldText : UI.red });
    }
    const id = sd.id;
    cards.push({ x, y: cy, w: cw, h: ch, soldier: id });
    ui.hit(x, cy, cw, ch, () => h.pickSoldier(id));
    x += cw + gap;
  });

  // 오른쪽: 전투 시작 / 다음 라운드(초읽기·빨리 부르기 보너스)
  // 병사 카드 6장(DECK_SIZE)이 x 960까지 오므로 두 버튼은 968~1266 안에 둔다
  const bw = 160;
  const bx = WIDTH - 14 - bw;
  if (w.phase === 'build') {
    const first = w.round === 0;
    ui.button(g, bx, cy + 4, bw, ch - 8, '', h.startRound, { state: 'danger' });
    ui.label(bx + bw / 2, cy + 24, first ? '전투 시작' : '다음 라운드', { size: 14, ox: 0.5, oy: 0.5, color: UI.bone });
    const sub = first ? 'Space' : `${Math.ceil(w.nextIn ?? 0)}초 뒤 자동 · 지금 +${w.earlyBonus()}G`;
    ui.label(bx + bw / 2, cy + 50, sub, { ox: 0.5, oy: 0.5, color: '#ffd9c8', fit: bw - 16 });
    if (!first && w.nextIn !== null) g.fillStyle(0xffffff, 0.25).fillRoundedRect(bx + 8, cy + ch - 14, (bw - 16) * (w.nextIn / NEXT_ROUND.autoDelay), 4, 2);
  } else if (w.phase === 'wave') {
    // 다음 라운드 미리 부르기(그 라운드 마지막 적이 나오기 20초 전부터)
    if (w.endless || w.round < w.finalRound) {
      const nw = 130;
      const nx = bx - 8 - nw;
      const can = w.canCallNext();
      ui.button(g, nx, cy + 4, nw, ch - 8, '', h.startRound, { state: can ? 'danger' : 'off' });
      ui.label(nx + nw / 2, cy + 24, nextRoundLabel(w.chapter, w.round), { size: 14, ox: 0.5, oy: 0.5, color: can ? UI.bone : UI.dim, fit: nw - 14 });
      ui.label(nx + nw / 2, cy + 50, can ? `미리 +${w.earlyBonus()}G` : `${Math.ceil(w.callOpensIn())}초 뒤 가능`, { ox: 0.5, oy: 0.5, color: can ? '#ffd9c8' : UI.faint });
    }
    // 위 화살비·아래 얼음 숨결 버튼(남은 재사용 시간은 왼쪽에서 차오르는 막대)
    const bh = (ch - 12) / 2;
    const skill = (y: number, title: string, left: number, cooldown: number, ready: string, on: boolean, fn: () => void) => {
      ui.button(g, bx, y, bw, bh, '', fn, { state: left > 0 ? 'off' : on ? 'on' : 'normal' });
      if (left > 0) g.fillStyle(UI.bronze, 0.35).fillRect(bx + 4, y + 4, (bw - 8) * (1 - left / cooldown), bh - 8);
      const name = ui.label(bx + 10, y + bh / 2, title, { oy: 0.5, color: left > 0 ? UI.dim : UI.goldText });
      // 오른쪽 글자는 이름 뒤에 남은 자리 안에만 쓴다
      ui.label(bx + bw - 10, y + bh / 2, left > 0 ? `${Math.ceil(left)}초` : ready, { ox: 1, oy: 0.5, color: UI.faint, fit: bw - 28 - name.width });
    };
    const aiming = h.aimingRain;
    skill(cy + 4, aiming ? '맵을 누르세요' : 'Q 화살비', w.rainCooldownLeft(), ARROW_RAIN.cooldown, aiming ? '' : `피해 ${w.rainDamage()}`, aiming, h.toggleRain);
    skill(cy + 8 + bh, 'W 얼음 숨결', w.breathCooldownLeft(), FROST_BREATH.cooldown, `${FROST_BREATH.seconds}초 멈춤`, false, h.castBreath);
  }
  return cards;
}
