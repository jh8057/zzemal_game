// 챕터 시작 덱 고르기 창: 위에는 고른 병사, 아래에는 고를 수 있는 병사를 쪽으로 나눠 보여 준다.
// GameScene에서 떼어 냈다(아래 막대 bottomBar.ts와 같은 방식). 장면 상태·동작은 DeckPickHost로 받는다.
// 병사 100명, 병과 25개까지 화면에 들어가게 만들었다(D-02).
import type Phaser from 'phaser';
import { BLOCK, CLASS_NAME, COMMANDS, DECK_SIZE, HEIGHT, TOWERS, WIDTH, soldierById, soldierMaxHp, soldierTitle, type CommandKind, type Soldier, type TowerKind } from '../config';
import { COMMAND_ORDER } from '../logic/commands';
import { matchupOf } from '../logic/matchup';
import type { World } from '../logic/world';
import { DECK_COLS, DECK_PAGE, deckFilters, deckPages, filterSoldiers, turnPage, type DeckView } from './deckList';
import { levelLine, towerBlurb } from './infoText';
import type { UiKit } from './kit';
import { GLASS, UI } from './theme';

export interface DeckPickHost {
  world: World;
  /** 지금 고른 병사 id(고른 순서) */
  pick: string[];
  view: DeckView;
  setView: (view: DeckView) => void;
  /** 마우스 자리(올린 병사의 능력을 보여 준다) */
  pointer: { x: number; y: number };
  soldierKey: (soldier: string, kind: TowerKind, level: number) => string;
  fitScale: (key: string, box: number, max?: number) => number;
  /** 병사 칸을 눌렀을 때(넣거나 빼기) */
  toggle: (id: string) => void;
  /** 지휘 기술 고르기(하나만) */
  pickCommand: (kind: CommandKind) => void;
  /** 처음 덱으로 되돌리기 */
  reset: () => void;
  /** 출전 */
  confirm: () => void;
}

const PW = 1140;
const PX = (WIDTH - PW) / 2;
const PY = 8;
const PH = HEIGHT - 16;
const IN = PX + 24;
const IW = PW - 48;
const SLOT_Y = 72;
const SLOT_H = 102;
const FILTER_Y = 184;
const FILTER_COLS = 14;
const GRID_Y = 246;
const CELL_H = 138;
const INFO_Y = 536;
const FOOT_Y = 652;
/** 지휘 기술 네 칸이 차지하는 너비(병사 설명 오른쪽) */
const CMD_W = 440;
const INFO_W = IW - CMD_W - 12;

