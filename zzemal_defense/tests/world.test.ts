import { describe, expect, it } from 'vitest';
import { NEXT_ROUND, CLEAN_STREAK, ARROW_RAIN, FROST_BREATH, BRIDGE_SLOW, HERO_LEVEL, WET_FROST_MUL, roundEvent, CHAPTERS, COLS, CRYSTAL_DAMAGE_BONUS, ENEMIES, HILL_RANGE_BONUS, ROWS, TOWERS, enemyTraits, rosterFor } from '../src/config';
import { key, parseMap } from '../src/logic/grid';
import { buildWave, normalCount } from '../src/logic/waves';
import { World } from '../src/logic/world';

/** 시험장 모드 World: 덱·'병사마다 한 명' 제한 없이 병과만으로 세운다(규칙 단위 테스트용) */
const W = (...a: ConstructorParameters<typeof World>): World => Object.assign(new World(...a), { sandbox: true });
import { loadProgress, nextStar, recordClear, starsFor } from '../src/logic/progress';
import { enemyCounterInfo, levelLine, terrainInfo, towerBlurb } from '../src/ui/infoText';

const [CH1_REAL, CH2, CH3, CH4, CH5] = CHAPTERS;
// 일반 규칙 테스트용 1챕터: 칸 모양 범위(23차 시험)를 끈 원형 사거리 방식
const CH1 = { ...CH1_REAL, shapes: undefined };

function runWave(w: World, maxSeconds = 900): void {
  let t = 0;
  while (w.phase === 'wave' && t < maxSeconds) {
    w.step(1 / 30);
    t += 1 / 30;
  }
}

describe('맵과 데이터', () => {
  it('모든 챕터 맵이 규격에 맞고, 길은 칸끼리 이어진다', () => {
    for (const ch of CHAPTERS) {
      const m = parseMap(ch.map);
      expect(m.width).toBe(COLS);
      expect(m.height).toBe(ROWS);
      for (const path of m.paths)
        for (let i = 1; i < path.length; i++) expect(Math.abs(path[i - 1].x - path[i].x) + Math.abs(path[i - 1].y - path[i].y)).toBe(1);
    }
  });

  it('1챕터: 넓은 입구 하나, 강 위에 다리가 둘이고, 가운데에 두 다리를 내려다보는 언덕이 있다', () => {
    const m = parseMap(CH1.map);
    expect(m.camp).toEqual({ x: 0, y: 8 });
    expect(m.camps).toHaveLength(4);
    expect(m.nests).toEqual([{ x: 19, y: 2 }]);
    expect(m.gates[0]).toHaveLength(4);
    expect(m.paths[0][0]).toEqual({ x: 18, y: 2 });
    const last = m.paths[0][m.paths[0].length - 1];
    expect(m.camps.some((c) => Math.abs(c.x - last.x) + Math.abs(c.y - last.y) === 1)).toBe(true);
    for (const y of [3, 4, 7, 8]) expect(m.terrain[y][9]).toBe('water'); // 다리 두 곳
    expect(m.pathTiles.some((p) => p.x === 9 && p.y === 3)).toBe(true);
    expect(m.pathTiles.some((p) => p.x === 9 && p.y === 7)).toBe(true);
    for (const y of [1, 2, 5, 6, 9, 10]) expect(m.pathTiles.some((p) => p.x === 9 && p.y === y)).toBe(false);
    expect(m.terrain[5][7]).toBe('hill');
  });

  it('2챕터: 둥지 둘의 길이 가운데서 합쳐지고, 늪길이 있다', () => {
    const m = parseMap(CH2.map);
    expect(m.nests).toEqual([{ x: 4, y: 0 }, { x: 0, y: 2 }]);
    const a = new Set(m.paths[0].map(key));
    const shared = m.paths[1].filter((p) => a.has(key(p)));
    expect(shared.length).toBeGreaterThan(10);
    expect(m.terrain[5][2]).toBe('swamp');
    expect(shared.some((p) => m.terrain[p.y][p.x] === 'swamp')).toBe(true);
  });

  it('27차: 흙길(옛길)은 그림일 뿐이라 이어지지 않거나 남는 칸이 있어도 된다', () => {
    expect(() => parseMap(['C==S', '.=..'])).not.toThrow();
    expect(() => parseMap(['C..S'])).not.toThrow();
  });

  it('1챕터는 병과 2개, 2챕터는 방패병과 함께 4개, 3챕터는 5개가 열린다', () => {
    expect(W(CH1).chapterTowers()).toEqual(['arrow', 'frost']);
    expect(W(CH2).chapterTowers()).toEqual(['arrow', 'frost', 'oven', 'shield']);
    expect(W(CH3).chapterTowers()).toEqual(['arrow', 'frost', 'oven', 'drum', 'shield']);
    expect(W(CH4).chapterTowers()).toEqual(['arrow', 'frost', 'oven', 'drum', 'vine', 'shield']);
    expect(W(CH5).chapterTowers()).toEqual(['arrow', 'frost', 'oven', 'drum', 'vine', 'catapult', 'shield']);
  });

  it('챕터는 10개이고, 고를 수 있는 병과는 7챕터까지 늘어 9개가 된다', () => {
    expect(CHAPTERS).toHaveLength(10);
    CHAPTERS.forEach((ch, i) => expect(new Set(rosterFor(ch).map((s) => s.cls)).size).toBe(i === 0 ? 2 : Math.min(i + 3, 9)));
  });

  it('6~10챕터는 각각 새 특별한 적이 나온다', () => {
    const specials = CHAPTERS.slice(5).map((ch) => ch.wave.specials?.map((s) => s.kind) ?? []);
    expect(specials[0]).toContain('hedgehog');
    expect(specials[1]).toContain('jelly');
    expect(specials[2]).toContain('digger');
    expect(specials[3]).toContain('fairy');
    expect(specials[4]).toContain('bat');
    for (const ch of CHAPTERS.slice(5)) expect(buildWave(ch, 3, 2).some((s) => ch.wave.specials!.some((sp) => sp.kind === s.kind))).toBe(true);
  });

  it('4챕터: 가만히 두면 동굴로 질러오고, 동굴 밖으로 도는 길도 있다', () => {
    const w = W(CH4);
    const inTunnel = (route: { x: number; y: number }[]) => route.some((p) => w.terrainAt(p) === 'tunnel');
    expect(w.allLanes().filter((l) => inTunnel(l.route)).length).toBeGreaterThan(w.allLanes().length / 2);
    w.gold = 1000;
    w.placeTower('arrow', { x: 15, y: 1 });
    w.placeTower('arrow', { x: 15, y: 2 });
    expect(w.allLanes().some((l) => inTunnel(l.route))).toBe(false);
  });

  it('5챕터: 둥지 둘의 길이 오른쪽 굽이에서 만나고, 수정 밭이 있다', () => {
    const m = parseMap(CH5.map);
    expect(m.nests).toHaveLength(2);
    for (const path of m.paths) expect(path.some((p) => p.x >= 15 && p.y === 6)).toBe(true);
    expect(m.terrain[5][2]).toBe('crystal');
  });

  it('3챕터: 둥지 둘, 얼음길과 빙판이 있다', () => {
    const m = parseMap(CH3.map);
    expect(m.nests).toHaveLength(2);
    expect(m.terrain[7][12]).toBe('ice'); // 얼음길
    expect(m.pathTiles.some((p) => p.x === 12 && p.y === 7)).toBe(true);
    expect(m.terrain[6][5]).toBe('ice'); // 빙판
  });

  it('몬스터 수는 라운드마다 정해진 만큼 늘어나고, 2챕터는 두 둥지에서 번갈아 나온다', () => {
    expect(normalCount(CH1, 2) - normalCount(CH1, 1)).toBe(CH1.wave.perRound);
    expect(buildWave(CH1, 1, 1)).toHaveLength(CH1.wave.baseCount);
    expect(buildWave(CH1, 4, 1).some((s) => s.kind === 'giant')).toBe(true);
    expect(buildWave(CH1, 7, 1).some((s) => s.kind === 'shadow')).toBe(true);
    const w2 = buildWave(CH2, 1, 2);
    expect(new Set(w2.map((s) => s.lane))).toEqual(new Set([0, 1]));
    expect(buildWave(CH2, 7, 2).some((s) => s.kind === 'queen')).toBe(true);
  });
});

