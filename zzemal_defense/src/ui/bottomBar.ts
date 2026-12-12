// 아래 막대: 조작 안내 · 타워 카드 줄 · 전투 시작(전투 중에는 화살비·얼음 숨결 버튼).
// GameScene에서 떼어 냈다. 그리기는 UiKit으로 하고, 장면 상태·동작은 BottomBarHost로 받는다.
import type Phaser from 'phaser';
import { ARROW_RAIN, FROST_BREATH, HEIGHT, MAP_X, TOWERS, WIDTH, type TowerKind } from '../config';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { GLASS, MAP_BOTTOM, MAP_W, UI } from './theme';

/** 타워 카드 자리(마우스를 올리면 오른쪽에 설명을 보여 줄 때 쓴다) */
export interface CardRect {
  x: number;
  y: number;
  w: number;
  h: number;
  tower: TowerKind;
}

export interface BottomBarHost {
  world: World;
  /** 지금 짓기로 고른 타워(없으면 null) */
  activeTower: TowerKind | null;
  /** 화살비를 겨누는 중인지 */
  aimingRain: boolean;
  towerKey: (kind: TowerKind, level: number) => string;
  iconScale: number;
  pickTower: (kind: TowerKind) => void;
  startRound: () => void;
  toggleRain: () => void;
  castBreath: () => void;
}

/** 아래 막대를 그리고, 이번 프레임의 타워 카드 자리를 돌려준다 */
export function drawBottomBar(ui: UiKit, g: Phaser.GameObjects.Graphics, h: BottomBarHost): CardRect[] {
  const w = h.world;
  const y0 = MAP_BOTTOM + 6;
  g.fillStyle(UI.frameDark, 1).fillRect(0, y0, WIDTH, HEIGHT - y0);
  g.fillStyle(UI.bronze, 1).fillRect(0, y0 + 2, WIDTH, 1);
  g.fillStyle(UI.panel, 1).fillRect(0, y0 + 3, WIDTH, HEIGHT - y0 - 3);

  // 왼쪽: 조작 안내
  ui.label(16, y0 + 14, 'U 강화 · S 판매 · T 노림\nQ 화살비 · W 얼음 숨결 · F 배속\nP 정지 · N 소리 · Esc 취소 · M 메뉴', { color: UI.faint });

  // 가운데: 타워 카드
  const kinds = w.chapterTowers();
  const cw = 100;
  const ch = 80;
  const gap = 8;
  const total = kinds.length * cw + (kinds.length - 1) * gap;
  let x = MAP_X + MAP_W / 2 - total / 2;
  const cy = y0 + 8;
  const cards: CardRect[] = [];
  kinds.forEach((kind, i) => {
    const def = TOWERS[kind];
    const unlocked = w.towerUnlocked(kind);
    const active = h.activeTower === kind;
    const cost = def.levels[0].cost;
    const afford = w.gold >= cost;
    ui.frame(g, x, cy, cw, ch, unlocked ? (active ? UI.panel2 : UI.panel) : UI.inset, active ? UI.bronzeLight : unlocked ? UI.bronze : 0x3a2e24);
    if (active) g.lineStyle(2, UI.gold, 1).strokeRect(x - 2, cy - 2, cw + 4, ch + 4);
    ui.label(x + 9, cy + 7, `${i + 1}`, { color: UI.faint });
    // 스테인드글라스 창: 뾰족 아치 모양 유리 안에 타워 그림
    const gx = x + 18;
    const gw = cw - 36;
    const gTop = cy + 8;
    const gBot = cy + 44;
    const glass = unlocked ? GLASS[kind] : 0x4a4566;
    g.fillStyle(UI.frameDark, 1).fillRect(gx - 2, gTop + 10, gw + 4, gBot - gTop - 8).fillTriangle(gx - 2, gTop + 12, x + cw / 2, gTop - 4, gx + gw + 2, gTop + 12);
    g.fillStyle(glass, unlocked ? (afford ? 0.85 : 0.45) : 0.6).fillRect(gx, gTop + 12, gw, gBot - gTop - 12).fillTriangle(gx, gTop + 12, x + cw / 2, gTop - 1, gx + gw, gTop + 12);
    g.fillStyle(0xffffff, 0.18).fillRect(gx + 2, gTop + 12, 3, gBot - gTop - 14);
    if (unlocked) {
      ui.icon(x + cw / 2, cy + 44, h.towerKey(kind, 1), { scale: h.iconScale, ox: 0.5, oy: 1, alpha: afford ? 1 : 0.55 });
      ui.label(x + cw / 2, cy + 46, def.name, { ox: 0.5, color: UI.bone });
      ui.icon(x + cw / 2 - 14, cy + 66, 'icon-coin', { scale: 1.5 });
      ui.label(x + cw / 2 - 6, cy + 66, `${cost}`, { oy: 0.5, color: afford ? UI.goldText : UI.red });
    } else {
      const who = w.towerCompanion(kind);
      ui.icon(x + cw / 2, cy + 30, 'icon-lock', { scale: 2 });
      ui.label(x + cw / 2, cy + 44, '???', { ox: 0.5, color: UI.faint });
      ui.label(x + cw / 2, cy + 58, who ? `${who.afterRound}라운드 뒤` : '동료 필요', { ox: 0.5, color: UI.faint });
    }
    const k = kind;
    cards.push({ x, y: cy, w: cw, h: ch, tower: k });
    ui.hit(x, cy, cw, ch, () => h.pickTower(k));
    x += cw + gap;
  });

  // 오른쪽: 전투 시작
  const bx = WIDTH - 150;
  const bw = 136;
  if (w.phase === 'build') {
    ui.button(g, bx, cy + 4, bw, ch - 8, '', h.startRound, { state: 'danger' });
    ui.label(bx + bw / 2, cy + 30, '전투 시작', { size: 14, ox: 0.5, oy: 0.5, color: UI.bone });
    ui.label(bx + bw / 2, cy + 54, 'Space', { ox: 0.5, oy: 0.5, color: '#d8a090' });
  } else if (w.phase === 'wave') {
    // 전투 중에는 이 자리가 위 화살비·아래 얼음 숨결 버튼이 된다(남은 재사용 시간은 왼쪽에서 차오르는 막대)
    const bh = (ch - 12) / 2;
    const skill = (y: number, title: string, left: number, cooldown: number, ready: string, on: boolean, fn: () => void) => {
      ui.button(g, bx, y, bw, bh, '', fn, { state: left > 0 ? 'off' : on ? 'on' : 'normal' });
      if (left > 0) g.fillStyle(UI.bronze, 0.35).fillRect(bx + 4, y + 4, (bw - 8) * (1 - left / cooldown), bh - 8);
      ui.label(bx + 10, y + bh / 2, title, { oy: 0.5, color: left > 0 ? UI.dim : UI.goldText });
      ui.label(bx + bw - 10, y + bh / 2, left > 0 ? `${Math.ceil(left)}초` : ready, { ox: 1, oy: 0.5, color: UI.faint });
    };
    const aiming = h.aimingRain;
    skill(cy + 4, aiming ? '맵을 누르세요' : 'Q 화살비', w.rainCooldownLeft(), ARROW_RAIN.cooldown, aiming ? '' : `피해 ${w.rainDamage()}`, aiming, h.toggleRain);
    skill(cy + 8 + bh, 'W 얼음 숨결', w.breathCooldownLeft(), FROST_BREATH.cooldown, `${FROST_BREATH.seconds}초 멈춤`, false, h.castBreath);
  }
  return cards;
}
