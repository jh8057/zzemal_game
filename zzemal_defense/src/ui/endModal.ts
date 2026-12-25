// 판이 끝났을 때(이김·짐·끝없이 버티기 끝) 맵 위에 뜨는 결과 창과 별점 그리기.
// GameScene에서 떼어 냈다(타워 창 towerPopup.ts와 같은 방식). 장면 상태는 EndModalHost로 받는다.
import Phaser from 'phaser';
import { CHAPTERS, ENEMIES, MAP_X, TOP } from '../config';
import { challengeLine, challengesLeft, type ChallengeProgress } from '../logic/challenges';
import type { EndlessBest } from '../logic/endless';
import { leakLines, nestNames } from '../logic/leaks';
import { nextStar, starsFor } from '../logic/progress';
import type { World } from '../logic/world';
import type { UiKit } from './kit';
import { MAP_H, MAP_W, UI } from './theme';

export interface EndModalHost {
  world: World;
  chapterIndex: number;
  challenges: ChallengeProgress;
  /** 이번 판에 새로 깬 도전과제 id */
  freshChallenges: string[];
  endlessBest: EndlessBest;
  endlessNewBest: boolean;
  /** 다음 챕터로 가거나 다시 하기 */
  afterEnd: () => void;
  /** 깬 판을 이어서 끝없이 버티기 */
  continueEndless: () => void;
}

/** 돌아보기 줄 간격 */
const ROW_H = 22;

/** 판 돌아보기 줄. 어느 적이 어느 길로 샜는지(배치를 고칠 근거)와, 이긴 판이면 다음 별·도전과제까지 남은 것 */
function recapRows(h: EndModalHost, won: boolean): { text: string; color: string }[] {
  const w = h.world;
  const leaks = leakLines(w.record.leaks, nestNames(w.map.nests, w.map.width, w.map.height)).map((text) => ({ text, color: UI.red }));
  if (!won) return leaks;
  const star = nextStar(w.campHp);
  const c = challengeLine(w.chapter.id, h.challenges, h.freshChallenges);
  const left = challengesLeft(w.chapter.id, h.challenges);
  return [
    ...(star ? [{ text: `별 ${star.stars}개까지 진지 체력 ${star.missing} 모자람`, color: UI.goldText }] : []),
    ...leaks,
    { text: c.text, color: c.fresh ? UI.goldText : UI.dim },
    ...(left.length ? [{ text: `남은 도전과제: ${left.join(' · ')}`, color: UI.dim }] : []),
  ];
}