describe('타워 건설', () => {
  it('풀밭·꽃밭·언덕에 지을 수 있다', () => {
    const w = W(CH1);
    w.gold = 1000;
    expect(w.placeTower('arrow', { x: 5, y: 0 }).ok).toBe(true); // 풀밭
    expect(W(CH2).placeTower('arrow', { x: 4, y: 11 }).ok).toBe(true); // 꽃밭(2챕터)
    expect(w.placeTower('arrow', { x: 7, y: 5 }).ok).toBe(true); // 언덕
  });

  it('다리·바위·나무·절벽·진지·둥지 위에는 지을 수 없다(27차: 옛길 위에는 선다)', () => {
    const w = W(CH1);
    w.gold = 1000;
    expect(w.checkTower('arrow', { x: 3, y: 7 }).ok).toBe(true); // 옛길
    for (const p of [
      { x: 9, y: 8 }, // 다리
      { x: 0, y: 0 }, // 나무
      { x: 0, y: 8 }, // 야영지
      { x: 0, y: 10 }, // 야영지(넓은 성벽의 끝 칸)
      { x: 19, y: 2 }, // 둥지
      { x: 19, y: 4 }, // 둥지(넓은 입구의 끝 칸)
    ])
      expect(w.placeTower('arrow', p).ok).toBe(false);
    expect(W(CH2).placeTower('arrow', { x: 0, y: 0 }).ok).toBe(false); // 절벽
    expect(W(CH3).placeTower('arrow', { x: 5, y: 5 }).ok).toBe(false); // 바위
  });

  it('늪은 적이 지나갈 수 있는 땅이라 병사도 선다(27차 열린 전장)', () => {
    const w = W(CH2);
    expect(w.terrainAt({ x: 2, y: 5 })).toBe('swamp');
    expect(w.placeTower('arrow', { x: 2, y: 5 }).ok).toBe(true);
  });

  it('언덕 위 타워는 사거리가 늘어난다', () => {
    const w = W(CH1);
    w.gold = 1000;
    w.placeTower('arrow', { x: 7, y: 5 });
    w.placeTower('arrow', { x: 5, y: 5 });
    const [hill, flat] = w.towers;
    expect(w.towerRange(hill) - w.towerRange(flat)).toBeCloseTo(HILL_RANGE_BONUS);
  });

  it('물 위에는 지을 수 없다(뱃사공 없음)', () => {
    const w = W(CH1);
    expect(w.placeTower('arrow', { x: 10, y: 0 }).ok).toBe(false);
  });

  it('1챕터에서는 화염 타워를 쓸 수 없다', () => {
    const w = W(CH1);
    w.gold = 1000;
    expect(w.placeTower('oven', { x: 15, y: 5 }).ok).toBe(false);
  });
});

