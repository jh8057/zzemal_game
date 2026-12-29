// 메뉴의 몬스터·병사 도감 창 그리기.
// GameScene에서 떼어 냈다(결과 창 endModal.ts와 같은 방식). 장면 상태는 CodexHost로 받는다.
// 방향키로 고르는 규칙(codexMove)과 목록 순서는 codexNav.ts·infoText.ts에 있다.
import type Phaser from 'phaser';
import { CHAPTERS, CLASS_NAME, ENEMIES, HEIGHT, HERO_LEVEL, MAX_LEVEL, TOWERS, WIDTH, enemyTraits, towerLevel, towerOrigin } from '../config';
import { ENEMY_FRAMES } from '../art/shadowArmy';
import { classMembers, codexCols, codexTowerOrder } from './codexNav';
import { airUnits, breach, budget, enemyList, filters, schedule, unitStatus, type Filter } from './codexPlan';
import { enemyCounterInfo, levelLine, towerBlurb } from './infoText';
import type { UiKit } from './kit';
import { GLASS, UI } from './theme';

export interface CodexHost {
  /** 지금 보는 탭 */
  tab: 'enemy' | 'tower';
  /** 고른 칸 번호(목록보다 크면 마지막 칸으로 맞춘다) */
  sel: number;
  setSel: (i: number) => void;
  chapter: typeof CHAPTERS[number];
  deck: string[];
  hp: number;
  gold: number;
  /** 고른 병과에서 보는 병사 번호 */
  member: number;
  setMember: (i: number) => void;
  filter: Filter;
  setFilter: (filter: Filter) => void;
  open: (tab: 'enemy' | 'tower', index?: number) => void;
  /** 도감을 닫고 메뉴로 */
  close: () => void;
  /** 장면 시간(ms). 고른 몬스터가 움직이는 그림에 쓴다 */
  now: number;
  /** 그림 키 앞머리 */
  style: string;
  fitScale: (key: string, box: number, max?: number) => number;
}

/** 고른 칸 번호를 목록 길이 안으로 맞춘다(탭을 바꿔 목록이 짧아졌을 때) */
function clampSel(h: CodexHost, n: number): number {
  const i = Math.min(h.sel, n - 1);
  if (i !== h.sel) h.setSel(i);
  return i;
}

