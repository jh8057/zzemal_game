// 선택한 타워 옆에 뜨는 작은 창: 능력치 + 강화·철수·노림 버튼.
// GameScene에서 떼어 냈다(오른쪽 기둥 enemyPanel.ts와 같은 방식). 장면 상태는 TowerPopupHost로 받는다.
// 창에 쓸 글 줄(towerPopupLines)은 그리기와 따로 두어 테스트할 수 있게 했다.
import type Phaser from 'phaser';
import {
  AIMED,
  AIM_NAMES,
  CRYSTAL_DAMAGE_BONUS,
  HERO_LEVEL,
  HILL_RANGE_BONUS,
  MAP_X,
  MAX_LEVEL,
  PEDESTAL_DAMAGE_BONUS,
  PEDESTAL_RANGE_BONUS,
  SELL_RATE,
  TILE,
  TOP,
  soldierById,
  soldierMaxHp,
  towerLevel,
} from '../config';
import type { Tower, World } from '../logic/world';
import { levelLine } from './infoText';
import type { UiKit } from './kit';
import { MAP_BOTTOM, RIGHT_X, UI } from './theme';

export interface TowerPopupHost {
  world: World;
  /** 고른 타워 id(없으면 null) */
  selectedTower: number | null;
  /** 메뉴가 열려 있으면 창을 그리지 않는다 */
  menuOpen: boolean;
  upgrade: () => void;
  sell: () => void;
  cycleAim: () => void;
}

const UNDER_ATTACK = '맞는 중:';

/** 타워 창에 쓸 글 줄. 강화할 수 있으면 마지막 줄이 '다음 단계' 설명이다 */
export function towerPopupLines(w: World, sel: Tower): string[] {
  const s = w.stats(sel);
  const cost = w.upgradeCost(sel);
  const lines: string[] = [];
  if (sel.kind === 'drum') {
    lines.push(`옆 병사 피해 +${Math.round(s.buff! * 100)}% · 사거리 ${w.towerRange(sel).toFixed(1)}`);
  } else if (sel.kind === 'poison') {
    const buff = w.buffOf(sel);
    lines.push(`독 초당 ${w.poisonOf(sel)}${buff ? ` (북 +${Math.round(buff * 100)}%)` : ''} · 사거리 ${w.towerRange(sel).toFixed(1)}`);
    lines.push(`재사용 ${+w.cooldownOf(sel).toFixed(2)}초 · 독 ${s.dotTime}초 · 방어 무시`);
  } else {
    const buff = w.buffOf(sel);
    lines.push(`피해 ${w.damageOf(sel)}${buff ? ` (북 +${Math.round(buff * 100)}%)` : ''} · 사거리 ${w.towerRange(sel).toFixed(1)}`);
    const extra = [s.chain ? `${s.chain}번 튐` : '', s.shots ? `화살 ${s.shots}대` : '', s.slow ? `감속 ${Math.round((1 - s.slow) * 100)}%` : '', s.splash ? `폭발 ${s.splash}` : '', s.minRange ? `${s.minRange}칸 안 못 맞힘` : '', w.nearSpring(sel) ? '샘' : '']
      .filter(Boolean)
      .join(' · ');
    lines.push(`재사용 ${+w.cooldownOf(sel).toFixed(2)}초${extra ? ` · ${extra}` : ''}`);
    const guard = w.guardOf(sel);
    if (guard || s.cover) lines.push([guard ? `받는 피해 −${Math.round(guard * 100)}%` : '', s.cover ? `옆 병사 −${Math.round(s.cover * 100)}%` : ''].filter(Boolean).join(' · '));
  }
  const ground = w.terrainAt(sel);
  const shaped = w.usesShape(sel.kind);
  if (shaped) lines.push('범위: 둘레 칸');
  if (ground === 'hill') lines.push(shaped ? '언덕: 범위 한 칸 더' : `언덕: 사거리 +${HILL_RANGE_BONUS}`);
  if (ground === 'crystal') lines.push(`수정 밭: 피해 +${Math.round(CRYSTAL_DAMAGE_BONUS * 100)}%`);
  if (ground === 'pedestal') lines.push(`받침돌: 사거리 +${PEDESTAL_RANGE_BONUS}, 피해 +${Math.round(PEDESTAL_DAMAGE_BONUS * 100)}%`);
  if (sel.kind !== 'drum') lines.push(`이번 판 준 피해 ${Math.round(sel.dealt ?? 0)}`);
  // 길막: 남은 체력, 붙잡은 적 수, 지금 피해로 버틸 시간. 안 맞을 때도 한 줄을 두어 아래 버튼이 움직이지 않게 한다
  const hit = w.damageTaken(sel);
  lines.unshift(hit > 0 ? `${UNDER_ATTACK} 초당 −${Math.round(hit)} · 약 ${Math.ceil(Math.max(0, sel.hp) / hit)}초 버팀` : '공격받지 않음');
  const more = cost === null ? 0 : soldierMaxHp(sel.kind, sel.level + 1) - sel.maxHp;
  lines.unshift(`체력 ${Math.ceil(Math.max(0, sel.hp))}/${sel.maxHp}${more > 0 ? ` (강화 +${more})` : ''}`, `붙잡은 적 ${w.heldCount(sel)}/${w.holdCap(sel)}`);
  const hero = w.nextIsHero(sel);
  if (sel.soldier) {
    const sd = soldierById(sel.soldier);
    lines.unshift(`특성 ${sd.trait}: ${sd.traitDesc}`);
  }
  if (hero) lines.push(`영웅 각성 가능: ${w.heroLimit() - w.heroCount()}명 남음 (이 챕터 ${w.heroLimit()}명)`);
  if (cost !== null) {
    const n = towerLevel(sel.kind, sel.level + 1);
    lines.push(`${hero ? '영웅 각성' : '다음 단계'}: ${levelLine(sel.kind, n)}`);
  }

  // 칸 모양 범위 타워: 사거리 숫자 대신 범위 칸 수
  if (shaped) {
    const cur = w.shapeOfTower(sel)?.length ?? 0;
    const nxt = cost !== null ? (w.shapeOfTower({ ...sel, level: sel.level + 1 })?.length ?? 0) : 0;
    let first = true;
    for (let i = 0; i < lines.length; i++) {
      if (!/사거리 [+\d.]+/.test(lines[i])) continue;
      lines[i] = lines[i].replace(/사거리 [+\d.]+/, first ? `범위 ${cur}칸` : `범위 ${nxt}칸`);
      first = false;
    }
  }
  return lines;
}