describe('타워 강화', () => {
  it('3단계까지 강화되고, 단계마다 피해·사거리가 늘어난다', () => {
    const w = W(CH1);
    w.gold = 1000;
    w.placeTower('arrow', { x: 15, y: 5 });
    const t = w.towers[0];
    const r1 = w.towerRange(t);
    const d1 = w.stats(t).damage;
    expect(w.upgradeTower(t.id).ok).toBe(true);
    expect(t.level).toBe(2);
    expect(w.upgradeTower(t.id).ok).toBe(true);
    expect(t.level).toBe(3);
    expect(w.towerRange(t)).toBeGreaterThan(r1);
    expect(w.stats(t).damage).toBeGreaterThan(d1);
    const spent = TOWERS.arrow.levels.reduce((s, l) => s + l.cost, 0);
    expect(w.gold).toBe(1000 - spent);
    expect(t.invested).toBe(spent);
    // 3단계 다음은 영웅 소환이다(일반 강화는 3단계까지)
    expect(w.nextIsHero(t)).toBe(true);
  });

  it('골드가 모자라면 강화할 수 없다', () => {
    const w = W(CH1);
    w.placeTower('arrow', { x: 15, y: 5 });
    w.gold = TOWERS.arrow.levels[1].cost - 1;
    expect(w.upgradeTower(w.towers[0].id).ok).toBe(false);
  });

  it('판매하면 강화비까지 포함한 투자액의 60%를 돌려받는다', () => {
    const w = W(CH1);
    w.gold = 1000;
    w.placeTower('arrow', { x: 15, y: 5 });
    w.upgradeTower(w.towers[0].id);
    const invested = TOWERS.arrow.levels[0].cost + TOWERS.arrow.levels[1].cost;
    w.sellTower(w.towers[0].id);
    expect(w.gold).toBe(1000 - invested + Math.floor(invested * 0.6));
  });
});

describe('북 타워', () => {
  it('고수는 옆 병사의 피해를 올린다', () => {
    const w = W(CH3);
    w.gold = 2000;
    w.placeTower('arrow', { x: 13, y: 1 });
    const arrow = w.towers[0];
    expect(w.damageOf(arrow)).toBe(TOWERS.arrow.levels[0].damage);
    expect(w.placeTower('drum', { x: 12, y: 1 }).ok).toBe(true);
    expect(w.buffOf(arrow)).toBeCloseTo(TOWERS.drum.levels[0].buff!);
    expect(w.damageOf(arrow)).toBeCloseTo(TOWERS.arrow.levels[0].damage * (1 + TOWERS.drum.levels[0].buff!));
  });

  it('북끼리는 겹치지 않고 가장 센 것 하나만 적용되며, 멀리 있는 타워는 받지 못한다', () => {
    const w = W(CH3);
    w.gold = 2000;
    w.placeTower('arrow', { x: 13, y: 1 });
    w.placeTower('arrow', { x: 8, y: 1 }); // 멀리
    w.placeTower('drum', { x: 12, y: 1 });
    w.placeTower('drum', { x: 14, y: 1 });
    w.upgradeTower(w.towers[3].id);
    const [near, far] = w.towers;
    expect(w.buffOf(near)).toBeCloseTo(TOWERS.drum.levels[1].buff!);
    expect(w.buffOf(far)).toBe(0);
  });

  it('북은 쏘지 않는다', () => {
    const w = W(CH3, ['C===S', '..._.']);
    w.gold = 1000;
    w.placeTower('drum', { x: 2, y: 1 });
    w.startRound();
    for (let i = 0; i < 60; i++) w.step(1 / 30);
    expect(w.projectiles).toHaveLength(0);
    expect(w.enemies.every((e) => e.hp === e.maxHp)).toBe(true);
  });
});

describe('4·5챕터 규칙', () => {
  it('동굴 안의 적은 공격받지 않는다', () => {
    const w = W(CH4, ['C=OOO=S', '...._..']);
    w.gold = 1000;
    w.placeTower('arrow', { x: 3, y: 1 });
    w.startRound();
    // 첫 적이 동굴 안(x 2~4)에 있는 동안
    for (let i = 0; i < 300; i++) {
      w.step(1 / 30);
      const e = w.enemies[0];
      if (e && e.x >= 2 && e.x < 5) expect(w.targetable(e)).toBe(false);
    }
    expect(w.towers[0]).toBeDefined();
  });

  it('27차: 모든 병사는 동굴 밖 지나갈 수 있는 칸이면 어디든 선다', () => {
    const w = W(CH4);
    w.gold = 1000;
    expect(w.placeTower('vine', { x: 5, y: 6 }).ok).toBe(true); // 언덕
    expect(w.placeTower('vine', { x: 9, y: 1 }).ok).toBe(false); // 동굴
    expect(w.placeTower('vine', { x: 6, y: 8 }).ok).toBe(true); // 옛길
    expect(w.placeTower('arrow', { x: 6, y: 9 }).ok).toBe(true); // 다른 병사도 옛길 위에 선다
  });

  it('덩굴 타워는 지나는 적에게 피해와 감속을 준다', () => {
    const w = W(CH4, ['C=====S', '.......']);
    w.gold = 1000;
    w.placeTower('vine', { x: 4, y: 0 });
    w.startRound();
    for (let i = 0; i < 30 * 3; i++) w.step(1 / 30);
    const e = w.enemies[0];
    expect(e.hp).toBeLessThan(e.maxHp);
  });

  it('투석 타워는 가까운 적을 못 맞힌다', () => {
    const w = W(CH5, ['C====S', '......']);
    w.gold = 1000;
    w.placeTower('catapult', { x: 4, y: 1 });
    w.startRound();
    for (let i = 0; i < 30 * 2.5; i++) w.step(1 / 30);
    expect(w.projectiles.filter((p) => p.kind === 'stone')).toHaveLength(0);
  });

  it('수정 밭 위 타워는 피해가 CRYSTAL_DAMAGE_BONUS만큼 늘어난다', () => {
    const w = W(CH5);
    w.gold = 1000;
    w.placeTower('arrow', { x: 2, y: 5 }); // 수정
    w.placeTower('arrow', { x: 1, y: 5 }); // 풀밭
    const [onCrystal, plain] = w.towers;
    expect(w.damageOf(onCrystal)).toBeCloseTo(w.damageOf(plain) * (1 + CRYSTAL_DAMAGE_BONUS));
  });
});

