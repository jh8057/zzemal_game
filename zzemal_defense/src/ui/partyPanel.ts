// 왼쪽 기둥: 일행 초상 · 도전과제 · 이번 목표 · 지나간 밤(종 모양 칸).
// GameScene에서 떼어 냈다(아래 막대 bottomBar.ts와 같은 방식). 장면 상태는 PartyPanelHost로 받는다.
import type Phaser from 'phaser';
import { MAP_X, TOP, type TowerKind } from '../config';
import { challengeId, challengeName, challengeState, chapterChallenges, type ChallengeProgress } from '../logic/challenges';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { MAP_BOTTOM, MAP_H, UI } from './theme';

export interface PartyPanelHost {
  world: World;
  /** 저장된 도전과제 달성 기록 */
  challenges: ChallengeProgress;
  towerKey: (kind: TowerKind, level: number) => string;
  /** 뗏목 동료 초상 그림 키 */
  raftKey: string;
  iconScale: number;
}

export function drawPartyPanel(ui: UiKit, g: Phaser.GameObjects.Graphics, h: PartyPanelHost): void {
  const w = h.world;
  ui.frame(g, 0, TOP, MAP_X - 6, MAP_H);
  ui.label(16, TOP + 14, '일행', { size: 14, color: UI.goldText });
  const rows: { name: string; sub: string; icon: string; ok: boolean }[] = [{ name: '나 (견습 종지기)', sub: '아처 타워', icon: h.towerKey('arrow', 1), ok: true }];
  for (const c of w.chapter.companions) {
    const ok = w.has(c.id);
    const icon = 'tower' in c.unlock ? h.towerKey(c.unlock.tower, 1) : h.raftKey;
    rows.push({ name: ok ? c.name : '???', sub: ok ? c.short : `${c.afterRound}라운드 뒤 합류`, icon, ok });
  }
  // 일행이 많으면(최대 8명) 줄 간격을 줄여 '이번 목표' 칸과 겹치지 않게 한다
  const list = chapterChallenges(w.chapter.id);
  const chTop = MAP_BOTTOM - 164 - (list.length ? 30 + list.length * 18 : 0);
  const room = chTop - (TOP + 42);
  const step = Math.min(58, Math.floor(room / rows.length));
  const box = step - 10;
  const iconScale = h.iconScale * Math.min(1, box / 48);
  rows.forEach((r, i) => {
    const y = TOP + 42 + i * step;
    g.fillStyle(UI.frameDark, 1).fillRect(12, y, box - 4, box);
    g.fillStyle(r.ok ? UI.panel2 : UI.inset, 1).fillRect(14, y + 2, box - 8, box - 4);
    const cx = 12 + (box - 4) / 2;
    if (r.ok) ui.icon(cx, y + box - 4, r.icon, { scale: iconScale, ox: 0.5, oy: 1 });
    else ui.icon(cx, y + box / 2, 'icon-lock', { scale: box >= 44 ? 2 : 1.5 });
    const tx = 12 + box + 4;
    ui.label(tx, y + (box >= 44 ? 8 : 3), r.name, { color: r.ok ? UI.bone : UI.faint });
    ui.label(tx, y + (box >= 44 ? 26 : 19), r.sub, { color: r.ok ? UI.dim : UI.faint, wrap: MAP_X - tx - 10 });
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
