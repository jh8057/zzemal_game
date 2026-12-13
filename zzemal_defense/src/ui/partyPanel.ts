// 왼쪽 기둥: 출전 병사 · 도전과제 · 이번 목표 · 지나간 밤(종 모양 칸).
// GameScene에서 떼어 냈다(아래 막대 bottomBar.ts와 같은 방식). 장면 상태는 PartyPanelHost로 받는다.
import type Phaser from 'phaser';
import { CLASS_NAME, HERO_LEVEL, MAP_X, TOP, TOWERS, type TowerKind } from '../config';
import { challengeId, challengeName, challengeState, chapterChallenges, type ChallengeProgress } from '../logic/challenges';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { MAP_BOTTOM, MAP_H, UI } from './theme';

export interface PartyPanelHost {
  world: World;
  /** 저장된 도전과제 달성 기록 */
  challenges: ChallengeProgress;
  /** 병사 그림 키(soldier가 ''이면 병과 대표) */
  soldierKey: (soldier: string, kind: TowerKind, level: number) => string;
  /** 그림을 box 안에 맞추는 배율 */
  fitScale: (key: string, box: number, max?: number) => number;
  /** 병사 칸을 눌렀을 때(배치 고르기) */
  onPick: (soldierId: string) => void;
}

/** 왼쪽 기둥 맨 위: 출전 병사(덱). 배치했으면 단계, 아니면 대기·비용 (2026-12-13 동료 칸을 대신함) */
export function drawPartyPanel(ui: UiKit, g: Phaser.GameObjects.Graphics, h: PartyPanelHost): void {
  const w = h.world;
  ui.frame(g, 0, TOP, MAP_X - 6, MAP_H);
  ui.label(16, TOP + 14, `출전 병사 ${w.towers.filter((t) => t.soldier).length}/${w.deck.length}`, { size: 14, color: UI.goldText });
  const list = chapterChallenges(w.chapter.id);
  const chTop = MAP_BOTTOM - 164 - (list.length ? 30 + list.length * 18 : 0);
  const room = chTop - (TOP + 42);
  const step = Math.min(52, Math.floor(room / Math.max(1, w.deck.length)));
  const box = step - 8;
  w.deckSoldiers().forEach((sd, i) => {
    const y = TOP + 42 + i * step;
    const t = w.towers.find((x) => x.soldier === sd.id);
    g.fillStyle(t ? UI.panel2 : UI.inset, 1).fillRoundedRect(10, y, box, box, 8);
    g.lineStyle(2, t ? UI.bronzeLight : UI.bronze, 1).strokeRoundedRect(10, y, box, box, 8);
    const key = h.soldierKey(sd.id, sd.cls, t?.level ?? 1);
    ui.icon(10 + box / 2, y + box - 2, key, { scale: h.fitScale(h.soldierKey(sd.id, sd.cls, 1), box + 6, 1), ox: 0.5, oy: 1 });
    const tx = 10 + box + 6;
    ui.label(tx, y + 3, `${sd.name} · ${CLASS_NAME[sd.cls]}`, { color: UI.bone });
    const rest = w.restLeft(sd.id);
    const back = w.resting.find((r) => r.soldier === sd.id);
    // 쓰러져 쉬는 병사: 남은 초, 다 쉬었으면 골드 없이 다시 나설 수 있다
    const st = t
      ? `${t.level >= HERO_LEVEL ? '영웅' : '★'.repeat(t.level)} · 체력 ${Math.ceil(Math.max(0, t.hp))}`
      : rest > 0
        ? `쓰러짐 · ${Math.ceil(rest)}초 휴식`
        : back
          ? '다시 출전 가능(무료)'
          : `대기 · ${TOWERS[sd.cls].levels[0].cost}G`;
    ui.label(tx, y + (box >= 40 ? 21 : 17), st, { color: rest > 0 ? UI.red : t || back ? UI.goldText : UI.dim });
    ui.hit(10, y, MAP_X - 20, box, () => h.onPick(sd.id));
  });

  // 도전과제: 금색 칸은 달성(이번 판 또는 예전), 흐린 줄은 이번 판에서 실패
  if (list.length) {
    const saved = new Set(h.challenges[w.chapter.id] ?? []);
    g.fillStyle(UI.bronze, 1).fillRect(12, chTop - 6, MAP_X - 30, 1);
    ui.label(16, chTop + 2, `도전과제 ${list.filter((c) => saved.has(challengeId(c))).length}/${list.length}`, { size: 14, color: UI.goldText });
    list.forEach((c, i) => {
      const y = chTop + 26 + i * 18;
      // 끝없이 버티기는 이미 깬 판의 연장이라 도전과제 판정을 다시 하지 않는다
      const st = w.endless ? 'open' : challengeState(c, w);
      const got = st === 'done' || saved.has(challengeId(c));
      g.fillStyle(UI.frameDark, 1).fillRect(16, y + 1, 11, 11);
      g.fillStyle(got ? UI.gold : st === 'failed' ? UI.blood : UI.inset, 1).fillRect(18, y + 3, 7, 7);
      const t = ui.label(32, y, challengeName(c), { color: st === 'failed' ? UI.faint : got ? UI.goldText : UI.bone });
      if (st === 'failed') g.fillStyle(UI.bloodLight, 0.8).fillRect(32, y + 7, t.width, 1);
    });
  }

  // 이번 목표 + 지나간 밤(종 모양 칸)
  const gy = MAP_BOTTOM - 150;
  g.fillStyle(UI.bronze, 1).fillRect(12, gy - 10, MAP_X - 30, 1);
  ui.label(16, gy, '이번 목표', { size: 14, color: UI.goldText });
  ui.label(16, gy + 22, w.chapter.goal, { color: UI.bone, wrap: MAP_X - 34 });
  const done = w.phase === 'won' ? w.finalRound : Math.min(w.finalRound, Math.max(0, w.round - (w.phase === 'wave' ? 1 : 0)));
  for (let i = 0; i < w.finalRound; i++) {
    const bx = 16 + i * 18;
    const by = MAP_BOTTOM - 40;
    const boss = w.chapter.bosses.some((b) => b.round === i + 1);
    g.fillStyle(UI.frameDark, 1).fillRect(bx, by, 14, 16);
    g.fillStyle(i < done ? UI.gold : i === done && w.phase === 'wave' ? UI.bloodLight : UI.inset, 1).fillRect(bx + 2, by + 2, 10, 10);
    g.fillRect(bx + 5, by + 12, 4, 3);
    if (boss) g.fillStyle(UI.bloodLight, 1).fillRect(bx + 4, by - 4, 6, 2);
  }
  ui.label(16, MAP_BOTTOM - 20, w.endless ? `끝없이 +${w.endlessCleared}무리` : `${done} / ${w.finalRound} 무리를 막았다`, { color: w.endless ? UI.goldText : UI.dim });

}