describe('6~10챕터 규칙', () => {
  const CH6 = CHAPTERS[5];
  const CH7 = CHAPTERS[6];
  const CH8 = CHAPTERS[7];
  const CH9 = CHAPTERS[8];

  it('샘 바로 옆 타워는 더 빨리 쏜다', () => {
    const w = W(CH6);
    w.gold = 1000;
    w.placeTower('arrow', { x: 11, y: 6 }); // 샘(12,6) 옆
    w.placeTower('arrow', { x: 6, y: 6 });
    const [near, far] = w.towers;
    expect(w.cooldownOf(near)).toBeLessThan(w.cooldownOf(far));
  });

  it('가시 갑옷 짐승은 약한 공격을 덜 받는다(최소 1)', () => {
    const w = W(CH6, ['C==S', '....']);
    w.gold = 1000;
    w.round = 1;
    w.startRound();
    w.step(0.01);
    const e = w.enemies[0];
    (e as { kind: string }).kind = 'hedgehog';
    const before = e.hp;
    (w as unknown as { hit: (e: unknown, d: number) => void }).hit(e, 3);
    expect(before - e.hp).toBe(1);
    (w as unknown as { hit: (e: unknown, d: number) => void }).hit(e, 20);
    expect(before - 1 - e.hp).toBe(20 - (ENEMIES.hedgehog.armor ?? 0));
  });

  it('갈라지는 그림자는 쓰러지면 그림자 조각 둘로 나뉜다', () => {
    const w = W(CH7, ['C======S']);
    w.startRound();
    w.step(0.01);
    const e = w.enemies[0];
    (e as { kind: string }).kind = 'jelly';
    e.hp = 0;
    w.step(0.01);
    expect(w.enemies.filter((x) => x.kind === 'jellet')).toHaveLength(2);
  });

  it('받침돌 위 타워는 사거리와 피해가 늘어난다', () => {
    const w = W(CH8);
    w.gold = 1000;
    w.placeTower('arrow', { x: 10, y: 4 }); // 받침돌
    w.placeTower('arrow', { x: 11, y: 4 });
    const [ped, plain] = w.towers;
    expect(w.towerRange(ped)).toBeGreaterThan(w.towerRange(plain));
    expect(w.damageOf(ped)).toBeGreaterThan(w.damageOf(plain));
  });

  it('굴파기 두더지는 주기적으로 땅속에 숨는다', () => {
    const w = W(CH8, ['C==========S']);
    w.startRound();
    w.step(0.01);
    const e = w.enemies[0];
    (e as { kind: string }).kind = 'digger';
    const seen = new Set<boolean>();
    for (let i = 0; i < 30 * 5; i++) {
      w.step(1 / 30);
      if (w.enemies.includes(e)) seen.add(w.targetable(e));
    }
    expect(seen).toEqual(new Set([true, false]));
  });

  it('불탄 길과 그림자 주술사', () => {
    const burn = W(CH9, ['Chhhhhh=S']);
    burn.startRound();
    for (let i = 0; i < 30 * 4; i++) burn.step(1 / 30);
    const e = burn.enemies[0];
    expect(e.hp).toBeLessThan(e.maxHp);
    const heal = W(CH9, ['C========S']);
    heal.startRound();
    heal.step(0.01);
    const f = heal.enemies[0];
    (f as { kind: string }).kind = 'fairy';
    f.hp = f.maxHp / 2;
    heal.step(1);
    expect(f.hp).toBeGreaterThan(f.maxHp / 2);
  });
});