export function drawDeckPick(ui: UiKit, g: Phaser.GameObjects.Graphics, h: DeckPickHost): void {
  const ch = h.world.chapter;
  g.fillStyle(0x1a1028, 0.72).fillRect(0, 0, WIDTH, HEIGHT);
  ui.hit(0, 0, WIDTH, HEIGHT, () => {});
  ui.frame(g, PX, PY, PW, PH, UI.panel, UI.bronzeLight);
  ui.label(WIDTH / 2, 30, `${ch.title} — 출전할 병사 고르기`, { size: 22, ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
  ui.label(WIDTH / 2, 56, `고른 병사 ${h.pick.length} / ${DECK_SIZE}  ·  병사를 누르면 데려가고, 다시 누르면 뺍니다`, { ox: 0.5, oy: 0.5, color: h.pick.length ? UI.dim : UI.red, depth: 11 });

  let hovered: Soldier | null = null;
  const over = (x: number, y: number, w: number, ht: number) => h.pointer.x >= x && h.pointer.x <= x + w && h.pointer.y >= y && h.pointer.y <= y + ht;

  // 고른 병사: 크게
  const sw = (IW - (DECK_SIZE - 1) * 8) / DECK_SIZE;
  for (let i = 0; i < DECK_SIZE; i++) {
    const x = IN + i * (sw + 8);
    const sd = h.pick[i] ? soldierById(h.pick[i]) : null;
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(x, SLOT_Y, sw, SLOT_H, 12);
    g.fillStyle(sd ? UI.panel2 : UI.inset, 1).fillRoundedRect(x + 3, SLOT_Y + 3, sw - 6, SLOT_H - 6, 10);
    if (!sd) {
      ui.label(x + sw / 2, SLOT_Y + SLOT_H / 2, '빈자리', { ox: 0.5, oy: 0.5, color: UI.faint, depth: 11 });
      continue;
    }
    if (over(x, SLOT_Y, sw, SLOT_H)) hovered = sd;
    g.fillStyle(GLASS[sd.cls], 0.55).fillRoundedRect(x + 7, SLOT_Y + 7, 84, SLOT_H - 14, 8);
    g.lineStyle(2, hovered === sd ? UI.gold : UI.bronzeLight, 1).strokeRoundedRect(x, SLOT_Y, sw, SLOT_H, 12);
    const key = h.soldierKey(sd.id, sd.cls, 1);
    ui.icon(x + 49, SLOT_Y + SLOT_H - 6, key, { scale: h.fitScale(key, 94, 1), ox: 0.5, oy: 1, depth: 11 });
    const tx = x + 97;
    const fit = sw - 103;
    ui.label(tx, SLOT_Y + 12, sd.name, { size: 14, color: UI.goldText, depth: 11, fit });
    ui.label(tx, SLOT_Y + 38, CLASS_NAME[sd.cls], { color: UI.bone, depth: 11, fit });
    ui.label(tx, SLOT_Y + 56, sd.trait, { color: UI.dim, depth: 11, fit });
    ui.label(tx, SLOT_Y + 74, `${TOWERS[sd.cls].levels[0].cost}G`, { color: UI.goldText, depth: 11, fit });
    ui.hit(x, SLOT_Y, sw, SLOT_H, () => h.toggle(sd.id));
  }

  // 필터: 전체 · 추천 · 병과
  const fw = (IW - (FILTER_COLS - 1) * 4) / FILTER_COLS;
  const filters = deckFilters(ch);
  const filterTop = FILTER_Y + (filters.length <= FILTER_COLS ? 16 : 0);
  filters.forEach((f, i) => {
    const x = IN + (i % FILTER_COLS) * (fw + 4);
    const y = filterTop + Math.floor(i / FILTER_COLS) * 29;
    ui.button(g, x, y, fw, 26, f.name, () => h.setView({ filter: f.id, page: 0 }), { state: f.id === h.view.filter ? 'on' : 'normal', depth: 11 });
  });

  // 병사 목록
  const list = filterSoldiers(ch, h.view.filter);
  const pages = deckPages(list.length);
  const page = Math.min(h.view.page, pages - 1);
  const cw = (IW - (DECK_COLS - 1) * 8) / DECK_COLS;
  list.slice(page * DECK_PAGE, (page + 1) * DECK_PAGE).forEach((sd, i) => {
    const x = IN + (i % DECK_COLS) * (cw + 8);
    const y = GRID_Y + Math.floor(i / DECK_COLS) * (CELL_H + 6);
    const n = h.pick.indexOf(sd.id);
    const on = n >= 0;
    const hot = over(x, y, cw, CELL_H);
    if (hot) hovered = sd;
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(x, y, cw, CELL_H, 12);
    g.fillStyle(on ? UI.panel2 : UI.inset, 1).fillRoundedRect(x + 3, y + 3, cw - 6, CELL_H - 6, 10);
    g.fillStyle(GLASS[sd.cls], on || hot ? 0.55 : 0.3).fillRoundedRect(x + 7, y + 7, cw - 14, 82, 8);
    if (on || hot) g.lineStyle(on ? 3 : 2, on ? UI.gold : UI.bronzeLight, 1).strokeRoundedRect(x, y, cw, CELL_H, 12);
    const key = h.soldierKey(sd.id, sd.cls, 1);
    ui.icon(x + cw / 2, y + 91, key, { scale: h.fitScale(key, 86, 1), ox: 0.5, oy: 1, depth: 11 });
    ui.label(x + cw / 2, y + 95, soldierTitle(sd), { ox: 0.5, color: on ? UI.goldText : UI.bone, depth: 11, fit: cw - 10 });
    ui.label(x + cw / 2, y + 113, `${sd.trait} · ${TOWERS[sd.cls].levels[0].cost}G`, { ox: 0.5, color: UI.dim, depth: 11, fit: cw - 10 });
    if (on) {
      g.fillStyle(UI.gold, 1).fillCircle(x + 16, y + 16, 11);
      ui.label(x + 16, y + 16, `${n + 1}`, { ox: 0.5, oy: 0.5, color: '#3d2a3e', depth: 11 });
    }
    ui.hit(x, y, cw, CELL_H, () => h.toggle(sd.id));
  });

  // 올린 병사의 능력
  g.fillStyle(UI.inset, 1).fillRoundedRect(IN, INFO_Y, INFO_W, 106, 8);
  const cmd = drawCommands(ui, g, h, over);
  if (hovered) drawInfo(ui, h, hovered);
  else if (cmd) {
    ui.label(IN + 16, INFO_Y + 10, COMMANDS[cmd].name, { size: 14, color: UI.goldText, depth: 11 });
    ui.label(IN + 16, INFO_Y + 38, COMMANDS[cmd].desc, { color: UI.bone, depth: 11, wrap: INFO_W - 32 });
    ui.label(IN + 16, INFO_Y + 80, `다시 쓰기까지 ${COMMANDS[cmd].cooldown}초`, { color: UI.dim, depth: 11 });
  } else ui.label(IN + INFO_W / 2, INFO_Y + 53, '병사나 지휘 기술에 마우스를 올리면 능력이 보입니다.\n병사는 길을 막고 버티며, 쓰러지면 잠시 쉬었다가 다시 설 수 있어요.', { ox: 0.5, oy: 0.5, color: UI.faint, depth: 11, align: 'center' });

  // 쪽 넘기기와 출전
  if (pages > 1) {
    const turn = (step: number) => () => h.setView({ ...h.view, page: turnPage(page, step, list.length) });
    ui.button(g, IN, FOOT_Y, 90, 36, '◀ 이전', turn(-1), { depth: 11 });
    ui.label(IN + 145, FOOT_Y + 18, `${page + 1} / ${pages}쪽`, { ox: 0.5, oy: 0.5, color: UI.bone, depth: 11 });
    ui.button(g, IN + 200, FOOT_Y, 90, 36, '다음 ▶', turn(1), { depth: 11 });
  }
  ui.button(g, WIDTH / 2 - 100, FOOT_Y, 130, 36, '처음 덱', h.reset, { size: 14, depth: 11 });
  ui.button(g, IN + IW - 300, FOOT_Y, 300, 36, '출전! (Space)', h.confirm, { state: h.pick.length ? 'danger' : 'off', size: 14, depth: 11 });
}

/** 지휘 기술 네 칸. 마우스를 올린 기술을 돌려준다 */
function drawCommands(ui: UiKit, g: Phaser.GameObjects.Graphics, h: DeckPickHost, over: (x: number, y: number, w: number, ht: number) => boolean): CommandKind | null {
  const x0 = IN + IW - CMD_W;
  const w = (CMD_W - 3 * 6) / 4;
  let hot: CommandKind | null = null;
  ui.label(x0 + CMD_W / 2, INFO_Y - 1, '지휘 기술 하나 고르기 · 전투 중 Q', { ox: 0.5, color: UI.goldText, depth: 11 });
  COMMAND_ORDER.forEach((kind, i) => {
    const x = x0 + i * (w + 6);
    const y = INFO_Y + 16;
    const on = h.world.command === kind;
    if (over(x, y, w, 90)) hot = kind;
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(x, y, w, 90, 10);
    g.fillStyle(on ? UI.panel2 : UI.inset, 1).fillRoundedRect(x + 3, y + 3, w - 6, 84, 8);
    if (on || hot === kind) g.lineStyle(on ? 3 : 2, on ? UI.gold : UI.bronzeLight, 1).strokeRoundedRect(x, y, w, 90, 10);
    ui.icon(x + w / 2, y + 29, `command-${kind}`, { scale: 0.36, depth: 11, alpha: on || hot === kind ? 1 : 0.6 });
    ui.label(x + w / 2, y + 54, COMMANDS[kind].name, { ox: 0.5, color: on ? UI.goldText : UI.bone, depth: 11, fit: w - 10 });
    ui.label(x + w / 2, y + 70, COMMANDS[kind].short, { ox: 0.5, color: UI.dim, depth: 11, fit: w - 10 });
    ui.hit(x, y, w, 90, () => h.pickCommand(kind));
  });
  return hot;
}

function drawInfo(ui: UiKit, h: DeckPickHost, sd: Soldier): void {
  const x = IN + 16;
  const lv = TOWERS[sd.cls].levels[0];
  const match = matchupOf(h.world.chapter, sd.cls);
  ui.label(x, INFO_Y + 10, soldierTitle(sd), { size: 14, color: UI.goldText, depth: 11 });
  ui.label(x + 170, INFO_Y + 13, `${sd.trait}: ${sd.traitDesc}`, { color: UI.bone, depth: 11, fit: INFO_W - 200 });
  ui.label(x, INFO_Y + 34, `${lv.cost}G · 체력 ${soldierMaxHp(sd.cls, 1)} · 붙잡기 ${BLOCK.hold[sd.cls]} · ${levelLine(sd.cls, lv)}`, { color: UI.dim, depth: 11, fit: INFO_W - 32 });
  ui.label(x, INFO_Y + 52, towerBlurb(sd.cls), { color: UI.dim, depth: 11, wrap: INFO_W - 32 });
  if (match.score > 0) ui.label(x, INFO_Y + 87, `★ 이번 챕터에서: ${match.reasons.join(' · ')}`, { color: UI.goldText, depth: 11, fit: INFO_W - 32 });
}
