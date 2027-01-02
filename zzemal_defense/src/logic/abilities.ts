// 병사마다 다른 능력(D-03). 능력을 하나 더하려면 Ability에 모양을 적고 ABILITY_RULES에 규칙을 넣은 뒤,
// config.ts의 병사에 ability 값을 적는다. world.ts는 아래 여섯 때에 규칙을 부르기만 한다.
// 능력에는 확률을 쓰지 않는다("20% 확률" 대신 "세 번째마다"). 무엇이 언제 터질지 플레이어가 미리 알 수 있어야 한다.
import { ENEMIES, soldierById } from '../config';
import type { Enemy, Tower, World } from './world';

export type Ability =
  /** 속사: 같은 적을 이어 쏠 때마다 재사용 시간이 cut만큼 줄고, max번까지 쌓인다. 대상을 바꾸면 처음부터 */
  | { kind: 'rapid'; cut: number; max: number }
  /** 큰 돌: 보스에게 주는 피해 배율 */
  | { kind: 'bossHunter'; damage: number };

export interface AbilityRule<A> {
  /** 쏘기 직전에 한 번. target은 이번에 먼저 노리는 적이다. 세어 둘 값은 t.memo에 적는다. 돌려준 값은 이번 한 방의 피해 배율 */
  fire?(a: A, t: Tower, target: Enemy, w: World): number | void;
  /** 이 병사의 재사용 시간 배율 */
  cooldown?(a: A, t: Tower, w: World): number;
  /** 맞는 적에 따른 피해 배율(방어를 빼기 전). 독 피해에는 걸리지 않는다 */
  damage?(a: A, t: Tower, e: Enemy, w: World): number;
  /** 맞힌 뒤. 독이 깎을 때는 부르지 않는다 */
  hit?(a: A, t: Tower, e: Enemy, w: World): void;
  /** 이 병사가 쓰러뜨린 뒤(독으로 쓰러뜨려도 부른다) */
  kill?(a: A, t: Tower, e: Enemy, w: World): void;
  /** 사거리 안 다른 병사에게 늘 주는 재사용 시간 배율(여럿이 닿으면 가장 작은 값 하나만) */
  auraCooldown?(a: A, t: Tower, w: World): number;
  /** 이 병사가 쓰러질 때. held는 붙잡고 있던 적 */
  fall?(a: A, t: Tower, held: Enemy[], w: World): void;
  /** 발밑에 그릴 쌓인 칸(화면용) */
  pips?(a: A, t: Tower, w: World): { on: number; max: number };
}

/** 지금 이어 쏘고 있는 적에게 쌓인 횟수(그 적이 사라졌으면 0) */
function streak(t: Tower, w: World): number {
  return w.enemies.some((e) => e.id === t.memo.target && e.hp > 0) ? (t.memo.streak ?? 0) : 0;
}

export const ABILITY_RULES: { [K in Ability['kind']]: AbilityRule<Extract<Ability, { kind: K }>> } = {
  rapid: {
    fire(a, t, target) {
      t.memo.streak = t.memo.target === target.id ? Math.min(a.max, (t.memo.streak ?? 0) + 1) : 0;
      t.memo.target = target.id;
    },
    cooldown: (a, t, w) => 1 - a.cut * streak(t, w),
    pips: (a, t, w) => ({ on: streak(t, w), max: a.max }),
  },
  bossHunter: {
    damage: (a, _t, e) => (ENEMIES[e.kind].boss ? a.damage : 1),
    hit(_a, _t, e, w) {
      if (ENEMIES[e.kind].boss) w.events.push({ type: 'skill', x: e.x, y: e.y, text: '큰 돌!' });
    },
  },
};

/** 이 병사의 능력 값과 규칙(능력이 없거나 시험장 병사면 null) */
export function abilityOf(t: Pick<Tower, 'soldier'>): { a: Ability; rule: AbilityRule<Ability> } | null {
  const a = t.soldier ? soldierById(t.soldier).ability : undefined;
  return a ? { a, rule: ABILITY_RULES[a.kind] as AbilityRule<Ability> } : null;
}