describe('라운드 흐름', () => {
  it('적은 둥지에서 나와 길을 따라 온다', () => {
    const w = W(CH1);
    w.startRound();
    w.step(0.05);
    // 넓은 입구의 첫 칸에서 나온다
    expect(Math.floor(w.enemies[0].x)).toBe(19);
    expect(Math.floor(w.enemies[0].y)).toBe(w.map.gates[0][0].y);
    for (let i = 0; i < 30 * 3; i++) w.step(1 / 30);
    const e = w.enemies[0];
    expect(w.isPath({ x: Math.floor(e.x), y: Math.floor(e.y) })).toBe(true);
  });

  it('2챕터는 두 둥지에서 적이 나온다', () => {
    const w = W(CH2);
    w.startRound();
    for (let i = 0; i < 30 * 3; i++) w.step(1 / 30);
    expect(new Set(w.enemies.map((e) => e.nest))).toEqual(new Set([0, 1]));
  });

  it('늪길에서는 적이 느려진다', () => {
    // 늪길 한 칸짜리 짧은 맵과 보통 길 맵 비교
    const swamp = W(CH2, ['C:::S']);
    const plain = W(CH2, ['C===S']);
    for (const w of [swamp, plain]) {
      w.startRound();
      for (let i = 0; i < 30; i++) w.step(1 / 30);
    }
    expect(swamp.enemies[0].dist).toBeLessThan(plain.enemies[0].dist);
  });

  it('얼음길에서는 적이 빨라진다', () => {
    const ice = W(CH3, ['C///S']);
    const plain = W(CH3, ['C===S']);
    for (const w of [ice, plain]) {
      w.startRound();
      for (let i = 0; i < 30; i++) w.step(1 / 30);
    }
    expect(ice.enemies[0].dist).toBeGreaterThan(plain.enemies[0].dist);
  });

  it('1라운드를 새지 않고 막으면 처치 골드에 무피해 보너스를 더하고, 다음 라운드 초읽기가 시작된다', () => {
    const w = W(CH1);
    w.gold = 1000;
    for (const p of [{ x: 13, y: 5 }, { x: 14, y: 5 }, { x: 15, y: 5 }, { x: 5, y: 5 }, { x: 6, y: 5 }, { x: 7, y: 5 }]) expect(w.placeTower('arrow', p).ok).toBe(true);
    w.gold = 0;
    w.startRound();
    runWave(w);
    expect(w.phase).toBe('build');
    expect(w.nextIn).toBe(NEXT_ROUND.autoDelay);
    expect(w.campHp).toBe(20);
    expect(w.gold).toBe(CH1.wave.baseCount * ENEMIES.mushroom.gold + CLEAN_STREAK.step);
    expect(w.cleanStreak).toBe(1);
  });

  for (const ch of CHAPTERS) {
    it(`${ch.id}챕터 ${ch.finalRound}라운드를 막으면 승리한다`, () => {
      const w = W(ch);
      w.gold = 1e6;
      const kinds = w.chapterTowers();
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          if (w.placeTower(kinds[(x + y) % kinds.length], { x, y }).ok) {
            const t = w.towers[w.towers.length - 1];
            w.upgradeTower(t.id);
            w.upgradeTower(t.id);
          }
        }
      w.round = ch.finalRound - 1;
      w.startRound();
      runWave(w);
      expect(w.phase).toBe('won');
    });
  }

  it('방어가 없으면 패배한다', () => {
    const w = W(CH1);
    w.campHp = 3;
    w.startRound();
    runWave(w);
    expect(w.phase).toBe('lost');
  });
});

