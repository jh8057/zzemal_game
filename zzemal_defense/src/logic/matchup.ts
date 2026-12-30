// 챕터 상성: 이번 챕터에 오는 적의 특성을 보고 어느 병과가 잘 듣는지 점수와 이유를 낸다.
// 편성 창의 '추천'과 봇의 덱 후보 추리기가 함께 쓴다. 무작위는 쓰지 않는다.
import { BLOCK, ENEMIES, GROUND_ONLY, TOWERS, type Chapter, type EnemyKind, type TowerKind } from '../config';
import { hitsFlying, piercesArmor } from './counters';

export interface Matchup {
  kind: TowerKind;
  score: number;
  /** 추천하는 이유(화면에 그대로 보여 준다) */
  reasons: string[];
}

/** 추천 필터에 보여 주는 병과 수 */
export const RECOMMEND_CLASSES = 4;

/** 이 챕터의 특별한 적과 보스. 최종 보스를 가장 무겁게 본다 */
function threats(ch: Chapter): [EnemyKind, number][] {
  return [
    ...(ch.wave.specials ?? []).map((s): [EnemyKind, number] => [s.kind, 1]),
    ...ch.bosses.map((b): [EnemyKind, number] => [b.kind, b.round === ch.finalRound ? 3 : 1.5]),
  ];
}

/** 병과 하나의 상성. 적 특성마다 잘 들으면 더하고, 날개 달린 적을 못 맞히면 뺀다 */
export function matchupOf(ch: Chapter, kind: TowerKind): Matchup {
  // 강화를 한 번 한 상태로 본다
  const lv = TOWERS[kind].levels[1];
  const wide = lv.splash > 0 || (lv.chain ?? 0) > 0;
  const reasons = new Set<string>();
  let score = 0;
  const good = (weight: number, reason: string) => {
    score += weight;
    reasons.add(reason);
  };
  for (const [enemy, weight] of threats(ch)) {
    const e = ENEMIES[enemy];
    if (e.flying) {
      if (hitsFlying(kind)) good(weight, '날개 달린 적을 맞힌다');
      else if (GROUND_ONLY.includes(kind)) score -= weight;
    }
    if (e.armor) {
      if (lv.buff) good(weight, '옆 병사가 단단한 적을 뚫게 한다');
      else if (piercesArmor(kind, lv.damage, e.armor)) good(weight, '단단한 적에게 잘 듣는다');
    }
    if (e.burrow && kind === 'vine') good(weight, '땅속에 숨은 적을 찌른다');
    if (wide && (e.split || e.healAura)) good(weight, '뭉친 적을 한꺼번에 친다');
  }
  return { kind, score, reasons: [...reasons] };
}

/** 상성 점수가 높은 병과부터. 점수가 같으면 받은 순서를 지킨다 */
export function rankClasses(ch: Chapter, kinds: TowerKind[]): Matchup[] {
  return kinds.map((k) => matchupOf(ch, k)).sort((a, b) => b.score - a.score);
}

/** 이번 챕터에 추천하는 병과(이유가 있는 것만) */
export function recommended(ch: Chapter, kinds: TowerKind[]): Matchup[] {
  return rankClasses(ch, kinds).filter((m) => m.score > 0).slice(0, RECOMMEND_CLASSES);
}

/** 봇이 덱 후보를 추릴 때 쓰는 쓸모: 상성에 길막·감속·버프처럼 어느 챕터에서나 통하는 힘을 더한다 */
export function deckWorth(ch: Chapter, kind: TowerKind): number {
  const lv = TOWERS[kind].levels[1];
  return matchupOf(ch, kind).score + (BLOCK.hold[kind] > 1 ? 1 : 0) + (lv.slow ? 1 : 0) + (lv.buff ? 1 : 0);
}
