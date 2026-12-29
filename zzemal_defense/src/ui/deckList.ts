// 편성 창의 병사 목록: 병과·추천 필터와 쪽 나누기. Phaser 없이 계산만 한다.
import { CLASS_NAME, rosterFor, type Chapter, type Soldier, type TowerKind } from '../config';
import { recommended } from '../logic/matchup';

export type DeckFilter = 'all' | 'recommend' | TowerKind;

/** 편성 창이 지금 보여 주는 것 */
export interface DeckView {
  filter: DeckFilter;
  page: number;
}

/** 한 쪽에 놓는 칸: 9칸 × 2줄 */
export const DECK_COLS = 9;
export const DECK_PAGE = DECK_COLS * 2;

function classesOf(ch: Chapter): TowerKind[] {
  return [...new Set(rosterFor(ch).map((s) => s.cls))];
}

/** 필터 단추: 전체, 추천(추천할 병과가 있을 때만), 열린 병과 */
export function deckFilters(ch: Chapter): { id: DeckFilter; name: string }[] {
  const kinds = classesOf(ch);
  const out: { id: DeckFilter; name: string }[] = [{ id: 'all', name: '전체' }];
  if (recommended(ch, kinds).length) out.push({ id: 'recommend', name: '★ 추천' });
  return [...out, ...kinds.map((k) => ({ id: k, name: CLASS_NAME[k] }))];
}

/** 필터에 맞는 병사. 추천은 상성이 좋은 병과부터 놓는다 */
export function filterSoldiers(ch: Chapter, filter: DeckFilter): Soldier[] {
  const roster = rosterFor(ch);
  if (filter === 'all') return roster;
  if (filter === 'recommend') return recommended(ch, classesOf(ch)).flatMap((m) => roster.filter((s) => s.cls === m.kind));
  return roster.filter((s) => s.cls === filter);
}

export function deckPages(count: number): number {
  return Math.max(1, Math.ceil(count / DECK_PAGE));
}

/** 쪽 넘기기: 끝에서 처음으로 돌아간다 */
export function turnPage(page: number, step: number, count: number): number {
  const n = deckPages(count);
  return (((page + step) % n) + n) % n;
}