/** 판이 끝났을 때의 결과 창(이기거나 진 때만 그린다) */
export function drawEndModal(ui: UiKit, g: Phaser.GameObjects.Graphics, h: EndModalHost): void {
  const w = h.world;
  if (w.phase !== 'won' && w.phase !== 'lost') return;
  const next = CHAPTERS[h.chapterIndex + 1];
  g.fillStyle(0x000000, 0.6).fillRect(MAP_X, TOP, MAP_W, MAP_H);
  const won = w.phase === 'won';
  const rows = w.endless ? [] : recapRows(h, won);
  const pw = 600;
  const ph = 294 + Math.max(0, rows.length - 1) * ROW_H;
  const px = MAP_X + MAP_W / 2 - pw / 2;
  const py = TOP + MAP_H / 2 - ph / 2;
  ui.frame(g, px, py, pw, ph, UI.panel, won || w.endless ? UI.bronzeLight : UI.bloodLight);
  if (w.endless) {
    drawEndlessEnd(ui, g, h, px, py, pw, ph);
    return;
  }
  const finalBoss = w.chapter.bosses.find((b) => b.round === w.finalRound);
  ui.label(px + pw / 2, py + 42, won ? `${w.chapter.title} — 승리!` : '진지가 무너졌다', { size: 22, ox: 0.5, oy: 0.5, color: won ? UI.goldText : UI.red, depth: 11 });
  const body = won
    ? `${w.chapter.outro}\n\n${finalBoss ? `${ENEMIES[finalBoss.kind].name}이(가) 물러났다. ` : ''}남은 체력 ${w.campHp}/20${next ? '\n병사들은 다음 싸움터로 행군한다.' : ''}`
    : `${w.round}번째 무리를 막지 못하고 진지가 무너졌다.\n덱과 배치를 바꿔 처음부터 다시 버텨 보자.`;
  if (won) drawStars(g, px + pw / 2, py + 72, starsFor(w.campHp), 9);
  ui.label(px + pw / 2, py + 124, body, { ox: 0.5, oy: 0.5, align: 'center', color: UI.bone, depth: 11, wrap: pw - 60 });
  const mvp = w.topTower();
  const rowsY = py + ph - 76 - Math.max(0, rows.length - 1) * ROW_H;
  if (mvp) ui.label(px + pw / 2, rowsY - 24, `가장 활약한 병사: ${w.unitName(mvp)} — 피해 ${Math.round(mvp.dealt!)}`, { ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
  rows.forEach((r, i) => ui.label(px + pw / 2, rowsY + i * ROW_H, r.text, { ox: 0.5, oy: 0.5, color: r.color, depth: 11 }));
  const label = won && next ? `${next.id}챕터로 (Space)` : '다시 하기 (Space)';
  if (won) {
    // 깬 판은 그대로 이어서 끝없이 버틸 수도 있다
    ui.button(g, px + pw / 2 - 230, py + ph - 56, 220, 36, label, h.afterEnd, { state: 'on', size: 14, depth: 11 });
    ui.button(g, px + pw / 2 + 10, py + ph - 56, 220, 36, '끝없이 버티기 (E)', h.continueEndless, { size: 14, depth: 11 });
  } else ui.button(g, px + pw / 2 - 110, py + ph - 56, 220, 36, label, h.afterEnd, { state: 'danger', size: 14, depth: 11 });
}

/** 끝없이 버티기가 끝났을 때(진 뒤)의 결과 창 */
function drawEndlessEnd(ui: UiKit, g: Phaser.GameObjects.Graphics, h: EndModalHost, px: number, py: number, pw: number, ph: number): void {
  const w = h.world;
  const next = CHAPTERS[h.chapterIndex + 1];
  const best = h.endlessBest[w.chapter.id] ?? 0;
  ui.label(px + pw / 2, py + 42, '끝없는 밤이 끝났다', { size: 22, ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
  const body = `챕터를 깬 뒤 ${w.endlessCleared}무리를 더 막아 냈다.\n총 ${w.finalRound + w.endlessCleared}라운드 · 최고 기록 ${w.finalRound + best}라운드`;
  ui.label(px + pw / 2, py + 110, body, { ox: 0.5, oy: 0.5, align: 'center', color: UI.bone, depth: 11, wrap: pw - 60 });
  if (h.endlessNewBest) ui.label(px + pw / 2, py + 160, '새 기록!', { size: 18, ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
  const mvp = w.topTower();
  if (mvp) ui.label(px + pw / 2, py + ph - 100, `가장 활약한 병사: ${w.unitName(mvp)} — 피해 ${Math.round(mvp.dealt!)}`, { ox: 0.5, oy: 0.5, color: UI.goldText, depth: 11 });
  const label = next ? `${next.id}챕터로 (Space)` : '다시 하기 (Space)';
  ui.button(g, px + pw / 2 - 110, py + ph - 56, 220, 36, label, h.afterEnd, { state: 'on', size: 14, depth: 11 });
}

/** 별점 3칸을 (cx, cy) 가운데에 그린다. 받은 별은 금색, 못 받은 별은 어둡게 */
export function drawStars(g: Phaser.GameObjects.Graphics, cx: number, cy: number, count: number, r: number): void {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * r * 2.4;
    const pts: Phaser.Math.Vector2[] = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 === 0 ? r : r * 0.45;
      pts.push(new Phaser.Math.Vector2(Math.round(x + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr)));
    }
    g.fillStyle(i < count ? UI.gold : UI.inset, 1).fillPoints(pts, true);
  }
}