describe('상성(2026-11-29)', () => {
  /** 한 칸짜리 실험장: 둥지에서 야영지까지 곧은 길, 길 바로 옆에 타워 한 개 */
  const lab = (kind: 'arrow' | 'oven' | 'vine' | 'frost', enemy: keyof typeof ENEMIES) => {
    const ch = { ...CHAPTERS[9], map: ['____________________', '____________________', '_...................', 'S==================C', '_...................', '____________________', '____________________', '____________________', '____________________', '____________________', '____________________', '____________________'], bosses: [], wave: { ...CHAPTERS[9].wave, specials: [] } };
    const w = W(ch);
    w.gold = 9999;
    const p = kind === 'vine' ? { x: 8, y: 3 } : { x: 8, y: 2 };
    expect(w.placeTower(kind, p).ok).toBe(true);
    w.phase = 'wave';
    (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy(enemy, 0, 7.5);
    const e = w.enemies[0];
    e.hp = e.maxHp = 1e6;
    for (let i = 0; i < 30 * 3; i++) w.step(1 / 30);
    return 1e6 - e.hp;
  };

  it('화염 타워는 날개 달린 적을 못 맞히고, 아처 타워는 맞힌다', () => {
    expect(lab('oven', 'bat')).toBe(0);
    expect(lab('arrow', 'bat')).toBeGreaterThan(0);
  });

  it('덩굴 타워는 땅속에 숨은 적도 찌른다', () => {
    const def = ENEMIES.digger;
    const saved = def.burrow;
    def.burrow = { cycle: 100, hidden: 100 }; // 내내 땅속
    try {
      expect(lab('arrow', 'digger')).toBe(0);
      expect(lab('vine', 'digger')).toBeGreaterThan(0);
    } finally {
      def.burrow = saved;
    }
  });

  it('적 특성 표시', () => {
    expect(enemyTraits(ENEMIES.bat)).toContain('날개');
    expect(enemyTraits(ENEMIES.hedgehog).some((t) => t.startsWith('단단함'))).toBe(true);
  });
});

describe('강(2026-11-29 컨셉 방향 17차)', () => {
  const spawnAtBridge = () => {
    const w = W(CH1);
    w.phase = 'wave';
    const path = w.map.paths[0];
    const bridgeIdx = path.findIndex((p) => w.terrainAt(p) === 'water');
    (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy('mushroom', 0, bridgeIdx + 1);
    const e = w.enemies[0];
    e.hp = e.maxHp = 1e6;
    return { w, e };
  };

  it('다리 위에서는 적이 느려지고, 건넌 뒤 젖는다', () => {
    const { w, e } = spawnAtBridge();
    const d0 = e.dist;
    w.step(0.1);
    expect((e.dist - d0) / 0.1).toBeCloseTo(ENEMIES.mushroom.speed * BRIDGE_SLOW, 3);
    expect(w.wet(e)).toBe(true);
  });

  it('젖은 적은 서리 타워에 더 느려진다', () => {
    const { w, e } = spawnAtBridge();
    w.step(0.05);
    // 서리 타워를 적 바로 옆 땅(넓은 길이면 다리 옆 길 위)에 짓는다
    w.gold = 999;
    const spot = [[0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => ({ x: Math.floor(e.x) + dx, y: Math.floor(e.y) + dy })).find((p) => w.inBounds(p) && w.terrainAt(p) !== 'water');
    w.towers.push({ id: 999, soldier: '', kind: 'frost', x: spot!.x, y: spot!.y, level: 1, cooldown: 0, invested: 70, hp: 110, maxHp: 110, memo: {} });
    w.step(1 / 30);
    expect(e.slowFactor).toBeCloseTo(TOWERS.frost.levels[0].slow! * WET_FROST_MUL, 5);
  });
});

describe('설명 글(src/ui/infoText)', () => {
  it('지형·길·적·타워 설명이 비어 있지 않다', () => {
    const w = W(CH1);
    const path = w.map.paths[0];
    expect(terrainInfo(w, path[3])).toContain('길');
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        const p = { x, y };
        if (!w.isPath(p) && w.terrainAt(p) !== 'camp' && w.terrainAt(p) !== 'nest') expect(terrainInfo(w, p)).not.toBe('');
      }
    for (const kind of Object.keys(ENEMIES) as (keyof typeof ENEMIES)[]) expect(enemyCounterInfo(kind).length).toBeGreaterThan(0);
    for (const kind of Object.keys(TOWERS) as (keyof typeof TOWERS)[]) {
      expect(towerBlurb(kind).length).toBeGreaterThan(0);
      expect(levelLine(kind, TOWERS[kind].levels[0])).toMatch(/사거리|범위/);
    }
  });
});

describe('영웅(2026-11-29 컨셉 방향 18차)', () => {
  it('아처 타워를 4단계로 올리면 영웅 아처 타워가 되고, 1챕터에서는 하나만 부를 수 있다', () => {
    const w = W(CH1);
    w.gold = 5000;
    const spots = [{ x: 16, y: 4 }, { x: 16, y: 5 }];
    for (const p of spots) expect(w.placeTower('arrow', p).ok).toBe(true);
    const [a, b] = w.towers;
    for (let i = 0; i < 2; i++) {
      expect(w.upgradeTower(a.id).ok).toBe(true);
      expect(w.upgradeTower(b.id).ok).toBe(true);
    }
    expect(w.nextIsHero(a)).toBe(true);
    expect(w.upgradeTower(a.id).ok).toBe(true);
    expect(a.level).toBe(HERO_LEVEL);
    expect(w.stats(a).shots).toBe(2);
    expect(w.upgradeCost(a)).toBeNull();
    const res = w.upgradeTower(b.id);
    expect(res.ok).toBe(false);
    expect(res.reason).toContain('1명');
    expect(b.level).toBe(3);
  });

  it('영웅은 서로 다른 적 둘에게 화살을 쏜다', () => {
    const w = W(CH1);
    w.gold = 5000;
    const path = w.map.paths[0];
    const mid = path[Math.floor(path.length / 2)];
    const spot = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: mid.x + dx, y: mid.y + dy })).find((p) => w.placeTower('arrow', p).ok)!;
    expect(spot).toBeTruthy();
    const t = w.towers[0];
    for (let i = 0; i < 3; i++) w.upgradeTower(t.id);
    w.phase = 'wave';
    const idx = path.indexOf(mid);
    const spawn = (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy.bind(w);
    spawn('mushroom', 0, idx + 1);
    spawn('mushroom', 0, idx + 1.3);
    for (const e of w.enemies) e.hp = e.maxHp = 1e6;
    w.step(1 / 60);
    expect(new Set(w.projectiles.map((p) => p.targetId)).size).toBe(2);
  });
});

describe('번개·독 타워와 모든 타워의 영웅(2026-11-29 컨셉 방향 19차)', () => {
  const CH7 = CHAPTERS[6];
  const setup = (kind: 'storm' | 'poison', enemies: [string, number][]) => {
    const w = W(CH7);
    w.gold = 5000;
    const path = w.map.paths[0];
    const mid = path[Math.floor(path.length / 2)];
    const spot = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]].map(([dx, dy]) => ({ x: mid.x + dx, y: mid.y + dy })).find((p) => w.placeTower(kind, p).ok);
    expect(spot).toBeTruthy();
    w.phase = 'wave';
    const idx = path.indexOf(mid);
    const spawn = (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy.bind(w);
    for (const [k, off] of enemies) spawn(k, 0, idx + 1 + off);
    for (const e of w.enemies) e.hp = e.maxHp = 1e6;
    return w;
  };

  it('번개는 가까운 적에게 튄다', () => {
    const w = setup('storm', [['mushroom', 0], ['mushroom', 0.5], ['mushroom', 1.0]]);
    w.step(1 / 60);
    const hit = w.enemies.filter((e) => e.hp < 1e6).length;
    expect(hit).toBe(3);
  });

  it('독은 단단함(방어)을 무시한다', () => {
    const w = setup('poison', [['hedgehog', 0]]);
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    const lost = 1e6 - w.enemies[0].hp;
    // 1단계 독 초당 10: 1초면 방어 4와 상관없이 거의 10이 깎인다
    expect(lost).toBeGreaterThan(8);
  });

  it('모든 타워에 영웅이 있다', () => {
    for (const def of Object.values(TOWERS)) expect(def.hero).toBeTruthy();
  });
});