/** 선택한 타워 옆에 뜨는 작은 창 그리기 */
export function drawTowerPopup(ui: UiKit, g: Phaser.GameObjects.Graphics, h: TowerPopupHost): void {
  const w = h.world;
  const sel = w.towers.find((x) => x.id === h.selectedTower);
  if (!sel || h.menuOpen) return;
  const cost = w.upgradeCost(sel);
  const hero = w.nextIsHero(sel);
  const lines = towerPopupLines(w, sel);
  const aimed = AIMED.includes(sel.kind);
  const pw = 230;
  // 긴 능력 설명은 여러 줄로 접힌다. 접힌 줄 수를 먼저 재고 창 높이와 자리를 정한다
  const texts = lines.map((l, i) => ui.label(0, 0, l, { color: l.startsWith(UNDER_ATTACK) ? UI.red : i === lines.length - 1 && cost !== null ? UI.dim : UI.bone, wrap: pw - 28 }));
  const rows = texts.map((t) => t.getWrappedText().length);
  const ph = 64 + rows.reduce((a, b) => a + b, 0) * 16 + 40 + (aimed ? 34 : 0);
  const tx = MAP_X + sel.x * TILE + TILE / 2;
  const ty = TOP + sel.y * TILE;
  let px = tx + 34;
  if (px + pw > RIGHT_X - 4) px = tx - 34 - pw;
  const py = Math.max(TOP + 6, Math.min(MAP_BOTTOM - ph - 6, ty - 20));
  ui.frame(g, px, py, pw, ph, UI.panel);
  ui.label(px + 14, py + 12, w.unitName(sel), { size: 14, color: UI.goldText });
  ui.label(px + pw - 14, py + 13, sel.level >= HERO_LEVEL ? '영웅' : '★'.repeat(sel.level) + '☆'.repeat(MAX_LEVEL - sel.level), { ox: 1, color: UI.goldText });
  let row = 0;
  texts.forEach((t, i) => {
    t.setPosition(Math.round(px + 14), Math.round(py + 38 + row * 16));
    row += rows[i];
  });
  // 창을 누를 때 아래 맵이 눌리지 않게 막는다(버튼보다 먼저 넣어 버튼이 위에 오게)
  ui.hit(px, py, pw, ph, () => {});
  const by = py + ph - 40;
  const half = (pw - 34) / 2;
  if (aimed) ui.button(g, px + 12, by - 34, pw - 24, 28, `노림: ${AIM_NAMES[sel.aim ?? 'first']} (T로 바꾸기)`, h.cycleAim);
  const heroFull = hero && w.heroCount() >= w.heroLimit();
  ui.button(g, px + 12, by, half, 28, cost === null ? '최고 단계' : heroFull ? '영웅 자리 없음' : hero ? `영웅 각성 ${cost}G` : `강화 ${cost}G`, h.upgrade, {
    state: cost === null || heroFull || w.gold < cost ? 'off' : 'on',
  });
  ui.button(g, px + 22 + half, by, half, 28, `철수 +${Math.floor(sel.invested * SELL_RATE)}G`, h.sell);
}
