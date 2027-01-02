import { describe, expect, it } from 'vitest';
import { CHAPTERS, DECK_SIZE, NEXT_ROUND, SOLDIERS, TOWERS, defaultDeck, rosterFor, soldierById } from '../src/config';
import { World } from '../src/logic/world';

// 2026-12-13 사용자 피드백: 덱(들고 갈 병사 수 제한), 병사마다 한 명, 라운드 자동 진행과 미리 부르기
const [CH1, CH2] = CHAPTERS;
const CH7 = CHAPTERS[6];

describe('병사와 덱', () => {
  it('병과마다 이름 있는 병사 2명, 모두 18명이고 id가 겹치지 않는다', () => {
    expect(SOLDIERS).toHaveLength(18);
    expect(new Set(SOLDIERS.map((s) => s.id)).size).toBe(18);
    for (const kind of Object.keys(TOWERS)) expect(SOLDIERS.filter((s) => s.cls === kind)).toHaveLength(2);
  });

  it('고를 수 있는 병사는 챕터마다 열린 병과만큼 늘고, 처음 덱은 DECK_SIZE를 넘지 않는다', () => {
    expect(rosterFor(CH1).map((s) => s.cls).sort()).toEqual(['arrow', 'arrow', 'frost', 'frost']);
    expect(rosterFor(CH7)).toHaveLength(18);
    for (const ch of CHAPTERS) expect(defaultDeck(ch).length).toBeLessThanOrEqual(DECK_SIZE);
    // 처음 덱은 병과를 고르게: 7챕터는 여섯 병과가 한 명씩
    expect(new Set(defaultDeck(CH7).map((id) => soldierById(id).cls)).size).toBe(6);
  });

  it('덱은 고를 수 있는 병사 중에서만, 겹치지 않게, DECK_SIZE까지 남는다', () => {
    expect(World.validDeck(CH1, ['rina', 'rina', 'bulsso', 'harin'])).toEqual(['rina', 'harin']);
    const all = SOLDIERS.map((s) => s.id);
    expect(World.validDeck(CH7, all)).toHaveLength(DECK_SIZE);
  });

  it('병사는 한 명씩만 세울 수 있고, 철수하면 다시 세울 수 있다', () => {
    const w = new World(CH1, CH1.map, ['rina', 'harin']);
    w.gold = 1000;
    expect(w.placeSoldier('rina', { x: 15, y: 5 }).ok).toBe(true);
    const again = w.placeSoldier('rina', { x: 16, y: 5 });
    expect(again.ok).toBe(false);
    expect(again.reason).toContain('이미 배치');
    // 덱에 궁수가 리나뿐이면 병과로 세우기도 막힌다
    expect(w.placeTower('arrow', { x: 16, y: 5 }).reason).toContain('모두 배치');
    expect(w.placeSoldier('dodam', { x: 16, y: 5 }).reason).toContain('덱에 없는');
    w.sellTower(w.towers[0].id);
    expect(w.placeSoldier('rina', { x: 16, y: 5 }).ok).toBe(true);
  });

  it('덱은 1라운드 전, 병사를 세우기 전에만 바꿀 수 있다', () => {
    const w = new World(CH2);
    expect(w.setDeck(['bulsso']).ok).toBe(true);
    expect(w.deck).toEqual(['bulsso']);
    expect(w.setDeck([]).ok).toBe(false);
    w.placeSoldier('bulsso', { x: 15, y: 5 });
    expect(w.setDeck(['rina']).ok).toBe(false);
  });

  it('병사 특성이 수치에 붙는다(사거리·피해·재사용)', () => {
    const w = new World(CH1, CH1.map, ['rina', 'dodam']);
    w.gold = 1000;
    w.placeSoldier('rina', { x: 4, y: 5 });
    w.placeSoldier('dodam', { x: 15, y: 5 }); // 둘 다 평지
    const [rina, dodam] = w.towers;
    expect(w.towerRange(rina) - w.towerRange(dodam)).toBeCloseTo(0.3);
    const daon = { id: 99, soldier: 'daon', kind: 'oven' as const, x: 17, y: 6, level: 1, cooldown: 0, invested: 0, hp: 1, maxHp: 1, memo: {} };
    expect(w.cooldownOf(daon)).toBeCloseTo(TOWERS.oven.levels[0].cooldown * 0.88);
    expect(w.unitName(rina)).toBe('궁수 리나');
  });
});