describe('라운드 사건(2026-11-29 컨셉 방향 20차)', () => {
  it('라운드 사건은 1라운드와 보스 라운드에는 없고, 일반 라운드마다 하나씩 있다', () => {
    for (const ch of CHAPTERS)
      for (let r = 1; r <= ch.finalRound; r++) {
        const ev = roundEvent(ch, r);
        if (r === 1 || ch.bosses.some((b) => b.round === r)) expect(ev).toBeNull();
        else expect(ev).not.toBeNull();
      }
  });

  it('정예 무리 라운드에는 정예가 나온다(체력 2.5배)', () => {
    const ch = CHAPTERS.find((c) => [2, 3, 5, 6].some((r) => roundEvent(c, r) === 'elite'))!;
    const r = [2, 3, 5, 6].find((x) => roundEvent(ch, x) === 'elite')!;
    expect(buildWave(ch, r, 2).some((s) => s.elite)).toBe(true);
  });
});

describe('공격 범위 모양(2026-11-29 컨셉 방향 23차, 1챕터 시험)', () => {
  it('서리 타워는 1챕터에서 둘레 칸 모양(3×3)을 쓴다', () => {
    const w = W(CH1_REAL);
    expect(w.usesShape('frost')).toBe(true);
    const keys = new Set(w.shapeOfTower({ kind: 'frost', level: 1, x: 6, y: 8 })!.map(key));
    expect(keys.size).toBe(9);
    expect(keys.has('5,7')).toBe(true);
    expect(keys.has('7,9')).toBe(true);
    expect(keys.has('8,8')).toBe(false);
  });

  it('아처 타워는 방향 없이 원형 사거리다(2026-11-30 방향 제외)', () => {
    expect(W(CH1_REAL).usesShape('arrow')).toBe(false);
  });

  it('다른 챕터는 원형 사거리 그대로다', () => {
    expect(W(CH2).usesShape('frost')).toBe(false);
  });
});

describe('진행 저장과 별점', () => {
  const memory = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };

  it('남은 체력으로 별 1~3개를 준다', () => {
    expect(starsFor(20)).toBe(3);
    expect(starsFor(16)).toBe(3);
    expect(starsFor(15)).toBe(2);
    expect(starsFor(8)).toBe(2);
    expect(starsFor(7)).toBe(1);
    expect(starsFor(1)).toBe(1);
  });

  it('다음 별까지 모자란 체력을 채우면 정말 별이 하나 는다', () => {
    expect(nextStar(15)).toEqual({ stars: 3, missing: 1 });
    expect(nextStar(7)).toEqual({ stars: 2, missing: 1 });
    for (let hp = 1; hp <= 20; hp++) {
      const n = nextStar(hp);
      if (!n) expect(starsFor(hp)).toBe(3);
      else {
        expect(starsFor(hp + n.missing)).toBe(n.stars);
        expect(starsFor(hp + n.missing - 1)).toBe(n.stars - 1);
      }
    }
  });

  it('클리어를 저장하고, 더 낮은 별점으로 덮어쓰지 않는다', () => {
    const s = memory();
    expect(loadProgress(s)).toEqual({});
    recordClear(1, 2, s);
    recordClear(1, 1, s);
    recordClear(2, 3, s);
    expect(loadProgress(s)).toEqual({ 1: 2, 2: 3 });
    recordClear(1, 3, s);
    expect(loadProgress(s)[1]).toBe(3);
  });

  it('깨진 저장 데이터는 무시한다', () => {
    const s = memory();
    s.setItem('zzemal-defense:progress:v1', '{oops');
    expect(loadProgress(s)).toEqual({});
    expect(loadProgress(undefined)).toEqual({});
  });
});

describe('노림(2026-12-09)', () => {
  function setup() {
    const w = W(CH1, ['...............', 'C=============S', '...............']);
    w.gold = 5000;
    const path = w.map.paths[0];
    const mid = path[Math.floor(path.length / 2)];
    // 길 밖 칸에 세운다(길 위에 서면 적의 길이 바뀐다)
    const spot = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: mid.x + dx, y: mid.y + dy })).find((p) => !w.isPath(p) && w.placeTower('arrow', p).ok)!;
    expect(spot).toBeTruthy();
    w.phase = 'wave';
    const idx = path.indexOf(mid);
    const spawn = (w as unknown as { spawnEnemy: (k: string, l: number, d: number) => void }).spawnEnemy.bind(w);
    spawn('mushroom', 0, idx + 1.3); // 앞쪽
    spawn('mushroom', 0, idx + 1);
    spawn('mushroom', 0, idx + 0.7);
    const [front, middle, back] = w.enemies;
    front.hp = front.maxHp = 1e6;
    middle.hp = middle.maxHp = 3e6; // 튼튼한
    back.hp = back.maxHp = 5e5; // 약한
    return { w, t: w.towers[0], front, middle, back };
  }

  it('기본은 야영지에 가장 가까운 적을 쏜다', () => {
    const { w, front } = setup();
    w.step(1 / 60);
    expect(w.projectiles.map((p) => p.targetId)).toEqual([front.id]);
  });

  it('T로 튼튼한 적 → 약한 적 → 앞쪽 순서로 바꾸고, 그 적을 쏜다', () => {
    const { w, t, middle, back } = setup();
    expect(w.cycleAim(t.id).ok).toBe(true);
    expect(t.aim).toBe('strong');
    w.step(1 / 60);
    expect(w.projectiles.map((p) => p.targetId)).toEqual([middle.id]);
    expect(w.cycleAim(t.id).ok).toBe(true);
    expect(t.aim).toBe('weak');
    w.projectiles.length = 0;
    t.cooldown = 0;
    w.step(1 / 60);
    expect(w.projectiles.map((p) => p.targetId)).toEqual([back.id]);
    w.cycleAim(t.id);
    expect(t.aim).toBe('first');
  });

  it('범위 안 적을 모두 맞히는 타워는 노림을 바꿀 수 없다', () => {
    const w = W(CH1);
    w.gold = 5000;
    w.towers.push({ id: 999, soldier: '', kind: 'frost', x: 16, y: 4, level: 1, cooldown: 0, invested: 70, hp: 110, maxHp: 110, memo: {} });
    expect(w.cycleAim(999).ok).toBe(false);
  });
});

