// 메뉴 창(계속하기·처음부터·도감 단추와 작전 지도) 그리기.
// GameScene에서 떼어 냈다(도감 창 codex.ts와 같은 방식). 장면 상태는 MenuHost로 받는다.
// 도감이 열려 있으면 이 창 대신 도감 창(codex.ts)을 그린다.
import type Phaser from 'phaser';
import { CHAPTERS, HEIGHT, WIDTH } from '../config';
import { WAR_SPOTS } from '../art/warMap';
import { chapterChallenges, type ChallengeProgress } from '../logic/challenges';
import type { Progress } from '../logic/progress';
import { drawStars } from './endModal';
import type { UiKit } from './kit';
import { UI } from './theme';

/** 작전 지도 그림 크기(그림은 장면이 'war-map' 텍스처로 만들어 둔다) */
export const WAR_MAP_W = 940;
export const WAR_MAP_H = 430;

export interface MenuHost {
  /** 지금 싸우는 챕터 번호 */
  chapterIndex: number;
  /** 챕터별 별점 */
  progress: Progress;
  /** 챕터별 깬 도전과제 */
  challenges: ChallengeProgress;
  /** 메뉴 닫기 */
  close: () => void;
  /** 그 챕터를 처음부터 시작 */
  newGame: (index: number) => void;
  /** 도감 열기 */
  openCodex: (tab: 'enemy' | 'tower') => void;
}

/** 메뉴 창. g는 창 바탕, top은 지도 위 이름표 바탕처럼 그림 위에 얹는 층 */
export function drawMenu(ui: UiKit, g: Phaser.GameObjects.Graphics, top: Phaser.GameObjects.Graphics, h: MenuHost): void {
  const pw = WAR_MAP_W + 60;
  const ph = WAR_MAP_H + 200;
  const px = WIDTH / 2 - pw / 2;
  const py = HEIGHT / 2 - ph / 2;
  ui.frame(g, px, py, pw, ph, UI.panel, UI.bronzeLight);
  ui.label(px + 30, py + 24, '메뉴', { size: 22, color: UI.goldText, depth: 11 });
  const bw = 170;
  const bx0 = px + pw - 30 - bw * 4 - 30;
  ui.button(g, bx0, py + 22, bw, 34, '계속하기', () => h.close(), { state: 'on', size: 14, depth: 11 });
  ui.button(g, bx0 + bw + 10, py + 22, bw, 34, '이 챕터 처음부터', () => h.newGame(h.chapterIndex), { state: 'danger', size: 14, depth: 11 });
  ui.button(g, bx0 + (bw + 10) * 2, py + 22, bw, 34, '몬스터 도감', () => h.openCodex('enemy'), { size: 14, depth: 11 });
  ui.button(g, bx0 + (bw + 10) * 3, py + 22, bw, 34, '병사 도감', () => h.openCodex('tower'), { size: 14, depth: 11 });
  // 작전 지도: 챕터마다 그 땅의 최종 보스가 새겨진 말. 누르면 그 챕터로 출전
  ui.label(px + 30, py + 78, '작전 지도 — 출전할 챕터를 고르세요', { size: 14, color: UI.goldText, depth: 11 });
  const mx = px + 30;
  const my = py + 104;
  ui.icon(mx, my, 'war-map', { scale: 1, ox: 0, oy: 0, depth: 10.5 });
  CHAPTERS.forEach((ch, i) => {
    const [fx, fy] = WAR_SPOTS[i];
    const x = mx + fx * WAR_MAP_W;
    const y = my + fy * WAR_MAP_H;
    const stars = h.progress[ch.id] ?? 0;
    const state = i === h.chapterIndex ? 'now' : stars > 0 ? 'won' : 'foe';
    const sz = i === h.chapterIndex ? 84 : 70;
    ui.icon(x, y, `war-${ch.id}-${state}`, { scale: sz / 96, depth: 11 });
    const name = ch.title.split('·').pop()!.trim();
    const t = ui.label(x, y + sz * 0.42, `${ch.id}. ${name}`, { ox: 0.5, color: '#3a2614', depth: 11 });
    top.fillStyle(0xf3e6c8, 0.85).fillRoundedRect(x - t.width / 2 - 5, y + sz * 0.42 - 2, t.width + 10, t.height + 3, 5);
    drawStars(top, x, y + sz * 0.42 + 24, stars, 5);
    // 도전과제 달성 수(작은 칸)
    const total = chapterChallenges(ch.id).length;
    const got = (h.challenges[ch.id] ?? []).length;
    for (let k = 0; k < total; k++) top.fillStyle(k < got ? 0x5fa83a : 0x8a7454, 1).fillRect(x - (total * 8) / 2 + k * 8 + 1, y + sz * 0.42 + 32, 6, 3);
    ui.hit(x - sz / 2, y - sz / 2, sz, sz, () => h.newGame(i));
  });
  ui.label(px + pw / 2, py + ph - 26, '빨강 테: 아직 그림자 군단의 땅 · 파랑 테: 되찾은 땅 · 금색 테: 지금 싸우는 곳.  다시 시작하거나 챕터를 바꾸면 지금 진행은 사라집니다.', { ox: 0.5, oy: 0.5, color: UI.faint, depth: 11 });
}
