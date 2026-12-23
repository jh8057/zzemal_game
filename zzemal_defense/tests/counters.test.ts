import { describe, expect, it } from 'vitest';
import { ARMORED_BONUS, CHAPTERS, COLS, ENEMIES, ROWS, SOLDIERS, TOWERS, roundEvent, type Chapter, type TowerKind } from '../src/config';
import { counterWarnings, hitsFlying } from '../src/logic/counters';
import { World } from '../src/logic/world';

/** 졸병만 나오는 판에 특수 적 하나를 섞은 챕터(사건·보스 없음) */
function chapterWith(kind: 'bat' | 'hedgehog' | null): Chapter {
  const ch = CHAPTERS[9];
  return { ...ch, bosses: [], wave: { ...ch.wave, turtleFrom: 99, squirrelFrom: 99, specials: kind ? [{ kind, from: 1, every: 2 }] : [] } };
}

function setup(ch: Chapter, kinds: TowerKind[], deck?: string[]): World {
  const w = Object.assign(new World(ch, ch.map, deck), { sandbox: !deck });
  w.gold = 1e6;
  for (const k of kinds) place(w, k);
  return w;
}
function place(w: World, k: TowerKind): void {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (w.checkTower(k, { x, y }).ok) return void expect(w.placeTower(k, { x, y }).ok).toBe(true);
  throw new Error(`${k} 자리 없음`);
}
/** 사건이 없는 라운드 */
const calm = (ch: Chapter) => [1, 2, 3, 4, 5, 6, 7].find((r) => !roundEvent(ch, r))!;
/** 그 병과 병사 한 명씩만 든 덱 */
const deckOf = (w: World, kinds: TowerKind[]) => kinds.map((k) => w.deckSoldiers().find((s) => s.cls === k)!.id);

describe('상성 경고', () => {
  it('아무도 세우지 않았으면 알리지 않는다', () => {
    const ch = chapterWith('bat');
    expect(counterWarnings(setup(ch, []), calm(ch))).toEqual([]);
  });

  it('날개 달린 적을 칠 병사가 없으면 알리고, 세우면 사라진다', () => {
    const ch = chapterWith('bat');
    const w = setup(ch, ['oven']);
    const [warn, ...rest] = counterWarnings(w, calm(ch));
    expect(rest).toEqual([]);
    expect(warn).toMatchObject({ kind: 'flying', enemies: ['bat'] });
    place(w, 'arrow');
    expect(counterWarnings(w, calm(ch))).toEqual([]);
  });

  it('덱에 남은 병사 중 도움이 되는 병과만 권하고, 없으면 없다고 한다', () => {
    const ch = chapterWith('bat');
    const all = new World(ch);
    const withArrow = setup(ch, ['oven'], deckOf(all, ['oven', 'arrow']));
    expect(counterWarnings(withArrow, calm(ch))[0].text).toContain('세울 병과: 궁수');
    const without = setup(ch, ['oven'], deckOf(all, ['oven']));
    expect(counterWarnings(without, calm(ch))[0].text).toContain('남은 덱에도 없다');
  });

  it('단단한 적은 한 방이 단단함의 두 배에 못 미치는 병사만 있으면 알린다', () => {
    const ch = chapterWith('hedgehog');
    const armor = ENEMIES.hedgehog.armor!;
    const w = setup(ch, ['frost']);
    expect(w.damageOf(w.towers[0])).toBeLessThan(armor * 2);
    expect(counterWarnings(w, calm(ch))).toMatchObject([{ kind: 'armor', enemies: ['hedgehog'] }]);
    place(w, 'oven');
    expect(counterWarnings(w, calm(ch))).toEqual([]);
    expect(counterWarnings(setup(ch, ['frost', 'poison']), calm(ch))).toEqual([]); // 독은 단단함을 무시한다
  });

  it('사건 갑옷 무리면 원래 단단하지 않은 적도 센다', () => {
    const ch = chapterWith(null);
    const round = Array.from({ length: 30 }, (_, i) => i + 1).find((r) => roundEvent(ch, r) === 'armored')!;
    expect(round).toBeGreaterThan(0);
    const w = setup(ch, ['frost']);
    w.damageOf = () => ARMORED_BONUS * 2 - 1;
    expect(counterWarnings(w, round)).toMatchObject([{ kind: 'armor', enemies: ['mushroom'] }]);
    w.damageOf = () => ARMORED_BONUS * 2;
    expect(counterWarnings(w, round)).toEqual([]);
  });

  it('날개를 맞힐 수 있다고 한 병과만 실제로 날개 달린 적을 다치게 한다', () => {
    const ch = chapterWith('bat');
    for (const k of Object.keys(TOWERS) as TowerKind[]) {
      const w = setup(ch, [], [SOLDIERS.find((s) => s.cls === k)!.id]);
      place(w, k);
      const t = w.towers[0];
      w.startRound();
      w.step(0.05);
      const e = w.enemies[0];
      Object.assign(e, { kind: 'bat', hp: 1e6, maxHp: 1e6 });
      w.enemies = [e];
      for (let i = 0; i < 80; i++) {
        Object.assign(e, { x: t.x + 0.5 + (k === 'catapult' ? 3 : 0.9), y: t.y + 0.5, attacking: 0, heldBy: 0 });
        w.enemies = [e];
        w.step(0.05);
      }
      expect([k, e.hp < 1e6]).toEqual([k, hitsFlying(k)]);
    }
  });
});
