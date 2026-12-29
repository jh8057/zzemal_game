// 상성 경고: 이번(다음) 라운드에 오는 적을 지금 세운 병사로 제대로 칠 수 있는지 미리 알려 준다.
// 규칙은 바꾸지 않는다. 날개(아무도 못 맞힘)와 단단함(한 방이 약해 절반 넘게 막힘)만 본다.
import { ARMORED_BONUS, CLASS_NAME, ENEMIES, GROUND_ONLY, TOWERS, roundEvent, type EnemyKind, type TowerKind } from '../config';
import { buildWave } from './waves';
import type { World } from './world';

export interface CounterWarning {
  kind: 'flying' | 'armor';
  /** 막기 어려운 적(오른쪽 적 목록에 표시한다) */
  enemies: EnemyKind[];
  text: string;
}

/** 날개 달린 적을 맞힐 수 있는 병과인지 */
export function hitsFlying(kind: TowerKind): boolean {
  return kind !== 'drum' && !GROUND_ONLY.includes(kind);
}

/** 한 방 피해가 단단함에 절반 넘게 막히지 않는지(독은 단단함을 무시한다) */
export function piercesArmor(kind: TowerKind, damage: number, armor: number): boolean {
  return kind === 'poison' || damage >= armor * 2;
}

/** round 라운드에 오는 적 가운데 지금 세운 병사로 막기 어려운 것. 아직 아무도 세우지 않았으면 알리지 않는다 */
export function counterWarnings(w: World, round: number): CounterWarning[] {
  if (!w.towers.length || round < 1) return [];
  const kinds = [...new Set(buildWave(w.chapter, round, w.map.nests.length).map((s) => s.kind))];
  const out: CounterWarning[] = [];

  const flying = kinds.filter((k) => ENEMIES[k].flying);
  if (flying.length && !w.towers.some((t) => hitsFlying(t.kind)))
    out.push({ kind: 'flying', enemies: flying, text: `날개 달린 적을 칠 병사가 없다.\n${advice(w, hitsFlying)}` });

  const plus = roundEvent(w.chapter, round) === 'armored' ? ARMORED_BONUS : 0;
  const armorOf = (k: EnemyKind) => (ENEMIES[k].armor ?? 0) + (ENEMIES[k].boss ? 0 : plus);
  const tough = kinds.filter((k) => armorOf(k) > 0 && !w.towers.some((t) => piercesArmor(t.kind, w.damageOf(t), armorOf(k))));
  if (tough.length) {
    const most = Math.max(...tough.map(armorOf));
    const can = (c: TowerKind) => piercesArmor(c, TOWERS[c].levels[0].damage, most);
    out.push({ kind: 'armor', enemies: tough, text: `단단한 적에게 피해가 절반도 안 들어간다.\n${advice(w, can)}` });
  }
  return out;
}

/** 덱에서 아직 세우지 않은 병사 중 도움이 되는 병과를 알려 준다(칸이 좁아 둘까지) */
function advice(w: World, can: (c: TowerKind) => boolean): string {
  const classes = [...new Set(w.deckSoldiers().filter((s) => !w.deployed(s.id) && can(s.cls)).map((s) => CLASS_NAME[s.cls]))];
  return classes.length ? `세울 병과: ${classes.slice(0, 2).join(', ')}${classes.length > 2 ? ' 등' : ''}` : '남은 덱에도 없다.';
}
