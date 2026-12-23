// 오른쪽 기둥: 다음(또는 지금) 라운드의 적 목록·사건, 아래에 칸·카드·적 설명.
// GameScene에서 떼어 냈다(아래 막대 bottomBar.ts와 같은 방식). 장면 상태는 EnemyPanelHost로 받는다.
import type Phaser from 'phaser';
import { ENEMIES, ROUND_EVENTS, TOP, TOWERS, WIDTH, enemyTraits, roundEvent, soldierById, soldierTitle, type EnemyKind } from '../config';
import { counterWarnings } from '../logic/counters';
import type { Point } from '../logic/grid';
import { buildWave } from '../logic/waves';
import type { World } from '../logic/world';
import type { CardRect } from './bottomBar';
import { enemyCounterInfo, terrainInfo, towerBlurb } from './infoText';
import type { UiKit } from './kit';
import { MAP_H, RIGHT_X, UI } from './theme';

export interface EnemyPanelHost {
  world: World;
  /** 마우스 위치(화면 좌표) */
  pointer: { x: number; y: number };
  /** 마우스가 올라간 맵 칸(없으면 null) */
  hover: Point | null;
  /** 아래 막대 병사 카드 자리(마우스를 올리면 설명을 보여 준다) */
  cardRects: CardRect[];
  enemyKey: (kind: EnemyKind, frame: number) => string;
  hasTexture: (key: string) => boolean;
  fitScale: (key: string, box: number, max?: number) => number;
}

/** 오른쪽 기둥 그리기 */
export function drawEnemyPanel(ui: UiKit, g: Phaser.GameObjects.Graphics, h: EnemyPanelHost): void {
  const w = h.world;
  const x0 = RIGHT_X + 6;
  const cw = WIDTH - x0;
  ui.frame(g, x0, TOP, cw, MAP_H);
  const fighting = w.phase === 'wave';
  const r = fighting ? w.round : w.endless ? w.round + 1 : Math.min(w.round + 1, w.finalRound);
  ui.label(x0 + 14, TOP + 14, fighting ? `${r}라운드 전투 중` : `다음: ${r}라운드`, { size: 14, color: UI.goldText });
  if (fighting) ui.label(x0 + 14, TOP + 36, `남은 적 ${w.enemies.length}`, { color: UI.red });

  const wave = buildWave(w.chapter, r, w.map.nests.length);
  const counts = new Map<EnemyKind, number>();
  for (const s of wave) counts.set(s.kind, (counts.get(s.kind) ?? 0) + 1);
  let y = TOP + 62;
  // 이번(다음) 라운드 사건
  const ev = roundEvent(w.chapter, r);
  if (ev) {
    const box = ui.label(x0 + 14, y + 22, ROUND_EVENTS[ev].desc, { color: UI.dim, wrap: cw - 30 });
    const boxH = 30 + box.height;
    g.fillStyle(UI.blood, 0.35).fillRect(x0 + 10, y - 4, cw - 22, boxH);
    g.fillStyle(UI.bloodLight, 1).fillRect(x0 + 10, y - 4, 3, boxH);
    ui.label(x0 + 18, y, `사건: ${ROUND_EVENTS[ev].name}`, { size: 14, color: UI.red });
    box.setPosition(x0 + 18, y + 22);
    y += boxH + 8;
  }
  // 지금 세운 병사로 막기 어려운 적은 목록에 붉은 테두리로 표시한다
  const warnings = counterWarnings(w, r);
  const rows: { kind: EnemyKind; y: number }[] = [];
  for (const [kind, n] of counts) {
    rows.push({ kind, y });
    const def = ENEMIES[kind];
    // 그림자 군단은 어두워서 밝은 칸 위에 보인다(보스는 붉은 칸)
    g.fillStyle(UI.frameDark, 1).fillRoundedRect(x0 + 12, y, 30, 30, 6);
    g.fillStyle(def.boss ? 0xc08a70 : 0xcfc0a0, 1).fillRoundedRect(x0 + 13, y + 1, 28, 28, 5);
    const ek = h.enemyKey(kind, 0);
    if (h.hasTexture(ek)) ui.icon(x0 + 27, y + 15, ek, { scale: h.fitScale(ek, 30, 1) });
    else ui.icon(x0 + 27, y + 15, 'icon-skull', { scale: 0.85, tint: def.boss ? 0xff8a7a : 0xcfc4ad });
    if (warnings.some((q) => q.enemies.includes(kind))) g.lineStyle(2, UI.bloodLight, 1).strokeRoundedRect(x0 + 12, y, 30, 30, 6);
    ui.label(x0 + 48, y + 2, def.name, { color: def.boss ? UI.red : UI.bone, wrap: cw - 64 });
    const traits = enemyTraits(def);
    ui.label(x0 + 48, y + 17, [def.boss ? '보스' : `× ${n}`, ...traits].join(' · '), { color: def.boss ? UI.red : traits.length ? UI.goldText : UI.dim });
    y += 38;
  }

  // 칸 정보 / 카드 설명
  const infoY = TOP + MAP_H - 150;
  g.fillStyle(UI.bronze, 1).fillRect(x0 + 12, infoY - 10, cw - 24, 1);
  const card = h.cardRects.find((c) => h.pointer.x >= c.x && h.pointer.x <= c.x + c.w && h.pointer.y >= c.y && h.pointer.y <= c.y + c.h);
  let title = '지형';
  let body = '맵의 칸에 마우스를 올리면 지형 효과가 보입니다.';
  if (card) {
    const sd = soldierById(card.soldier);
    const s = TOWERS[sd.cls].levels[0];
    title = soldierTitle(sd);
    body = `특성 ${sd.trait}: ${sd.traitDesc}\n` + towerBlurb(sd.cls) + `\n피해 ${s.damage || '-'} · 사거리 ${s.range}`;
  } else if (h.pointer.x >= x0 && rows.some((r) => h.pointer.y >= r.y && h.pointer.y < r.y + 34)) {
    // 적 목록에 마우스를 올리면 특성과 상성(어떤 타워가 잘 듣는지)
    const kind = rows.find((r) => h.pointer.y >= r.y && h.pointer.y < r.y + 34)!.kind;
    title = ENEMIES[kind].name;
    body = enemyCounterInfo(kind);
  } else if (h.hover) body = terrainInfo(w, h.hover);
  else if (warnings.length) {
    title = fighting ? '이번 라운드 주의' : '다음 라운드 주의';
    body = warnings.map((q) => q.text).join('\n');
  }
  ui.label(x0 + 14, infoY, title, { size: 14, color: UI.goldText });
  ui.label(x0 + 14, infoY + 22, body, { color: UI.dim, wrap: cw - 30 });
}