/** 몬스터·병사 도감 창 */
export function drawCodex(ui: UiKit, g: Phaser.GameObjects.Graphics, h: CodexHost): void {
  const pw = 1040;
  const ph = 640;
  const px = WIDTH / 2 - pw / 2;
  const py = HEIGHT / 2 - ph / 2;
  ui.frame(g, px, py, pw, ph, UI.panel, UI.bronzeLight);
  const enemyTab = h.tab === 'enemy';
  ui.label(px + 30, py + 22, enemyTab ? '몬스터 도감' : '병사 도감', { size: 22, color: UI.goldText, depth: 11 });
  ui.button(g, px + 250, py + 18, 120, 30, '몬스터', () => h.open('enemy'), { state: enemyTab ? 'on' : 'normal', depth: 11 });
  ui.button(g, px + 378, py + 18, 120, 30, '병사', () => h.open('tower'), { state: enemyTab ? 'normal' : 'on', depth: 11 });
  ui.button(g, px + pw - 150, py + 18, 120, 30, '메뉴로 (Esc)', () => h.close(), { depth: 11 });
  g.fillStyle(UI.bronze, 1).fillRect(px + 20, py + 60, pw - 40, 1);
  ui.label(px + 520, py + 28, 'Tab 탭 전환   ·   Home / End 처음과 끝', { color: UI.dim, depth: 11 });
  const frame = Math.floor(h.now / 110) % ENEMY_FRAMES;
  const style = h.style;

  if (enemyTab) {
    const list = enemyList(h.chapter, h.filter);
    filters.forEach((filter, i) => {
      const name = filter === '이 챕터' ? `${h.chapter.id}챕터` : filter;
      ui.button(g, px + 30 + 72 * i, py + 76, 66, 30, name, () => h.setFilter(filter), {
        state: filter === h.filter ? 'on' : 'normal', depth: 11,
      });
    });
    const selIdx = clampSel(h, list.length);
    const cell = 66;
    const gx = px + 30;
    const gy = py + 116;
    list.forEach((e, i) => {
      const cols = codexCols('enemy');
      const cx = gx + (i % cols) * (cell + 6);
      const cy = gy + Math.floor(i / cols) * (cell + 6);
      const def = ENEMIES[e.kind];
      const sel = i === selIdx;
      // 그림자 군단은 어두워서 밝은 칸 위에 둔다(보스는 붉은 칸)
      g.fillStyle(UI.frameDark, 1).fillRoundedRect(cx, cy, cell, cell, 8);
      g.fillStyle(sel ? 0xe8dcc0 : def.boss ? 0xc08a70 : 0xc4b494, 1).fillRoundedRect(cx + 2, cy + 2, cell - 4, cell - 4, 7);
      if (sel) g.lineStyle(3, UI.gold, 1).strokeRoundedRect(cx - 1, cy - 1, cell + 2, cell + 2, 9);
      const key = `${style}-${e.kind}-${sel ? frame : 0}`;
      ui.icon(cx + cell / 2, cy + cell / 2 + 4, key, { scale: h.fitScale(key, cell - 14, 2), depth: 11 });
      ui.label(cx + 5, cy + 3, `${e.chapters[0]}`, { color: def.boss ? '#8a1f1f' : '#5a4e70', depth: 11 });
      ui.hit(cx, cy, cell, cell, () => h.setSel(i));
    });
    ui.label(gx, py + ph - 34, 'F 필터 전환   ·   방향키 선택   ·   칸 숫자는 첫 등장 챕터', { color: UI.faint, depth: 11 });

    // 오른쪽: 자세히
    const sel = list[selIdx];
    const def = ENEMIES[sel.kind];
    const dx = px + 420;
    const dy = py + 80;
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(dx, dy, 170, 170, 12);
    g.fillStyle(def.boss ? 0xc08a70 : 0xcfc0a0, 1).fillRoundedRect(dx + 3, dy + 3, 164, 164, 10);
    const big = `${style}-${sel.kind}-${frame}`;
    ui.icon(dx + 85, dy + 92, big, { scale: h.fitScale(big, 140, 5), depth: 11 });
    const tx = dx + 190;
    ui.label(tx, dy, def.name, { size: 22, color: def.boss ? UI.red : UI.goldText, depth: 11 });
    const traits = enemyTraits(def);
    ui.label(tx, dy + 34, [def.boss ? '보스' : '일반 적', ...traits].join(' · '), { color: traits.length ? UI.goldText : UI.dim, depth: 11 });
    const stats = [
      `기본 체력 ${def.hp}${def.boss ? '' : ' (챕터·라운드마다 늘어난다)'}`,
      `속도 ${def.speed}칸/초 · 처치 골드 ${def.gold}`,
      `진지에 닿으면 체력 −${def.leak}`,
    ];
    if (def.split) stats.push(`쓰러지면 ${ENEMIES[def.split.kind].name} ${def.split.count}마리로 나뉜다`);
    ui.label(tx, dy + 62, stats.join('\n'), { color: UI.bone, depth: 11, wrap: pw - (tx - px) - 30 });
    ui.label(tx, dy + 140, `나오는 곳: ${sel.chapters.map((c) => `${c}챕터`).join(', ')}`, { color: UI.dim, depth: 11, wrap: pw - (tx - px) - 30 });
    g.fillStyle(UI.bronze, 1).fillRect(dx, dy + 190, pw - (dx - px) - 30, 1);
    ui.label(dx, dy + 206, '상대하는 법', { size: 14, color: UI.goldText, depth: 11 });
    ui.label(dx, dy + 232, enemyCounterInfo(sel.kind), { color: UI.bone, depth: 11, wrap: pw - (dx - px) - 40 });
    ui.label(dx, dy + 290, `${h.chapter.id}챕터 출현 일정`, { size: 14, color: UI.goldText, depth: 11 });
    ui.label(dx, dy + 315, schedule(h.chapter, sel.kind), { wrap: 574, color: UI.bone, depth: 11 });
    ui.label(dx, dy + 361, breach(h.hp, sel.kind), { color: h.hp <= def.leak ? UI.red : UI.goldText, depth: 11 });
    if (def.flying) {
      ui.label(dx, dy + 391, '대공 병과 보기', { color: UI.dim, depth: 11 });
      const order = codexTowerOrder();
      airUnits(h.chapter, h.deck).forEach((kind, i) => {
        ui.button(g, dx + 96 + i * 80, dy + 382, 76, 30, CLASS_NAME[kind],
          () => h.open('tower', order.indexOf(kind)), { depth: 11 });
      });
    }
    if (def.lore) {
      ui.label(dx, dy + 431, '사연', { size: 14, color: UI.goldText, depth: 11 });
      ui.label(dx, dy + 457, def.lore, { color: UI.dim, depth: 11, wrap: pw - (dx - px) - 40 });
    }
    return;
  }

  // 타워 도감
  const kinds = codexTowerOrder();
  const selIdx = clampSel(h, kinds.length);
  const cols = codexCols('tower', kinds.length);
  const big = cols === 3;
  const cell = big ? 108 : 64;
  const stepX = big ? 118 : 72;
  const stepY = big ? 142 : 86;
  const gx = px + 30;
  const gy = py + 80;
  kinds.forEach((kind, i) => {
    const cx = gx + (i % cols) * stepX;
    const cy = gy + Math.floor(i / cols) * stepY;
    const sel = i === selIdx;
    g.fillStyle(UI.frameDark, 1).fillRect(cx, cy, cell, cell);
    g.fillStyle(sel ? UI.panel2 : UI.inset, 1).fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
    g.fillStyle(GLASS[kind], 0.35).fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
    if (sel) g.lineStyle(2, UI.gold, 1).strokeRect(cx - 1, cy - 1, cell + 2, cell + 2);
    const key = `${style}-${kind}-3`;
    ui.icon(cx + cell / 2, cy + cell - (big ? 8 : 2), key, { scale: h.fitScale(key, cell - (big ? 20 : 4), 3), oy: 1, depth: 11 });
    ui.label(cx + cell / 2, cy + cell + (big ? 6 : 3), CLASS_NAME[kind], { ox: 0.5, color: sel ? UI.goldText : UI.bone, depth: 11, fit: stepX - 4 });
    ui.hit(cx, cy, cell, cell + (big ? 24 : 18), () => h.setSel(i));
  });

  const kind = kinds[selIdx];
  const def = TOWERS[kind];
  const origin = towerOrigin(kind);
  const dx = px + 420;
  const dy = py + 80;
  ui.label(dx, dy, def.name, { size: 22, color: UI.goldText, depth: 11 });
  // 병과 안에서 병사를 한 명씩 넘겨 본다
  const members = classMembers(kind);
  const at = Math.min(h.member, members.length - 1);
  const sd = members[at];
  const turn = (step: number) => () => h.setMember((at + step + members.length) % members.length);
  ui.button(g, dx + 200, dy - 2, 34, 28, '◀', turn(-1), { depth: 11 });
  ui.label(dx + 310, dy + 12, `${sd.name}  ${at + 1} / ${members.length}`, { size: 14, ox: 0.5, oy: 0.5, color: UI.bone, depth: 11, fit: 140 });
  ui.button(g, dx + 386, dy - 2, 34, 28, '▶', turn(1), { depth: 11 });
  ui.label(dx + 432, dy + 6, 'Q · E 병사 넘기기', { color: UI.faint, depth: 11 });
  ui.label(dx, dy + 34, `${origin.chapter}챕터부터 · ${sd.trait}: ${sd.traitDesc}`, { color: UI.goldText, depth: 11, fit: pw - (dx - px) - 40 });
  ui.label(dx, dy + 56, towerBlurb(kind), { color: UI.bone, depth: 11, wrap: pw - (dx - px) - 40 });
  ui.label(dx, dy + 88, `${h.chapter.id}챕터  ·  ${unitStatus(h.chapter, h.deck, kind)}`, { color: UI.goldText, depth: 11 });
  const prices = budget(kind, h.gold);
  // 단계별 그림과 수치
  const top = def.hero ? HERO_LEVEL : MAX_LEVEL;
  const cw = top === 4 ? 140 : 184;
  for (let lv = 1; lv <= top; lv++) {
    const L = towerLevel(kind, lv);
    const isHero = lv >= HERO_LEVEL;
    const bx = dx + (lv - 1) * (cw + 10);
    const by = dy + 118;
    g.fillStyle(isHero ? UI.bronzeLight : UI.frameDark, 1).fillRect(bx, by, cw, 300);
    g.fillStyle(isHero ? 0x4a3a2a : UI.inset, 1).fillRect(bx + 2, by + 2, cw - 4, 296);
    const key = `${style}-s-${sd.id}-${lv}`;
    ui.icon(bx + cw / 2, by + 128, key, { scale: h.fitScale(key, 110, 4), oy: 1, depth: 11 });
    ui.label(bx + cw / 2, by + 140, isHero ? '영웅' : `${lv}단계 ${'★'.repeat(lv)}`, { ox: 0.5, size: 14, color: UI.goldText, depth: 11 });
    const lines = [lv === 1 ? `배치 ${L.cost}G` : isHero ? `각성 ${L.cost}G` : `강화 ${L.cost}G`];
    if (isHero) lines.push(def.hero!.name);
    lines.push(...levelLine(kind, L).split(' · '));
    if (L.cooldown) lines.push(`재사용 ${L.cooldown}초`);
    if (L.minRange) lines.push(`${L.minRange}칸 안은 못 맞힘`);
    const price = prices[lv - 1];
    g.fillStyle(UI.inset, 1).fillRoundedRect(bx, by + 306, cw, 72, 6);
    ui.label(bx + 10, by + 314, `누적 ${price.total}G`, { color: UI.goldText, depth: 11 });
    ui.label(bx + 10, by + 335, price.short ? `${price.short}G 부족` : '비용 충족', { color: price.short ? UI.red : UI.bone, depth: 11 });
    ui.label(bx + 10, by + 356, `판매 환급 ${price.refund}G`, { color: UI.dim, depth: 11 });
    ui.label(bx + 12, by + 162, lines.join('\n'), { color: UI.bone, depth: 11, wrap: cw - 20 });
  }
  ui.label(dx, dy + 510, `신규 배치 기준  ·  보유 ${h.gold}G  ·  해금 및 편성 조건 별도`, { color: UI.dim, depth: 11 });
  ui.label(gx, py + ph - 34, '칸을 누르거나 방향키로 고른다.', { color: UI.faint, depth: 11 });
}
