import { afterEach, describe, expect, it } from 'vitest';
import { CHAPTERS, ENEMIES, SOLDIERS, TOWERS, soldierById, type EnemyKind, type Soldier } from '../src/config';
import { ABILITY_RULES, abilityOf, type Ability, type AbilityRule } from '../src/logic/abilities';
import { World, type Enemy, type Tower } from '../src/logic/world';

const CH7 = CHAPTERS[6];
const DT = 1 / 60;

/** 7챕터 첫 길 가운데 옆에 병사를 세우고 전투 상태로 둔다. 적은 멈춰 있다 */
function arena(...ids: string[]) {
  const w = new World(CH7, CH7.map, ids);
  w.gold = 9999;
  const path = w.map.paths[0];
  const mid = path[Math.floor(path.length / 2)];
  const spots = [-2, -1, 0, 1, 2].flatMap((dy) => [-2, -1, 0, 1, 2].map((dx) => ({ x: mid.x + dx, y: mid.y + dy }))).filter((p) => p.x !== mid.x || p.y !== mid.y);
  for (const id of ids) expect(spots.some((p) => w.placeSoldier(id, p).ok)).toBe(true);
  w.phase = 'wave';
  const add = (kind: EnemyKind, hp = 1e6): Enemy => {
    (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy(kind, 0, path.indexOf(mid) + 1);
    const e = w.enemies[w.enemies.length - 1];
    e.hp = e.maxHp = hp;
    e.slowFactor = 0;
    e.slowUntil = Infinity;
    return e;
  };
  return { w, add, run: (sec: number) => { for (let i = 0; i < sec / DT; i++) w.step(DT); } };
}

/** 시험용 병사를 잠깐 명단에 넣는다. 능력 규칙만 적으면 world.ts를 고치지 않아도 끼어든다 */
const undo: (() => void)[] = [];
afterEach(() => undo.splice(0).forEach((f) => f()));
function fakeSoldier(base: string, rule: AbilityRule<Ability>): string {
  const kind = `test${undo.length}`;
  const id = `fake${undo.length}`;
  const rules = ABILITY_RULES as unknown as Record<string, AbilityRule<Ability>>;
  rules[kind] = rule;
  SOLDIERS.push({ ...soldierById(base), id, mod: {}, ability: { kind } as unknown as Ability } as Soldier);
  undo.push(() => {
    delete rules[kind];
    SOLDIERS.splice(SOLDIERS.findIndex((s) => s.id === id), 1);
  });
  return id;
}

describe('도담의 속사', () => {
  const base = TOWERS.arrow.levels[0].cooldown;

  it('같은 적을 이어 쏠수록 재사용 시간이 10%씩, 30%까지 줄어든다', () => {
    const { w, add, run } = arena('dodam');
    add('mushroom');
    const t = w.towers[0];
    const seen: number[] = [];
    for (let k = 0; k < 5; k++) {
      t.cooldown = 0;
      w.step(DT);
      seen.push(+(w.cooldownOf(t) / base).toFixed(2));
    }
    expect(seen).toEqual([1, 0.9, 0.8, 0.7, 0.7]);
    run(1);
    expect(abilityOf(t)!.rule.pips!(abilityOf(t)!.a, t, w)).toEqual({ on: 3, max: 3 });
  });

  it('대상을 바꾸거나 쏘던 적이 사라지면 처음부터 쌓는다', () => {
    const { w, add, run } = arena('dodam');
    const first = add('mushroom');
    run(4);
    const t = w.towers[0];
    expect(w.cooldownOf(t)).toBeCloseTo(base * 0.7);
    w.enemies = w.enemies.filter((e) => e !== first);
    expect(w.cooldownOf(t)).toBeCloseTo(base);
    add('mushroom');
    t.cooldown = 0;
    w.step(DT);
    expect(w.cooldownOf(t)).toBeCloseTo(base);
  });
});

describe('망치의 큰 돌', () => {
  /** 돌 하나가 땅에 떨어질 때까지 돌려 깎인 체력 */
  const stone = (id: string, kind: EnemyKind) => {
    const { w } = arena(id);
    const t = w.towers[0];
    (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy(kind, 0, 1);
    const e = w.enemies[0];
    e.hp = e.maxHp = 1e6;
    (w as unknown as { hit: (e: Enemy, d: number, by: Tower) => void }).hit(e, 100, t);
    return { lost: 1e6 - e.hp, skills: w.events.filter((ev) => ev.type === 'skill').length };
  };

  it('보스에게 40% 더 아프고 다른 적에게는 그대로다', () => {
    expect(stone('mangchi', 'mushroom')).toEqual({ lost: 100, skills: 0 });
    const boss = stone('mangchi', 'giant');
    expect(boss.lost).toBeCloseTo(140);
    expect(boss.skills).toBe(1);
    // 늘어난 피해에서 단단함을 뺀다
    expect(stone('mangchi', 'golem').lost).toBeCloseTo(140 - ENEMIES.golem.armor!);
    expect(stone('dolsoe', 'giant').lost).toBe(100);
  });
});

describe('능력이 끼어드는 때', () => {
  it('쏠 때 센 값으로 세 번째 화살마다 세게 할 수 있다', () => {
    const id = fakeSoldier('rina', {
      fire(_a, t) {
        t.memo.n = (t.memo.n ?? 0) + 1;
        return t.memo.n % 3 === 0 ? 2.5 : 1;
      },
    });
    const { w, add } = arena(id);
    add('mushroom');
    const dmg: number[] = [];
    for (let k = 0; k < 3; k++) {
      w.projectiles = [];
      w.towers[0].cooldown = 0;
      w.step(DT);
      dmg.push(w.projectiles[0].damage);
    }
    expect(dmg[0]).toBe(dmg[1]);
    expect(dmg[2]).toBeCloseTo(dmg[0] * 2.5);
  });

  it('쓰러뜨린 뒤: 그 병사가 쓰러뜨린 적에게만 한 번 부른다', () => {
    const killed: string[] = [];
    const id = fakeSoldier('rina', { kill: (_a, _t, e) => void killed.push(e.kind) });
    const { w, add, run } = arena(id);
    const mine = add('mushroom', 1);
    run(1);
    expect(mine.hp).toBeLessThanOrEqual(0);
    expect(killed).toEqual(['mushroom']);
    add('squirrel').hp = 0; // 병사가 쓰러뜨리지 않은 적
    w.step(DT);
    expect(killed).toEqual(['mushroom']);
  });

  it('곁의 병사에게: 사거리 안 다른 병사의 재사용 시간만 줄이고, 여럿이어도 큰 것 하나만', () => {
    const a = fakeSoldier('dunggi', { auraCooldown: () => 0.8 });
    const b = fakeSoldier('dunggi', { auraCooldown: () => 0.9 });
    const { w } = arena(a, b, 'rina');
    const [ta, tb, rina] = w.towers;
    const base = TOWERS.arrow.levels[0].cooldown;
    Object.assign(rina, { x: ta.x + 1, y: ta.y });
    Object.assign(tb, { x: ta.x + 2, y: ta.y });
    expect(w.cooldownOf(rina)).toBeCloseTo(base * 0.8);
    rina.x = ta.x + 9;
    expect(w.cooldownOf(rina)).toBeCloseTo(base);
  });

  it('쓰러질 때: 붙잡고 있던 적을 넘겨준다', () => {
    let held: Enemy[] = [];
    const id = fakeSoldier('danbi', { fall: (_a, _t, h) => void (held = h) });
    const { w, add } = arena(id);
    const e = add('mushroom');
    const other = add('mushroom');
    e.heldBy = w.towers[0].id;
    other.heldBy = 0;
    (w as unknown as { fall: (t: Tower) => void }).fall(w.towers[0]);
    expect(held).toEqual([e]);
    expect(e.heldBy).toBe(0);
  });

  it('설명에 적힌 숫자가 실제 값과 같다', () => {
    const d = soldierById('dodam');
    const m = soldierById('mangchi');
    if (d.ability?.kind !== 'rapid' || m.ability?.kind !== 'bossHunter') throw new Error('능력이 바뀌었다');
    expect(d.traitDesc).toContain(`−${Math.round(d.ability.cut * 100)}%`);
    expect(d.traitDesc).toContain(`최대 −${Math.round(d.ability.cut * d.ability.max * 100)}%`);
    expect(m.traitDesc).toContain(`+${Math.round((m.ability.damage - 1) * 100)}%`);
  });
});