describe('화살비(액티브 기술, 2026-12-10)', () => {
  it('겨누기만 해도 여러 대상을 알 수 있고 실제 피해 대상과 일치한다', () => {
    const w = W(CH1, ['C==========S']);
    w.startRound();
    w.step(0.05);
    const base = { ...w.enemies[0], x: 3.5, y: 0.5, hp: 500 };
    const near = { ...base, id: 2, x: 4.5 };
    const far = { ...base, id: 3, x: 5.5 };
    const hidden = { ...base, id: 0, kind: 'digger' as const };
    w.enemies = [base, near, far, hidden];
    const at = { x: 3.5, y: 0.5 };
    expect(w.rainTargets({ x: 9, y: 0.5 })).toEqual([]);
    expect(w.rainTargets(at)).toEqual([base, near]);
    expect(w.commandCooldownLeft()).toBe(0);
    expect(w.enemies.map((e) => e.hp)).toEqual([500, 500, 500, 500]);
    expect(w.castCommand(at).ok).toBe(true);
    expect(w.enemies.filter((e) => e.hp < 500)).toEqual([base, near]);
  });

  it('전투 중에만 쓸 수 있다', () => {
    const w = W(CH1);
    expect(w.castCommand({ x: 10, y: 5 }).ok).toBe(false);
  });

  it('반경 안 적에게만 피해를 주고, 재사용 시간 동안 다시 못 쓴다', () => {
    const w = W(CH1);
    w.startRound();
    w.step(0.05);
    const e = w.enemies[0];
    const hp = e.hp;
    expect(w.castCommand({ x: e.x - ARROW_RAIN.radius - 0.5, y: e.y }).ok).toBe(true);
    expect(e.hp).toBe(hp); // 반경 밖
    expect(w.commandCooldownLeft()).toBe(ARROW_RAIN.cooldown);
    const again = w.castCommand({ x: e.x, y: e.y });
    expect(again.ok).toBe(false);
    expect(again.reason).toContain('초 뒤');
    w.commandReadyAt = w.time;
    expect(w.castCommand({ x: e.x, y: e.y }).ok).toBe(true);
    expect(e.hp).toBeLessThan(hp);
    expect(w.events.some((ev) => ev.type === 'rain')).toBe(true);
  });

  it('피해는 라운드 체력 배율만큼 커지고, 쓰러진 적은 바로 골드가 된다', () => {
    const w = W(CH1);
    w.startRound();
    const first = w.rainDamage();
    expect(first).toBe(Math.round(ARROW_RAIN.damage * CH1.wave.hpScale));
    w.step(0.05);
    const e = w.enemies[0];
    e.hp = 1;
    const gold = w.gold;
    w.castCommand({ x: e.x, y: e.y });
    expect(w.enemies.includes(e)).toBe(false);
    expect(w.gold).toBeGreaterThan(gold);
    w.round = 5;
    expect(w.rainDamage()).toBeGreaterThan(first);
  });
});

describe('얼음 숨결(액티브 기술, 2026-12-12)', () => {
  it('전투 중에만 쓸 수 있다', () => {
    const w = new World(CH1);
    w.setCommand('breath');
    expect(w.castCommand().ok).toBe(false);
  });

  it('보이는 적을 멈추고, 재사용 시간 동안 다시 못 쓴다', () => {
    const w = new World(CH1);
    w.setCommand('breath');
    w.startRound();
    w.step(0.05);
    const e = w.enemies[0];
    expect(w.castCommand().ok).toBe(true);
    expect(w.commandCooldownLeft()).toBe(FROST_BREATH.cooldown);
    const dist = e.dist;
    w.step(1);
    expect(e.dist).toBe(dist); // 멈춤
    expect(e.hp).toBe(e.maxHp); // 피해는 없음
    w.step(FROST_BREATH.seconds);
    w.step(0.5);
    expect(e.dist).toBeGreaterThan(dist); // 풀리면 다시 걷는다
    const again = w.castCommand();
    expect(again.ok).toBe(false);
    expect(again.reason).toContain('초 뒤');
    expect(w.events.some((ev) => ev.type === 'breath')).toBe(true);
  });

  it('보스는 느려지기만 하고, 더 센 감속은 덮어쓰지 않는다', () => {
    const kinds = Object.keys(ENEMIES) as (keyof typeof ENEMIES)[];
    const bossKind = kinds.find((k) => ENEMIES[k].boss)!;
    const w = new World(CH1);
    w.setCommand('breath');
    w.startRound();
    w.step(0.05);
    const other = w.enemies[0];
    const b = { ...other, id: 9999, kind: bossKind };
    w.enemies.push(b);
    other.slowFactor = 0.6;
    other.slowUntil = w.time + 10;
    b.slowFactor = 0.3; // 보스에 이미 더 센 감속
    b.slowUntil = w.time + 10;
    w.castCommand();
    expect(other.slowFactor).toBe(0);
    expect(b.slowFactor).toBe(0.3);
    b.slowUntil = w.time; // 감속이 끝난 보스
    w.commandReadyAt = w.time;
    w.castCommand();
    expect(b.slowFactor).toBe(FROST_BREATH.bossFactor);
  });
});