describe('다음 라운드: 자동 시작과 미리 부르기', () => {
  /** 이번 라운드 적을 모두 없애고 라운드를 끝낸다 */
  const clearRound = (w: World) => {
    for (let i = 0; i < 10000 && w.phase === 'wave'; i++) {
      for (const e of w.enemies) e.hp = 0;
      w.step(0.5);
    }
  };

  it('1라운드는 저절로 시작하지 않는다', () => {
    const w = new World(CH1);
    for (let i = 0; i < 100; i++) w.step(1);
    expect(w.phase).toBe('build');
    expect(w.round).toBe(0);
  });

  it('라운드를 막으면 autoDelay초 뒤 다음 라운드가 저절로 시작된다(보너스 없음)', () => {
    const w = new World(CH1);
    w.startRound();
    clearRound(w);
    expect(w.phase).toBe('build');
    expect(w.nextIn).toBe(NEXT_ROUND.autoDelay);
    const gold = w.gold;
    w.step(NEXT_ROUND.autoDelay - 1);
    expect(w.phase).toBe('build');
    w.step(1.01);
    expect(w.phase).toBe('wave');
    expect(w.round).toBe(2);
    expect(w.gold).toBe(gold);
  });

  it('정비 중에 빨리 부르면 남은 초만큼 골드를 더 받는다', () => {
    const w = new World(CH1);
    w.startRound();
    clearRound(w);
    w.step(5);
    const gold = w.gold;
    const left = Math.ceil(w.nextIn!);
    expect(w.earlyBonus()).toBe(left * NEXT_ROUND.goldPerSec);
    expect(w.callNextRound().ok).toBe(true);
    expect(w.gold).toBe(gold + left * NEXT_ROUND.goldPerSec);
    expect(w.round).toBe(2);
  });

  it('전투 중에는 마지막 적이 callWindow초 안에 나올 때부터 미리 부를 수 있고, 적이 이어 붙는다', () => {
    const w = new World(CH1);
    w.campHp = 999;
    w.startRound();
    // 1챕터 1라운드는 마지막 적이 9.6초라 창은 열려 있지만, 라운드를 막 시작했으니 callCooldown초 동안은 못 부른다(연타 막기)
    expect(w.canCallNext()).toBe(false);
    expect(w.callOpensIn()).toBeCloseTo(NEXT_ROUND.callCooldown);
    for (let t = 0; t < NEXT_ROUND.callCooldown; t += 0.5) w.step(0.5);
    expect(w.canCallNext()).toBe(true);
    expect(w.callNextRound().ok).toBe(true);
    // 부르자마자 다시 부를 수 없다
    expect(w.canCallNext()).toBe(false);
    expect(w.callNextRound().ok).toBe(false);
    // 적이 오래 나오는 라운드라면 처음에는 닫혀 있다
    const long = new World({ ...CH1, wave: { ...CH1.wave, baseCount: 40, firstInterval: 1.2 } });
    long.startRound();
    expect(long.canCallNext()).toBe(false);
    expect(long.callNextRound().reason).toContain('초 뒤부터');
    expect(long.callOpensIn()).toBeGreaterThan(0);
    long.campHp = 999;
    for (let t = 0; t < 60 && !long.canCallNext(); t += 0.5) long.step(0.5);
    expect(long.canCallNext()).toBe(true);
    const before = long.enemies.length;
    const gold = long.gold;
    expect(long.callNextRound().ok).toBe(true);
    expect(long.round).toBe(2);
    expect(long.phase).toBe('wave');
    expect(long.gold).toBe(gold + NEXT_ROUND.autoDelay * NEXT_ROUND.goldPerSec);
    long.step(0.05);
    expect(long.enemies.length).toBeGreaterThan(before - 1);
  });

  it('마지막 라운드 다음은 부를 수 없다', () => {
    const w = new World(CH1);
    w.round = CH1.finalRound - 1;
    w.startRound();
    expect(w.canCallNext()).toBe(false);
  });
});

describe('끝없이 버티기와 다음 라운드', () => {
  it('끝없이 버티기에서는 마지막 라운드를 넘어도 부를 수 있고 20초 뒤 저절로 시작한다', () => {
    const w = new World(CHAPTERS[0]);
    w.round = CHAPTERS[0].finalRound;
    w.phase = 'won';
    expect(w.continueEndless().ok).toBe(true);
    expect(w.nextIn).toBe(NEXT_ROUND.autoDelay);
    expect(w.canCallNext()).toBe(true);
    for (let i = 0; i < NEXT_ROUND.autoDelay * 30 + 2; i++) w.step(1 / 30);
    expect(w.phase).toBe('wave');
    expect(w.round).toBe(CHAPTERS[0].finalRound + 1);
  });
});
